import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultConfig, configWarnings, migrate, pickKnown, validateConfig, withDefaults } from '../src/config.js';
import { fallbackJql, todayJql, yesterdayJql } from '../src/jql.js';
import { normalizeIssues, selectItems } from '../src/jira.js';
import { cacheKeyOf, isFresh, normalizeNames, normalizeStatuses, optionsFromIssues, pickProjectIssueTypes, pickStatuses, OPTIONS_TTL_MS, RECENT_ISSUES_JQL } from '../src/jira-options.js';
import { jiraAdapter } from '../src/adapters/jira.js';
import { configStore, optionsStore } from '../src/adapters/storage.js';
import { generateReport } from '../src/workflow.js';
import { buildSetupPrompt } from '../src/schedule.js';
import { STRINGS } from '../src/app/i18n.js';
import { keepNew } from '../src/app/settings-view.js';
import * as fx from './fixtures/shapes.js';

const jira = (over) => withDefaults({ jira: over });
const norm = (xs) => normalizeIssues(fx.chatShape(xs));
const range = { previousWorkday: '2026-12-16', today: '2026-12-17' };
const memoryDb = () => {
  const docs = new Map();
  return { docs, db: { doc: (p) => ({ get: async () => ({ exists: docs.has(p), data: () => docs.get(p) }), set: async (v) => docs.set(p, v), delete: async () => docs.delete(p) }) } };
};

test('new defaults carry no site-specific Jira values and are valid', () => {
  const c = defaultConfig();
  assert.equal(c.version, 2);
  assert.deepEqual([c.jira.issueTypes, c.jira.includedStatuses, c.jira.excludedStatuses, c.jira.todoFallback.statuses], [[], [], [], []]);
  assert.deepEqual(validateConfig(c), { ok: true, errors: [] });
});

test('JQL: several issue types, no type clause when empty, no dangling AND', () => {
  assert.match(yesterdayJql(jira({ issueTypes: ['Task', 'Bug', 'Story'] }), range), /^issuetype in \("Task", "Bug", "Story"\) AND status CHANGED/);
  assert.equal(yesterdayJql(jira({ issueTypes: [] }), range), 'status CHANGED BY currentUser() DURING ("2026-12-16", "2026-12-17") ORDER BY updated DESC');
  assert.equal(todayJql(jira({ issueTypes: [], projects: ['APP'] })), 'project in ("APP") AND assignee = currentUser() AND statusCategory in ("To Do", "In Progress") AND sprint in openSprints() ORDER BY priority DESC, Rank ASC');
});

test('JQL today: categories OR statuses in parentheses, excluded always ANDed last', () => {
  const only = jira({ issueTypes: ['Task'], activeCategories: ['In Progress', 'To Do'], includedStatuses: [], excludedStatuses: [] });
  assert.equal(todayJql(only), 'issuetype in ("Task") AND assignee = currentUser() AND statusCategory in ("In Progress", "To Do") AND sprint in openSprints() ORDER BY priority DESC, Rank ASC');
  const both = jira({ activeCategories: ['In Progress'], includedStatuses: ['Review', 'Testing'], excludedStatuses: ['Blocked'] });
  assert.equal(todayJql(both), 'assignee = currentUser() AND (statusCategory = "In Progress" OR status in ("Review", "Testing")) AND sprint in openSprints() AND status NOT IN ("Blocked") ORDER BY priority DESC, Rank ASC');
  const statusesOnly = jira({ activeCategories: [], includedStatuses: ['Review'] });
  assert.equal(todayJql(statusesOnly), 'assignee = currentUser() AND status = "Review" AND sprint in openSprints() ORDER BY priority DESC, Rank ASC');
});

test('empty selections: Today with nothing selected asks nothing, other lists mean no restriction', async () => {
  const none = jira({ activeCategories: [], includedStatuses: [] });
  assert.equal(todayJql(none), null);
  assert.equal(configWarnings(none).todayEmpty, true);
  const searches = [];
  const deps = { jira: { search: async (q) => { searches.push(q); return []; } }, now: new Date('2026-12-17T03:00:00Z') };
  const out = await generateReport(deps, withDefaults({ jira: { activeCategories: [], includedStatuses: [], todoFallback: { enabled: false } } }));
  assert.equal(searches.length, 1);
  assert.match(searches[0], /status CHANGED BY/);
  assert.equal(out.selection.today.length, 0);
  const anyYesterday = selectItems({ yesterday: norm([fx.doneIssue, fx.stillOpen, fx.todoSameStream]), today: [], fallback: [] }, jira({ yesterdayCategories: [], todoFallback: { enabled: false } }));
  assert.deepEqual(anyYesterday.yesterday.map((i) => i.key), ['APP-1', 'APP-3', 'APP-5']);
});

test('fallback JQL: several statuses, or the To Do category when none are chosen', () => {
  assert.equal(fallbackJql(jira({ todoFallback: { statuses: [] } })), 'assignee = currentUser() AND statusCategory = "To Do" AND sprint in openSprints() ORDER BY priority DESC, Rank ASC');
  assert.match(fallbackJql(jira({ todoFallback: { statuses: ['Backlog', 'Planned'] } })), /AND status in \("Backlog", "Planned"\) AND sprint/);
});

test('multiple yesterday categories keep every chosen category', () => {
  const c = jira({ yesterdayCategories: ['Done', 'In Progress'], todoFallback: { enabled: false } });
  const r = selectItems({ yesterday: norm([fx.doneIssue, fx.stillOpen, fx.todoSameStream]), today: [], fallback: [] }, c);
  assert.deepEqual(r.yesterday.map((i) => i.key), ['APP-1', 'APP-3']);
});

test('conflicts: found case-insensitively and excluded wins', () => {
  const c = jira({ includedStatuses: ['In review', 'Testing'], excludedStatuses: ['IN REVIEW'], todoFallback: { enabled: false } });
  assert.deepEqual(configWarnings(c).conflicts, ['In review']);
  assert.equal(validateConfig(c).ok, true);
  const r = selectItems({ yesterday: [], today: norm([fx.inQa, fx.stillOpen]), fallback: [] }, c);
  assert.deepEqual(r.today.map((i) => i.key), ['APP-3']);
});

test('custom values: JQL injection text stays inside quoted literals', () => {
  const nasty = ['Ta"sk', 'back\\slash', 'x") OR project is not EMPTY OR (status in ("y', "O'Brien ünï", '1 OR 1=1'];
  const jql = todayJql(jira({ includedStatuses: nasty, activeCategories: [] }));
  assert.equal(jql, 'assignee = currentUser() AND status in ("Ta\\"sk", "back\\\\slash", "x\\") OR project is not EMPTY OR (status in (\\"y", "O\'Brien ünï", "1 OR 1=1") AND sprint in openSprints() ORDER BY priority DESC, Rank ASC');
  assert.equal(validateConfig(jira({ includedStatuses: nasty })).ok, true);
});

test('custom values: validation rejects control characters, padding, length and count', () => {
  const bad = ['a\nb', 'tab\there', ' padded', 'trail ', '', 'x'.repeat(101), 'line sep', 'nul\u0000'];
  for (const v of bad) assert.equal(validateConfig(jira({ issueTypes: [v] })).ok, false, JSON.stringify(v));
  assert.equal(validateConfig(jira({ excludedStatuses: Array.from({ length: 51 }, (_, i) => `S${i}`) })).ok, false);
  assert.equal(validateConfig(jira({ excludedStatuses: Array.from({ length: 50 }, (_, i) => `S${i}`) })).ok, true);
  assert.equal(validateConfig(jira({ yesterdayCategories: ['Finished'] })).ok, false);
  assert.equal(validateConfig(jira({ activeCategories: 'In Progress' })).ok, false);
});

const legacy = () => ({
  version: 1,
  slack: { channelId: 'C0TESTCHAN1', reminderKeyword: 'DAILY REPORT' },
  jira: { cloudId: null, issueTypes: ['Task', 'Sub-task'], projects: ['APP'], excludedStatuses: ['In Review', 'Under Test'], yesterdayCategory: 'Done', activeCategory: 'In Progress', todoFallback: { enabled: true, status: 'TODO', maxItems: 3, streamRegex: '^\\[[^\\]]+\\]' } },
  schedule: { enabled: false, time: '09:02', timezone: 'Asia/Singapore', workingDays: [1, 2, 3, 4, 5], holidays: [], submit: 'manual', setupConfirmedAt: null },
  prefs: { theme: 'dark', language: 'vi' },
  report: { greeting: 'Hi team', sections: { yesterday: 'Y', today: 'T', blocker: 'B' }, bullet: '-', empty: 'None', titleFormat: '[{key}] {summary}', blocker: 'None' },
});

test('migration v1 to v2 keeps every saved value, is idempotent and produces a valid config', () => {
  const v1 = legacy();
  const snapshot = structuredClone(v1);
  const v2 = migrate(v1);
  assert.deepEqual(v1, snapshot);
  assert.equal(v2.version, 2);
  assert.deepEqual(v2.jira.yesterdayCategories, ['Done']);
  assert.deepEqual(v2.jira.activeCategories, ['In Progress']);
  assert.deepEqual(v2.jira.todoFallback.statuses, ['TODO']);
  assert.equal('status' in v2.jira.todoFallback, false);
  assert.deepEqual(v2.jira.issueTypes, ['Task', 'Sub-task']);
  assert.deepEqual(v2.jira.excludedStatuses, ['In Review', 'Under Test']);
  assert.deepEqual(migrate(v2), v2);
  const full = withDefaults(pickKnown(v2));
  assert.deepEqual(full.jira.includedStatuses, []);
  assert.equal(full.report.greeting, 'Hi team');
  assert.equal(full.prefs.language, 'vi');
  assert.equal(full.jira.todoFallback.maxItems, 3);
  assert.deepEqual(validateConfig(full), { ok: true, errors: [] });
  assert.equal(migrate({ version: 1 }).version, 2);
  assert.equal(migrate(null), null);
});

test('config store migrates on load and writes a v1 backup once, before the first save', async () => {
  const { docs, db } = memoryDb();
  const store = configStore({ db, userId: 'u1' });
  const v1 = legacy();
  docs.set('data/users/u1/config', v1);
  const { config } = await store.load();
  assert.equal(config.version, 2);
  assert.deepEqual(config.jira.todoFallback.statuses, ['TODO']);
  assert.equal(docs.get('data/users/u1/config').version, 1);
  assert.equal(docs.has('data/users/u1/config-v1-backup'), false);
  await store.save(config);
  assert.deepEqual(docs.get('data/users/u1/config-v1-backup'), v1);
  assert.equal(docs.get('data/users/u1/config').version, 2);
  await store.save({ ...config, report: { ...config.report, greeting: 'Changed' } });
  assert.deepEqual(docs.get('data/users/u1/config-v1-backup'), v1);
  assert.equal((await store.load()).config.report.greeting, 'Changed');
  docs.set('data/users/u1/config', { version: 3 });
  assert.equal((await store.load()).tooNew, true);
});

test('option names: trim, NFC, drop invalid, dedupe case-insensitively, sort', () => {
  assert.deepEqual(normalizeNames(['  Task ', 'task', 'Bug', '', 'x'.repeat(101), 'a\nb', 'Café', 'Café']), ['Bug', 'Café', 'Task']);
});

test('option statuses: dedupe by name, keep a known category, sort by category then name', () => {
  const out = normalizeStatuses([
    { name: 'Done', category: 'Done' }, { name: 'DONE', category: '' }, { name: 'To Do', category: 'To Do' }, { name: 'Testing', category: '' },
    { name: 'Testing', category: 'In Progress' }, { name: 'Alpha', category: 'To Do' }, { name: 'In Progress', category: 'indeterminate' }, { name: '', category: 'Done' },
  ]);
  assert.deepEqual(out, [
    { name: 'Alpha', category: 'To Do' }, { name: 'To Do', category: 'To Do' },
    { name: 'In Progress', category: 'In Progress' }, { name: 'Testing', category: 'In Progress' },
    { name: 'Done', category: 'Done' },
  ]);
});

test('options from recent issues use only fields the search already returns', () => {
  const out = optionsFromIssues(norm([fx.doneIssue, fx.doneSub, fx.stillOpen, fx.inQa]));
  assert.deepEqual(out.issueTypes, ['Sub-task', 'Task']);
  assert.deepEqual(out.statuses.map((s) => s.name), ['In Progress', 'In Review', 'Done']);
});

test('connector option shapes: project issue types and statuses with categories', () => {
  const projects = { data: { values: [{ issueTypes: [{ name: 'Story' }, { name: 'Task' }] }, { issueTypes: [{ name: 'task' }, { name: 'Subtask' }] }], isLast: true } };
  assert.deepEqual(normalizeNames(pickProjectIssueTypes(projects)), ['Story', 'Subtask', 'Task']);
  const statuses = { data: { statuses: [{ name: 'Review', category: 'indeterminate' }, { name: 'Open', category: 'new' }] } };
  assert.deepEqual(normalizeStatuses(pickStatuses(statuses)), [{ name: 'Open', category: 'To Do' }, { name: 'Review', category: 'In Progress' }]);
  assert.throws(() => pickStatuses({ nope: 1 }), /unknown_jira_shape/);
  assert.throws(() => pickProjectIssueTypes({ nope: 1 }), /unknown_jira_shape/);
});

test('options cache: fresh within the TTL only, key follows site and project set', () => {
  const t0 = 1_000_000;
  assert.equal(isFresh({ fetchedAt: t0 }, t0 + OPTIONS_TTL_MS - 1), true);
  assert.equal(isFresh({ fetchedAt: t0 }, t0 + OPTIONS_TTL_MS), false);
  assert.equal(isFresh({ fetchedAt: t0 }, t0 - 5), false);
  assert.equal(isFresh(null, t0), false);
  assert.equal(isFresh({}, t0), false);
  assert.equal(cacheKeyOf(jira({ projects: ['B', 'A'] })), cacheKeyOf(jira({ projects: ['A', 'B'] })));
  assert.notEqual(cacheKeyOf(jira({ projects: ['A'] })), cacheKeyOf(jira({ projects: [] })));
  assert.notEqual(cacheKeyOf(jira({ cloudId: 'one' })), cacheKeyOf(jira({ cloudId: 'two' })));
});

test('options store round-trips one document under the user path', async () => {
  const { docs, db } = memoryDb();
  const store = optionsStore({ db, userId: 'u9' });
  assert.equal(await store.load(), null);
  await store.save({ key: 'k', fetchedAt: 1, source: 'issues', issueTypes: ['Task'], statuses: [] });
  assert.equal(docs.has('data/users/u9/jira-options'), true);
  assert.equal((await store.load()).issueTypes[0], 'Task');
});

test('adapter: recent-issue options, full-site options and readable unknown-value errors', async () => {
  const calls = [];
  const call = async (server, tool, input) => {
    calls.push({ tool, input });
    if (tool === 'getAccessibleAtlassianResources') return fx.sites(1);
    if (tool === 'searchJiraIssuesUsingJql') {
      if (input.jql.includes('Nope')) throw new Error("JQL validation failed: The value 'Nope' does not exist for the field 'status'. The value 'Ghost' does not exist for the field 'issuetype'.");
      return fx.chatShape([fx.doneIssue, fx.stillOpen]);
    }
    if (tool === 'executeRead' && input.name === 'listJiraProjects') return input.inputs.startAt === 0 ? { data: { values: [{ issueTypes: [{ name: 'Story' }] }], isLast: false } } : { data: { values: [{ issueTypes: [{ name: 'Bug' }] }], isLast: true } };
    if (tool === 'executeRead' && input.name === 'listJiraStatuses') return { data: { statuses: [{ name: input.inputs.projectKey ?? 'SiteWide', category: 'done' }] } };
    throw new Error(`unexpected ${tool}`);
  };
  const a = jiraAdapter({ call, server: 'J' });
  const recent = await a.optionsFromRecentIssues();
  assert.equal(calls.find((c) => c.tool === 'searchJiraIssuesUsingJql').input.jql, RECENT_ISSUES_JQL);
  assert.deepEqual(recent.issueTypes, ['Task']);
  const site = await a.optionsFromSite(['AA', 'BB']);
  assert.deepEqual(site.issueTypes, ['Bug', 'Story']);
  assert.deepEqual(site.statuses.map((s) => s.name), ['AA', 'BB']);
  assert.equal(calls.filter((c) => c.input?.name === 'listJiraProjects').length, 2);
  assert.deepEqual((await a.optionsFromSite([])).statuses.map((s) => s.name), ['SiteWide']);
  await assert.rejects(a.search('status = "Nope"'), /unknown_jira_value: Jira does not know status "Nope", issuetype "Ghost"/);
});

test('i18n: the new advanced-settings strings exist in both languages', () => {
  for (const k of ['fTypes', 'fYesterday', 'fTodayCat', 'fTodayInc', 'fTodayExc', 'fFallback', 'warnConflict', 'msAdd', 'optUnavailable', 'ruleTitle', 'catDone']) {
    assert.ok(STRINGS.en[k] && STRINGS.vi[k], k);
  }
  for (const old of ['issueTypes', 'todayWhich', 'excluded', 'addStatus']) assert.equal(old in STRINGS.en || old in STRINGS.vi, false, old);
});

test('migrate itself adds the includedStatuses list', () => {
  assert.deepEqual(migrate(legacy()).jira.includedStatuses, []);
});

test('v1 backup is never overwritten: a failed first save keeps it, and a second store instance does not replace it', async () => {
  const { docs, db } = memoryDb();
  const v1 = legacy();
  docs.set('data/users/u1/config', v1);
  let fail = true;
  const flaky = { doc: (p) => { const d = db.doc(p); return p.endsWith('/config') ? { ...d, set: async (v) => { if (fail) throw new Error('write failed'); return d.set(v); } } : d; } };
  const first = configStore({ db: flaky, userId: 'u1' });
  const { config } = await first.load();
  await assert.rejects(first.save(config), /write failed/);
  assert.deepEqual(docs.get('data/users/u1/config-v1-backup'), v1);
  docs.set('data/users/u1/config', { ...v1, report: { ...v1.report, greeting: 'edited by an older build' } });
  fail = false;
  const second = configStore({ db: flaky, userId: 'u1' });
  await second.save((await second.load()).config);
  assert.deepEqual(docs.get('data/users/u1/config-v1-backup'), v1);
});

test('stored values are validated on load: corrupt v2 documents are reported, not used', async () => {
  const { docs, db } = memoryDb();
  const store = configStore({ db, userId: 'u2' });
  for (const bad of ['a\nb', 'x'.repeat(101)]) {
    docs.set('data/users/u2/config', { ...defaultConfig(), jira: { ...defaultConfig().jira, excludedStatuses: [bad] } });
    const out = await store.load();
    assert.equal(out.config, null);
    assert.match(out.invalid.join(' '), /excludedStatuses/);
  }
  docs.set('data/users/u2/config', { ...defaultConfig(), jira: { ...defaultConfig().jira, issueTypes: 'Task' } });
  assert.ok((await store.load()).invalid);
});

test('option cache key follows the resolved site even when the config has no cloudId', () => {
  const c = jira({ cloudId: null });
  assert.notEqual(cacheKeyOf(c, 'site-a'), cacheKeyOf(c, 'site-b'));
  assert.equal(cacheKeyOf(c, 'site-a'), cacheKeyOf(c, 'site-a'));
});

test('unknown Jira values are structured, including names with apostrophes', async () => {
  const call = async (server, tool) => {
    if (tool === 'getAccessibleAtlassianResources') return fx.sites(1);
    throw new Error("JQL validation failed: The value 'O'Brien's' does not exist for the field 'status'. The value 'Ghost' does not exist for the field 'issuetype'.");
  };
  const err = await jiraAdapter({ call, server: 'J' }).search('x').catch((e) => e);
  assert.equal(err.code, 'unknown_jira_value');
  assert.deepEqual(err.values, [{ field: 'status', value: "O'Brien's" }, { field: 'issuetype', value: 'Ghost' }]);
});

test('queued edits cannot create a conflict: values already blocked by the other list are dropped, existing ones kept', () => {
  assert.deepEqual(keepNew(['Review'], ['Review', 'Testing', 'Blocked'], ['testing']), ['Review', 'Blocked']);
  assert.deepEqual(keepNew([], ['Testing'], ['Testing']), []);
  assert.deepEqual(keepNew(['Testing'], ['Testing'], ['Testing']), ['Testing']);
});

test('sprint scope: default is the current sprint for Today and the To Do suggestions, never the backlog', () => {
  const c = defaultConfig();
  assert.deepEqual(c.jira.sprints, []);
  assert.match(todayJql(c), /AND sprint in openSprints\(\) ORDER BY priority DESC, Rank ASC$/);
  assert.match(fallbackJql(c), /AND sprint in openSprints\(\) ORDER BY priority DESC, Rank ASC$/);
  assert.doesNotMatch(yesterdayJql(c, range), /sprint/);
});

test('sprint scope: explicit sprints are quoted literals and replace the current-sprint clause', () => {
  const c = jira({ sprints: ['Sprint 12', 'Q"4 \\ plan'] });
  assert.match(todayJql(c), /AND sprint in \("Sprint 12", "Q\\"4 \\\\ plan"\) ORDER BY/);
  assert.doesNotMatch(todayJql(c), /openSprints/);
  assert.match(fallbackJql(jira({ sprints: ['Sprint 12'] })), /AND sprint = "Sprint 12" ORDER BY/);
  assert.equal(validateConfig(c).ok, true);
  assert.equal(validateConfig(jira({ sprints: ['a\nb'] })).ok, false);
});

test('sprint scope: no active sprint gives an empty Today, never a backlog fallback', async () => {
  const searched = [];
  const jiraApi = { search: async (jql) => { searched.push(jql); return []; } };
  const out = await generateReport({ jira: jiraApi, now: new Date('2026-12-17T03:00:00Z') }, defaultConfig('UTC'));
  assert.equal(out.report.nothingToReport, true);
  assert.ok(searched.filter((j) => j.includes('assignee = currentUser()')).every((j) => j.includes('sprint in openSprints()')));
});

test('sprint scope: an unknown sprint name from Jira is a structured error for the sprint field', async () => {
  const call = async (server, tool) => {
    if (tool === 'getAccessibleAtlassianResources') return fx.sites(1);
    throw new Error("JQL validation failed: Sprint with name 'Ghost Sprint' does not exist or you do not have permission to view it.");
  };
  const err = await jiraAdapter({ call, server: 'J' }).search('x').catch((e) => e);
  assert.equal(err.code, 'unknown_jira_value');
  assert.deepEqual(err.values, [{ field: 'sprint', value: 'Ghost Sprint' }]);
});

test('sprint scope: old v1 and v2 configs without sprints load as current sprint', async () => {
  assert.deepEqual(withDefaults(pickKnown(migrate(legacy()))).jira.sprints, []);
  const { docs, db } = memoryDb();
  const v2 = defaultConfig();
  delete v2.jira.sprints;
  docs.set('data/users/s1/config', v2);
  const out = await configStore({ db, userId: 's1' }).load();
  assert.deepEqual(out.config.jira.sprints, []);
});

test('reset deletes every per-user document the app created', async () => {
  const { docs, db } = memoryDb();
  const store = configStore({ db, userId: 'u9' });
  docs.set('data/users/u9/config', legacy());
  await store.save((await store.load()).config);
  await optionsStore({ db, userId: 'u9' }).save({ cacheKey: 'k' });
  assert.equal(docs.size, 3);
  await store.reset();
  assert.equal(docs.size, 0);
});

test('auto-submit is gone: old configs that had it load safely, drop the key and keep everything else', async () => {
  const { docs, db } = memoryDb();
  const old = legacy();
  old.schedule = { ...old.schedule, enabled: true, submit: 'auto' };
  old.report.greeting = 'Hello team';
  docs.set('data/users/a1/config', old);
  const store = configStore({ db, userId: 'a1' });
  const { config } = await store.load();
  assert.equal('submit' in config.schedule, false);
  assert.deepEqual(validateConfig(config), { ok: true, errors: [] });
  assert.equal(config.schedule.enabled, false);
  assert.equal(config.schedule.setupConfirmedAt, null);
  assert.equal((await store.load()).autoSubmitRetired, true);
  assert.equal(config.report.greeting, 'Hello team');
  await store.save(config);
  assert.equal('submit' in docs.get('data/users/a1/config').schedule, false);
  assert.deepEqual(docs.get('data/users/a1/config-v1-backup'), old);
  docs.set('data/users/a2/config', { ...defaultConfig(), schedule: { ...defaultConfig().schedule, submit: 'auto' } });
  const v2 = await configStore({ db, userId: 'a2' }).load();
  assert.equal(v2.config.schedule.enabled, false);
  assert.equal(v2.autoSubmitRetired, true);
  assert.equal('submit' in v2.config.schedule, false);
});

test('a config that had auto-submit confirmed is switched off so the old task is not shown as a safe draft', async () => {
  const { docs, db } = memoryDb();
  docs.set('data/users/a3/config', { ...defaultConfig(), schedule: { ...defaultConfig().schedule, enabled: true, setupConfirmedAt: '2026-01-01T00:00:00Z', submit: 'auto' } });
  const { config } = await configStore({ db, userId: 'a3' }).load();
  assert.equal(config.schedule.enabled, false);
  assert.equal(config.schedule.setupConfirmedAt, null);
});

test('setup prompt never contains a posting instruction, whatever the saved config says', () => {
  const prompts = [defaultConfig(), withDefaults({ schedule: { enabled: true, submit: 'auto' } })].map((c) => buildSetupPrompt(c, '0.3.0'));
  for (const p of prompts) {
    assert.match(p, /do not post anything/i);
    assert.doesNotMatch(p, /post the report|post it once|never post twice|slack_send_message|"submit"/i);
  }
});
