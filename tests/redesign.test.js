import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaultConfig, pickKnown, validateConfig, withDefaults } from '../src/config.js';
import { addDays, dayWindow, isYmd, startOfDayEpoch } from '../src/dates.js';
import { jiraAdapter } from '../src/adapters/jira.js';
import { slackAdapter } from '../src/adapters/slack.js';
import { buildSetupPrompt, cronOf, scheduleState } from '../src/schedule.js';
import { checkDuplicate, generateReport, submitReport } from '../src/workflow.js';
import { STRINGS, setLang, t } from '../src/app/i18n.js';
import { resolveTheme } from '../src/app/theme.js';

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));
const cfg = withDefaults({ slack: { channelId: 'C0TESTCHAN1' } });
const now = new Date('2026-12-17T03:00:00Z');

const reminder = (ymd, n) => {
  const ts = startOfDayEpoch(ymd, 'UTC') + 32400;
  return { ts: `${ts}.00000${n}`, text: `=== Message from Slackbot (USLACKBOT) at ${ymd} 09:00:00 +00 === \nMessage TS: ${ts}.00000${n}\n> Reminder: *DAILY REPORT*\n> Thread: 1 replies (latest: ${ymd} 10:00:00 +00)\n` };
};

function connectors({ channelText, thread = 'slack-thread-others.json' }) {
  const log = [];
  const call = async (server, tool, input) => {
    log.push({ tool, input });
    if (tool === 'getAccessibleAtlassianResources') return fx('jira-sites.json');
    if (tool === 'searchJiraIssuesUsingJql') return fx('jira-chat.json');
    if (tool === 'slack_read_user_profile') return fx('slack-profile.json');
    if (tool === 'slack_read_channel') return { messages: channelText, pagination_info: 'There are no more messages available.\n' };
    if (tool === 'slack_read_thread') return fx(thread);
    if (tool === 'slack_send_message') return { ok: true };
    throw new Error(`unexpected ${tool}`);
  };
  return { log, jira: jiraAdapter({ call, server: 'J' }), slack: slackAdapter({ call, describe: async () => ({ description: 'user_id is U0000000M1.' }), server: 'S' }) };
}

test('dates: addDays, isYmd and dayWindow honour the timezone and DST length', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(isYmd('2026-02-30'), false);
  assert.equal(isYmd('2026-12-17'), true);
  const sg = dayWindow('2026-12-17', 'Asia/Singapore');
  assert.equal(sg.latest - sg.oldest, 86400);
  assert.equal(sg.oldest, startOfDayEpoch('2026-12-17', 'UTC') - 8 * 3600);
  const dst = dayWindow('2026-03-08', 'America/New_York');
  assert.equal(dst.latest - dst.oldest, 23 * 3600);
});

test('generateReport uses the report date for Jira dates and previous working day', async () => {
  const c = connectors({ channelText: '' });
  const out = await generateReport({ jira: c.jira, now, reportDate: '2026-12-15' }, cfg);
  assert.match(c.log.find((l) => l.tool === 'searchJiraIssuesUsingJql').input.jql, /DURING \("2026-12-14", "2026-12-15"\)/);
  assert.equal(out.dates.reportDate, '2026-12-15');
  const monday = connectors({ channelText: '' });
  await generateReport({ jira: monday.jira, now, reportDate: '2026-12-14' }, cfg);
  assert.match(monday.log.find((l) => l.tool === 'searchJiraIssuesUsingJql').input.jql, /DURING \("2026-12-11", "2026-12-14"\)/);
});

test('report date must be a real date and never in the future', async () => {
  const c = connectors({ channelText: '' });
  await assert.rejects(generateReport({ jira: c.jira, now, reportDate: '2026-12-18' }, cfg), /future_report_date/);
  await assert.rejects(generateReport({ jira: c.jira, now, reportDate: 'yesterday' }, cfg), /invalid_report_date/);
  await assert.rejects(checkDuplicate({ slack: c.slack, now, reportDate: '2027-01-01' }, cfg), /future_report_date/);
});

test('past date never falls back to today\'s thread: NO_REMINDER and no thread read', async () => {
  const todayOnly = reminder('2026-12-17', 1).text;
  const c = connectors({ channelText: todayOnly });
  const r = await checkDuplicate({ slack: c.slack, now, reportDate: '2026-12-16' }, cfg);
  assert.equal(r.decision, 'NO_REMINDER');
  assert.equal(c.log.filter((l) => l.tool === 'slack_read_thread').length, 0);
  const read = c.log.find((l) => l.tool === 'slack_read_channel').input;
  assert.equal(read.oldest, String(startOfDayEpoch('2026-12-16', 'UTC')));
  assert.equal(read.latest, String(startOfDayEpoch('2026-12-17', 'UTC')));
});

test('past date posts into that day\'s reminder thread even if the connector ignores latest', async () => {
  const past = reminder('2026-12-16', 1);
  const today = reminder('2026-12-17', 2);
  const c = connectors({ channelText: `${today.text}\n${past.text}` });
  const r = await submitReport({ slack: c.slack, now, reportDate: '2026-12-16' }, cfg, 'report');
  assert.equal(r.posted, true);
  assert.equal(r.reminderTs, past.ts);
  const sent = c.log.filter((l) => l.tool === 'slack_send_message');
  assert.deepEqual(sent.map((s) => s.input.thread_ts), [past.ts]);
  assert.match(r.reminderAt, /^2026-12-16 09:00/);
});

test('default report date is today and matches an explicit today', async () => {
  const todayOnly = reminder('2026-12-17', 1).text;
  const a = await checkDuplicate({ slack: connectors({ channelText: todayOnly }).slack, now }, cfg);
  const b = await checkDuplicate({ slack: connectors({ channelText: todayOnly }).slack, now, reportDate: '2026-12-17' }, cfg);
  assert.deepEqual(a, b);
  assert.equal(a.decision, 'PROCEED');
});

test('submit posts the editor text exactly: blank lines, spacing and no None filler', async () => {
  const c = connectors({ channelText: reminder('2026-12-17', 1).text });
  const text = 'Hi\n\nYesterday:\n  • a  \n\nToday:\nBlocker:';
  await submitReport({ slack: c.slack, now }, cfg, text);
  assert.equal(c.log.find((l) => l.tool === 'slack_send_message').input.message, text);
});

test('config: new keys default, legacy configs still load, bad values are rejected', () => {
  const d = defaultConfig();
  assert.deepEqual(d.prefs, { theme: 'dark', language: 'en' });
  assert.equal(d.schedule.setupConfirmedAt, null);
  const legacy = JSON.parse(JSON.stringify(d));
  delete legacy.prefs;
  delete legacy.schedule.setupConfirmedAt;
  const loaded = withDefaults(pickKnown(legacy));
  assert.deepEqual(validateConfig(loaded), { ok: true, errors: [] });
  assert.equal(validateConfig({ ...d, prefs: { theme: 'neon', language: 'en' } }).ok, false);
  assert.equal(validateConfig({ ...d, prefs: { theme: 'dark', language: 'xx' } }).ok, false);
  assert.equal(validateConfig({ ...d, schedule: { ...d.schedule, setupConfirmedAt: 'soon' } }).ok, false);
});

test('theme: new users default to dark, a saved choice is kept', () => {
  assert.equal(withDefaults({}).prefs.theme, 'dark');
  assert.equal(withDefaults({ prefs: { theme: 'system' } }).prefs.theme, 'system');
  assert.equal(withDefaults({ prefs: { theme: 'light' } }).prefs.theme, 'light');
});

test('schedule: never active without the user\'s confirmation; prompt carries mode and no identity', () => {
  const on = withDefaults({ slack: { channelId: 'C0TESTCHAN1' }, schedule: { enabled: true } });
  assert.equal(scheduleState(defaultConfig()), 'off');
  assert.equal(scheduleState(on), 'not_set_up');
  assert.equal(scheduleState(withDefaults({ schedule: { enabled: true, setupConfirmedAt: '2026-12-17T01:00:00Z' } })), 'confirmed');
  assert.equal(cronOf(on.schedule), '2 9 * * 1,2,3,4,5');
  const manual = buildSetupPrompt(on, '0.3.0');
  assert.match(manual, /do not post/i);
  assert.match(manual, /cron "2 9 \* \* 1,2,3,4,5"/);
  assert.doesNotMatch(manual, /post the report|post it once|never post twice|slack_send|submit/i);
  assert.doesNotMatch(manual, /@[a-z0-9.-]+\.[a-z]{2,}/i);
});

test('i18n: both languages define the same keys, fall back and interpolate', () => {
  assert.deepEqual(Object.keys(STRINGS.vi).sort(), Object.keys(STRINGS.en).sort());
  setLang('vi');
  assert.match(t('skip', { date: 'x', channel: 'y' }), /x/);
  setLang('xx');
  assert.equal(t('submit'), 'Submit to thread');
  setLang('en');
  assert.equal(t('missing_key_for_test'), 'missing_key_for_test');
});

test('theme: system follows the OS, explicit choices win', () => {
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

test('template: every element id the app code uses exists, and the old split fields are gone', () => {
  const html = readFileSync(new URL('../src/app/index.template.html', import.meta.url), 'utf8');
  const dynamic = new Set(['submit', 'cancel-post', 'confirm-post', 's-prompt']);
  for (const f of ['main.js', 'settings-view.js']) {
    const src = readFileSync(new URL(`../src/app/${f}`, import.meta.url), 'utf8');
    for (const [, id] of src.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(dynamic.has(id) || html.includes(`id="${id}"`), `${f} uses missing #${id}`);
  }
  for (const gone of ['yesterday', 'today', 'blocker', 'preview', 'check']) assert.doesNotMatch(html, new RegExp(`id="${gone}"`));
  assert.match(html, /<details id="evidence">/);
});

test('jira site url: only a plain https origin for the chosen site, otherwise null', async () => {
  const { pickSiteUrl } = await import('../src/jira.js');
  const raw = (url) => ({ data: { resources: [{ cloudId: 'a', url }, { cloudId: 'b', url: 'https://other.example.com' }] } });
  assert.equal(pickSiteUrl(raw('https://team.example.com/'), 'a'), 'https://team.example.com');
  assert.equal(pickSiteUrl(raw('http://team.example.com'), 'a'), null);
  assert.equal(pickSiteUrl(raw('javascript:alert(1)'), 'a'), null);
  assert.equal(pickSiteUrl(raw('https://team.example.com/x?y=1'), 'a'), null);
  assert.equal(pickSiteUrl(raw(undefined), 'a'), null);
  assert.equal(pickSiteUrl(raw('https://team.example.com'), 'missing'), null);
  const c = connectors({ channelText: '' });
  assert.equal(await c.jira.siteUrl(), fx('jira-sites.json').data.resources[0].url?.replace(/\/+$/, '') ?? null);
});

const jqlProbe = () => {
  const jqls = [];
  return { jqls, jira: { search: async (jql) => (jqls.push(jql), []) } };
};
const duringOf = (jqls) => jqls[0].match(/DURING \("([\d-]+)", "([\d-]+)"\)/).slice(1);
const policyCfg = (schedule = {}) => withDefaults({ schedule: { timezone: 'UTC', ...schedule } });

test('setup prompt states the dynamic previous-working-day rule and freezes no date', () => {
  const holidays = ['2026-12-25', '2027-01-01'];
  const p = buildSetupPrompt(policyCfg({ timezone: 'Asia/Singapore', workingDays: [1, 2, 3, 4, 5], holidays }), '1.0.3');
  for (const needle of ['<PREVIOUS_WORKING_DAY>', '<TODAY>', 'Asia/Singapore', 'Monday, Tuesday, Wednesday, Thursday, Friday', 'at run time', 'same rule', '2026-12-25']) assert.ok(p.includes(needle), needle);
  assert.match(p, /DURING \("<PREVIOUS_WORKING_DAY>", "<TODAY>"\)/);
  assert.deepEqual([...new Set(p.match(/\d{4}-\d{2}-\d{2}(?!T)/g))].sort(), holidays);
  assert.doesNotMatch(p, /\d{4}-\d{2}-\d{2}T/);
});

test('generateReport JQL window: Monday -> Friday, Tue-Fri -> previous day', async () => {
  for (const [day, prev] of [['2026-12-21', '2026-12-18'], ['2026-12-22', '2026-12-21'], ['2026-12-23', '2026-12-22'], ['2026-12-24', '2026-12-23'], ['2026-12-25', '2026-12-24']]) {
    const { jqls, jira } = jqlProbe();
    const out = await generateReport({ jira, now: new Date(`${day}T12:00:00Z`) }, policyCfg());
    assert.deepEqual(duringOf(jqls), [prev, day]);
    assert.equal(out.dates.previousWorkday, prev);
  }
});

test('generateReport JQL window crosses month and year boundaries', async () => {
  for (const [day, prev] of [['2026-03-02', '2026-02-27'], ['2027-01-04', '2027-01-01']]) {
    const { jqls, jira } = jqlProbe();
    await generateReport({ jira, now: new Date(`${day}T12:00:00Z`) }, policyCfg());
    assert.deepEqual(duringOf(jqls), [prev, day]);
  }
});

test('generateReport skips a holiday Friday and honours custom working days', async () => {
  const hol = jqlProbe();
  await generateReport({ jira: hol.jira, now: new Date('2026-12-21T12:00:00Z') }, policyCfg({ holidays: ['2026-12-18'] }));
  assert.deepEqual(duringOf(hol.jqls), ['2026-12-17', '2026-12-21']);
  const custom = jqlProbe(); // Sun-Thu week: Sunday looks back to Thursday
  await generateReport({ jira: custom.jira, now: new Date('2026-12-20T12:00:00Z') }, policyCfg({ workingDays: [0, 1, 2, 3, 4] }));
  assert.deepEqual(duringOf(custom.jqls), ['2026-12-17', '2026-12-20']);
});

test('generateReport reads today in the configured timezone', async () => {
  const instant = new Date('2026-12-21T20:00:00Z'); // Mon 21 in Los Angeles, Tue 22 in Singapore
  const sg = jqlProbe();
  const la = jqlProbe();
  await generateReport({ jira: sg.jira, now: instant }, policyCfg({ timezone: 'Asia/Singapore' }));
  await generateReport({ jira: la.jira, now: instant }, policyCfg({ timezone: 'America/Los_Angeles' }));
  assert.deepEqual(duringOf(sg.jqls), ['2026-12-21', '2026-12-22']);
  assert.deepEqual(duringOf(la.jqls), ['2026-12-18', '2026-12-21']);
});

test('prompt rule (independent re-implementation) matches generateReport', async () => {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const byPrompt = (today, { workingDays, holidays }) => {
    const d = new Date(`${today}T00:00:00Z`);
    do d.setUTCDate(d.getUTCDate() - 1);
    while (!workingDays.includes(d.getUTCDay()) || holidays.includes(d.toISOString().slice(0, 10)));
    return d.toISOString().slice(0, 10);
  };
  const setups = [{ workingDays: [1, 2, 3, 4, 5], holidays: [] }, { workingDays: [1, 2, 3, 4, 5], holidays: ['2026-12-25', '2027-01-01'] }, { workingDays: [0, 1, 2, 3, 4, 6], holidays: ['2026-12-20'] }];
  for (const sc of setups) {
    assert.ok(buildSetupPrompt(policyCfg(sc)).includes(sc.workingDays.map((d) => names[d]).join(', ')));
    for (const today of ['2026-03-02', '2026-12-21', '2026-12-28', '2027-01-04', '2027-01-05', '2026-12-20']) {
      const { jira } = jqlProbe();
      const out = await generateReport({ jira, now: new Date(`${today}T12:00:00Z`) }, policyCfg(sc));
      assert.equal(out.dates.previousWorkday, byPrompt(today, sc), `${today} ${JSON.stringify(sc)}`);
    }
  }
});

test('setup prompt states Yesterday selection, Jira timezone caveat and no Monday-only wording', () => {
  const mk = (jira, schedule) => buildSetupPrompt(withDefaults({ jira, schedule: { timezone: 'UTC', ...schedule } }));
  assert.match(mk({}), /current status category is Done\./);
  assert.match(mk({ yesterdayCategories: ['Done', 'In Progress'] }), /current status category is Done, In Progress\./);
  assert.match(mk({ yesterdayCategories: [] }), /current status category is any category/);
  const p = mk({}, { timezone: 'Asia/Singapore', workingDays: [0, 1, 2, 3, 4] });
  assert.match(p, /de-duplicate by issue key/);
  assert.match(p, /profile timezone of the Jira user[^\n]*differs from Asia\/Singapore, tell me in the draft/);
  assert.doesNotMatch(p, /Monday gives Friday by default/);
});

test('previous-day label: Last Friday on Monday, Yesterday on adjacent day, Last <weekday> otherwise', async () => {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const cases = [
    ['2026-12-21', {}, 'Last Friday'],
    ['2026-12-22', {}, 'Yesterday'],
    ['2026-12-25', {}, 'Yesterday'],
    ['2026-12-28', { holidays: ['2026-12-25'] }, 'Last Thursday'],
    ['2026-12-21', { holidays: ['2026-12-18'] }, 'Last Thursday'],
    ['2026-12-20', { workingDays: [0, 1, 2, 3, 4] }, 'Last Thursday'],
    ['2027-01-04', { holidays: ['2027-01-01'] }, 'Last Thursday'],
    ['2026-03-02', {}, 'Last Friday'],
  ];
  for (const [day, schedule, label] of cases) {
    const sc = policyCfg(schedule);
    const out = await generateReport({ jira: jqlProbe().jira, now: new Date(`${day}T12:00:00Z`) }, sc);
    assert.equal(out.dates.yesterdayLabel, label, `${day} ${JSON.stringify(schedule)}`);
    assert.ok(out.report.text.startsWith(`Daily update\n\n${label}:\n\n`), out.report.text);
    assert.doesNotMatch(out.report.text, label === 'Yesterday' ? /Last \w+day:/ : /Yesterday:/);
    const prompt = buildSetupPrompt(sc);
    assert.ok(prompt.includes('"Last <weekday name of PREVIOUS_WORKING_DAY>"'));
    assert.ok(names.includes(label.replace('Last ', '')) || label === 'Yesterday');
  }
});

test('previous-day label: manual report date override and timezone use the same rule', async () => {
  const manual = await generateReport({ jira: jqlProbe().jira, now: new Date('2026-12-23T12:00:00Z'), reportDate: '2026-12-21' }, policyCfg());
  assert.equal(manual.dates.yesterdayLabel, 'Last Friday');
  const instant = new Date('2026-12-21T20:00:00Z'); // Mon in Los Angeles, Tue in Singapore
  const la = await generateReport({ jira: jqlProbe().jira, now: instant }, policyCfg({ timezone: 'America/Los_Angeles' }));
  const sg = await generateReport({ jira: jqlProbe().jira, now: instant }, policyCfg({ timezone: 'Asia/Singapore' }));
  assert.equal(la.dates.yesterdayLabel, 'Last Friday');
  assert.equal(sg.dates.yesterdayLabel, 'Yesterday');
});

test('previous-day label: customised Yesterday heading is kept for the adjacent-day case only', async () => {
  const c = withDefaults({ schedule: { timezone: 'UTC' }, report: { sections: { yesterday: 'Done' } } });
  const tue = await generateReport({ jira: jqlProbe().jira, now: new Date('2026-12-22T12:00:00Z') }, c);
  const mon = await generateReport({ jira: jqlProbe().jira, now: new Date('2026-12-21T12:00:00Z') }, c);
  assert.match(tue.report.text, /^Daily update\n\nDone:\n/);
  assert.match(mon.report.text, /^Daily update\n\nLast Friday:\n/);
  assert.doesNotMatch(buildSetupPrompt(c), /greeting, (Yesterday|Done), Today/);
  assert.match(buildSetupPrompt(c), /heading is "Done" only when PREVIOUS_WORKING_DAY is the calendar day right before TODAY/);
});

test('submission eligibility: a generated report is stale once the selected date differs', async () => {
  const { isStaleFor } = await import('../src/report.js');
  assert.equal(isStaleFor('2026-12-21', '2026-12-21'), false);
  assert.equal(isStaleFor('2026-12-21', '2026-12-22'), true);
  assert.equal(isStaleFor('2026-12-21', '2026-12-18'), true);
  assert.equal(isStaleFor(null, '2026-12-22'), false); // hand-typed report, never generated
  assert.equal(isStaleFor('2026-12-21', '2026-12-21'), false); // date restored: eligible again
});

test('app wires the stale check into submit eligibility and keeps the regeneration warning', () => {
  const main = readFileSync(new URL('../src/app/main.js', import.meta.url), 'utf8');
  const canSubmit = main.split('\n').find((l) => l.startsWith('const canSubmit'));
  assert.match(canSubmit, /!isStaleFor\(state\.generatedFor, state\.reportDate\)/);
  assert.match(main, /state\.generatedFor !== v\) say\(t\('dateChanged'\)\)/);
  // the date control cannot change while generating or while a post is armed, and the irreversible step re-checks
  assert.match(main, /const frozen = state\.busy \|\| state\.armed/);
  assert.match(main, /\$\('date'\)\.disabled = frozen/);
  assert.match(main, /if \(isStaleFor\(state\.generatedFor, f\.reportDate\)\) \{\n    cancelArm\(\);/);
  assert.match(main, /import \{ isStaleFor \} from '\.\.\/report\.js'/);
});

test('sections: finds each heading, counts its lines, and reports a missing one as null', async () => {
  const { sectionOffsets } = await import('../src/app/sections.js');
  const text = 'Daily update\n\nLast Friday:\n\n• a\n• b\n\nToday:\n\n• c\n\nBlocker:\n\n• None';
  const heads = ['Last Friday', 'Today', 'Blocker'];
  const got = sectionOffsets(text, heads);
  assert.deepEqual(got.map((o) => o.lines), [2, 1, 1]);
  got.forEach((o, i) => assert.equal(text.slice(o.start, o.end), `${heads[i]}:`));
  assert.equal(got[1].line, 7);
  const edited = sectionOffsets(text.replace('Today:', 'Later:'), heads);
  assert.equal(edited[1], null);
  assert.equal(edited[0].lines, 4, 'a removed heading leaves its lines with the section above');
  assert.deepEqual(sectionOffsets('', heads), [null, null, null]);
  assert.deepEqual(sectionOffsets('Today: not a heading', ['', 'Today', 'x']), [null, null, null]);
  assert.equal(sectionOffsets('  Today:  \n• x', ['Today'])[0].start, 2);
  const greeted = sectionOffsets('Today:\n\nYesterday:\n• a\n\nToday:\n• b\n\nBlocker:\n• None', ['Yesterday', 'Today', 'Blocker']);
  assert.deepEqual(greeted.map((o) => o.line), [2, 5, 8], 'a greeting equal to a heading does not claim the chip');
  assert.deepEqual(sectionOffsets('Today:\n• b\n\nYesterday:\n• a', ['Yesterday', 'Today']).map((o) => o.line), [3, 0], 'reordered by hand still resolves');
  assert.deepEqual(sectionOffsets('A:\r\n• x\r\nB:\r\n• y', ['A', 'B']).map((o) => [o.line, o.lines]), [[0, 1], [2, 1]]);
});

test('report state: submitted only for the exact text, date and channel that were posted', async () => {
  const { reportState } = await import('../src/app/sections.js');
  const base = { generating: false, text: 'r', generatedText: 'r', posted: null, reportDate: '2026-12-17', channelId: 'C1' };
  assert.equal(reportState({ ...base, text: '  ' }), 'empty');
  assert.equal(reportState(base), 'draft');
  assert.equal(reportState({ ...base, generatedText: '' }), 'draft', 'hand-typed text is a draft');
  assert.equal(reportState({ ...base, text: 'r2' }), 'edited');
  assert.equal(reportState({ ...base, generating: true }), 'generating');
  const posted = { text: 'r', date: '2026-12-17', channelId: 'C1' };
  assert.equal(reportState({ ...base, posted }), 'submitted');
  assert.equal(reportState({ ...base, posted, channelId: 'C2' }), 'draft', 'another channel is not submitted');
  assert.equal(reportState({ ...base, posted, reportDate: '2026-12-18' }), 'draft');
  assert.equal(reportState({ ...base, posted, text: 'r2' }), 'edited');
});

test('template: family tokens, shell ids and version id are present; the old private variables are gone', () => {
  const html = readFileSync(new URL('../src/app/index.template.html', import.meta.url), 'utf8');
  for (const id of ['shell', 'nav', 'nav-toggle', 'page-title', 'rstate', 'sec-0', 'sec-1', 'sec-2', 'sched-meta', 'ev-empty', 'app-version', 'target', 'status', 'act']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /--primary:var\(--brand-600\)/);
  assert.match(html, /--brand-600:#0F766E/);
  assert.match(html, /\[data-theme=dark\]\{/);
  assert.doesNotMatch(html, /var\(--(bg|panel|ink|muted|line|accent|accent-ink|soft|focus|ok|err|err-bg|warn-bg|warn-line|warn-ink)\)/);
  for (const tok of new Set([...html.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))) assert.ok(html.includes(`${tok}:`), `${tok} is used but not defined`);
});

test('i18n: every key used by the template exists in English and Vietnamese', async () => {
  const { STRINGS } = await import('../src/app/i18n.js');
  const html = readFileSync(new URL('../src/app/index.template.html', import.meta.url), 'utf8');
  for (const [, key] of html.matchAll(/data-i18n(?:-aria|-ph)?="(\w+)"/g)) for (const l of ['en', 'vi']) assert.ok(STRINGS[l][key], `${l}.${key}`);
  for (const key of ['schedOnChip', 'stEmpty', 'stDraft', 'stGenerating', 'stSubmitted', 'navCollapse', 'navExpand', 'evNone']) for (const l of ['en', 'vi']) assert.ok(STRINGS[l][key], `${l}.${key}`);
});
