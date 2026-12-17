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
