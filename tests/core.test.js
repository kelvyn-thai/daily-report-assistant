import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultConfig, pickKnown, validateConfig, withDefaults } from '../src/config.js';
import { dateInTimezone, previousWorkingDay, startOfDayEpoch } from '../src/dates.js';
import { yesterdayJql, todayJql, fallbackJql } from '../src/jql.js';
import { normalizeIssues, pickCloudId, selectItems } from '../src/jira.js';
import { formatReport } from '../src/report.js';
import * as fx from './fixtures/shapes.js';

const cfg = withDefaults({ jira: { issueTypes: ['Task', 'Sub-task'], excludedStatuses: ['In Review'], todoFallback: { statuses: ['TODO'], streamRegex: '^\\[[^\\]]+\\]' } } });

test('default config is valid and manual by default', () => {
  assert.deepEqual(validateConfig(cfg), { ok: true, errors: [] });
  assert.equal('submit' in cfg.schedule, false);
  assert.equal(cfg.schedule.enabled, false);
});

test('validateConfig rejects bad input', () => {
  const bad = withDefaults({ schedule: { submit: 'draft', time: '9am', timezone: 'Mars/Base' }, slack: { channelId: 'x' }, jira: { issueTypes: 'Task' } });
  const { ok, errors } = validateConfig(bad);
  assert.equal(ok, false);
  assert.ok(errors.length >= 5, errors.join('; '));
  assert.equal(validateConfig(null).ok, false);
});

test('withDefaults keeps user values and fills the rest', () => {
  const c = withDefaults({ report: { greeting: 'Hi' } });
  assert.equal(c.report.greeting, 'Hi');
  assert.equal(c.report.bullet, '•');
});

test('previousWorkingDay: Monday goes to Friday, midweek goes to yesterday', () => {
  assert.equal(previousWorkingDay('2026-12-14', cfg.schedule), '2026-12-11');
  assert.equal(previousWorkingDay('2026-12-17', cfg.schedule), '2026-12-16');
});

test('previousWorkingDay skips holidays and rejects impossible config', () => {
  const s = { ...cfg.schedule, holidays: ['2026-12-16'] };
  assert.equal(previousWorkingDay('2026-12-17', s), '2026-12-15');
  assert.throws(() => previousWorkingDay('2026-12-17', { workingDays: [], holidays: [] }), /no working day/);
});

test('dateInTimezone uses the zone, not the machine', () => {
  const t = new Date('2026-12-16T18:30:00Z');
  assert.equal(dateInTimezone(t, 'Asia/Singapore'), '2026-12-17');
  assert.equal(dateInTimezone(t, 'UTC'), '2026-12-16');
});

test('JQL matches the verified rules', () => {
  assert.equal(
    yesterdayJql(cfg, { previousWorkday: '2026-12-16', today: '2026-12-17' }),
    'issuetype in ("Task", "Sub-task") AND status CHANGED BY currentUser() DURING ("2026-12-16", "2026-12-17") ORDER BY updated DESC',
  );
  assert.equal(
    todayJql(cfg),
    'issuetype in ("Task", "Sub-task") AND assignee = currentUser() AND statusCategory in ("To Do", "In Progress") AND sprint in openSprints() AND status NOT IN ("In Review") ORDER BY priority DESC, Rank ASC',
  );
  assert.equal(
    fallbackJql(cfg),
    'issuetype in ("Task", "Sub-task") AND assignee = currentUser() AND status = "TODO" AND sprint in openSprints() ORDER BY priority DESC, Rank ASC',
  );
});

test('JQL escapes quotes and adds project scope', () => {
  const c = withDefaults({ jira: { issueTypes: ['Ta"sk'], projects: ['APP'] } });
  assert.match(todayJql(c), /issuetype in \("Ta\\"sk"\) AND project in \("APP"\)/);
});

test('normalizeIssues accepts chat shape, bridge shape and JSON text', () => {
  const items = [fx.doneIssue, fx.stillOpen];
  const a = normalizeIssues(fx.chatShape(items));
  assert.deepEqual(normalizeIssues(fx.bridgeShape(items)), a);
  assert.deepEqual(normalizeIssues(JSON.stringify(fx.chatShape(items))), a);
  assert.deepEqual(a[0], { key: 'APP-1', summary: '[Alpha] Build form', type: 'Task', status: 'Done', category: 'Done' });
});

test('normalizeIssues fails loudly on unknown shapes', () => {
  assert.throws(() => normalizeIssues({ foo: 1 }), /unknown_jira_shape/);
  assert.throws(() => normalizeIssues('not json'), /unknown_jira_shape/);
  assert.throws(() => normalizeIssues(fx.chatShape([{ key: 'APP-1' }])), /unknown_jira_shape/);
});

test('pickCloudId reads cloudId and asks to choose when several', () => {
  assert.deepEqual(pickCloudId(fx.sites(1)), { cloudId: 'cloud-0' });
  assert.deepEqual(pickCloudId(fx.sites(2)), { choices: ['cloud-0', 'cloud-1'] });
  assert.throws(() => pickCloudId({ data: { resources: [] } }), /unknown_jira_shape/);
});

const norm = (xs) => normalizeIssues(fx.chatShape(xs));

test('selectItems: yesterday keeps Done only, today keeps active and drops excluded statuses', () => {
  const r = selectItems({ yesterday: norm([fx.doneIssue, fx.stillOpen, fx.doneSub]), today: norm([fx.stillOpen, fx.inQa]), fallback: [] }, cfg);
  assert.deepEqual(r.yesterday.map((i) => i.key), ['APP-1', 'APP-2']);
  assert.deepEqual(r.today.map((i) => i.key), ['APP-3']);
});

test('selectItems: fallback only when nothing active, same stream only, capped', () => {
  const fb = norm([fx.todoOtherStream, fx.todoSameStream]);
  const y = norm([fx.doneIssue]);
  const r = selectItems({ yesterday: y, today: [], fallback: fb }, cfg);
  assert.deepEqual(r.today.map((i) => i.key), ['APP-5']);
  const withActive = selectItems({ yesterday: y, today: norm([fx.stillOpen]), fallback: fb }, cfg);
  assert.deepEqual(withActive.today.map((i) => i.key), ['APP-3']);
  const off = selectItems({ yesterday: y, today: [], fallback: fb }, withDefaults({ jira: { todoFallback: { enabled: false } } }));
  assert.deepEqual(off.today, []);
});

test('defaults ship no company rules: nothing excluded, stream filter off, neutral greeting', () => {
  const d = defaultConfig();
  assert.deepEqual(d.jira.excludedStatuses, []);
  assert.equal(d.jira.todoFallback.streamRegex, '');
  assert.equal(d.report.greeting, 'Daily update');
  const fb = norm([fx.todoOtherStream, fx.todoSameStream]);
  const r = selectItems({ yesterday: norm([fx.doneIssue]), today: [], fallback: fb }, d);
  assert.deepEqual(r.today.map((i) => i.key), ['APP-6', 'APP-5']);
});

test('selectItems dedupes by key', () => {
  const r = selectItems({ yesterday: norm([fx.doneIssue, fx.doneIssue]), today: [], fallback: [] }, cfg);
  assert.equal(r.yesterday.length, 1);
});

test('formatReport: layout, empty sections, nothing to report', () => {
  const full = formatReport({ yesterday: norm([fx.doneIssue]), today: norm([fx.stillOpen]) }, cfg);
  assert.equal(
    full.text,
    ['Daily update', '', 'Yesterday:', '', '• [APP-1] [Alpha] Build form', '', 'Today:', '', '• [APP-3] [Beta] Other', '', 'Blocker:', '', '• None'].join('\n'),
  );
  assert.equal(full.nothingToReport, false);
  const onlyYesterday = formatReport({ yesterday: norm([fx.doneIssue]), today: [] }, cfg);
  assert.match(onlyYesterday.text, /Today:\n\n• None/);
  assert.equal(onlyYesterday.nothingToReport, false);
  assert.equal(formatReport({ yesterday: [], today: [] }, cfg).nothingToReport, true);
});

test('formatReport does not interpret $ patterns in summaries', () => {
  const i = { key: 'APP-9', summary: "cost $& and $' check", type: 'Task', status: 'Done', category: 'Done' };
  assert.match(formatReport({ yesterday: [i], today: [] }, cfg).text, /\[APP-9\] cost \$& and \$' check/);
});

test('config rejects unknown keys such as stored identity, and missing timezone or regex', () => {
  assert.equal(validateConfig(withDefaults({ userEmail: 'alex@example.com' })).ok, false);
  assert.equal(validateConfig(withDefaults({ slack: { userId: 'U1' } })).ok, false);
  const noTz = defaultConfig();
  delete noTz.schedule.timezone;
  assert.equal(validateConfig(noTz).ok, false);
  const noRe = defaultConfig();
  delete noRe.jira.todoFallback.streamRegex;
  assert.equal(validateConfig(noRe).ok, false);
});

test('previousWorkingDay handles a long closure', () => {
  const holidays = Array.from({ length: 20 }, (_, i) => new Date(Date.UTC(2026, 11, 16 - i)).toISOString().slice(0, 10));
  assert.equal(previousWorkingDay('2026-12-17', { workingDays: [0, 1, 2, 3, 4, 5, 6], holidays }), '2026-11-26');
});

test('titleFormat replaces every placeholder occurrence', () => {
  const c = withDefaults({ report: { titleFormat: '{key}/{key}: {summary}' } });
  const i = { key: 'APP-1', summary: 'S', type: 'Task', status: 'Done', category: 'Done' };
  assert.match(formatReport({ yesterday: [i], today: [] }, c).text, /• APP-1\/APP-1: S/);
});

test('today list never repeats an item already reported as done yesterday', () => {
  const r = selectItems({ yesterday: norm([fx.doneIssue]), today: norm([fx.doneIssue, fx.stillOpen]), fallback: [] }, cfg);
  assert.deepEqual(r.today.map((i) => i.key), ['APP-3']);
});

test('startOfDayEpoch gives local midnight as epoch seconds', () => {
  assert.equal(startOfDayEpoch('2026-12-17', 'Asia/Singapore'), 1797436800);
  assert.equal(startOfDayEpoch('2026-12-17', 'UTC'), 1797465600);
  assert.equal(startOfDayEpoch('2026-07-01', 'America/New_York'), 1782878400);
});

test('pickKnown drops unknown keys so a newer config loads in older code', () => {
  const c = pickKnown({ ...defaultConfig(), futureSetting: 1, slack: { ...defaultConfig().slack, extra: true } });
  assert.equal('futureSetting' in c, false);
  assert.equal('extra' in c.slack, false);
  assert.deepEqual(validateConfig(withDefaults(c)), { ok: true, errors: [] });
});

test('jira.cloudId accepts null or text only', () => {
  assert.equal(validateConfig(withDefaults({ jira: { cloudId: 'abc' } })).ok, true);
  assert.equal(validateConfig(withDefaults({ jira: { cloudId: '' } })).ok, false);
});

test('streamRegex that matches empty text is rejected, empty means off', () => {
  assert.equal(validateConfig(withDefaults({ jira: { todoFallback: { streamRegex: 'x*' } } })).ok, false);
  assert.equal(validateConfig(withDefaults({ jira: { todoFallback: { streamRegex: '^\\[[^\\]]+\\]' } } })).ok, true);
  assert.equal(validateConfig(defaultConfig()).ok, true);
});

test('blank greeting adds no empty first line', () => {
  const c = withDefaults({ report: { greeting: '  ' } });
  assert.equal(formatReport({ yesterday: [], today: [] }, c).text.split('\n')[0], 'Yesterday:');
});

test('formatReport: every section header sits on its own line after a blank line so Slack never nests it under a bullet', () => {
  const text = formatReport({ yesterday: norm([fx.doneIssue]), today: norm([fx.stillOpen, fx.doneIssue]) }, cfg).text;
  for (const header of ['Yesterday:', 'Today:', 'Blocker:']) assert.ok(text.includes(`\n\n${header}\n\n•`) || text.startsWith(`${header}\n\n•`), header);
  assert.ok(!/•[^\n]*\n(Today|Blocker):/.test(text));
});
