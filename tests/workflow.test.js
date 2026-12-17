import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaultConfig, withDefaults } from '../src/config.js';
import { connectorCaller, discoverServers, payloadOf } from '../src/adapters/mcp.js';
import { jiraAdapter } from '../src/adapters/jira.js';
import { slackAdapter } from '../src/adapters/slack.js';
import { configStore } from '../src/adapters/storage.js';
import { checkDuplicate, generateReport, submitReport } from '../src/workflow.js';

const fx = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const cfg = withDefaults({ slack: { channelId: 'C0TESTCHAN1' } });
const now = new Date('2026-12-17T03:00:00Z');

function fakeConnectors({ threadPages = ['slack-thread-page1.json', 'slack-thread-page2.json'], channel = 'slack-channel-last.json', description = "user_id is U0000000M1." } = {}) {
  const log = [];
  const call = async (server, tool, input) => {
    log.push({ server, tool, input });
    if (tool === 'getAccessibleAtlassianResources') return fx('jira-sites.json');
    if (tool === 'searchJiraIssuesUsingJql') return fx('jira-chat.json');
    if (tool === 'slack_read_user_profile') return fx('slack-profile.json');
    if (tool === 'slack_read_channel') return fx(channel);
    if (tool === 'slack_read_thread') return fx(input.cursor ? threadPages[1] : threadPages[0]);
    if (tool === 'slack_send_message') return { ok: true };
    throw new Error(`unexpected tool ${tool}`);
  };
  const describe = async () => ({ description: description });
  return { log, call, describe };
}

const deps = (c) => ({
  now,
  jira: jiraAdapter({ call: c.call, server: 'J' }),
  slack: slackAdapter({ call: c.call, describe: c.describe, server: 'S' }),
});

test('payloadOf prefers payload, parses JSON text, tolerates content-only results', () => {
  assert.deepEqual(payloadOf({ payload: { a: 1 } }), { a: 1 });
  assert.deepEqual(payloadOf({ payload: '{"a":1}' }), { a: 1 });
  assert.deepEqual(payloadOf({ content: [{ type: 'text', text: '{"a":2}' }] }), { a: 2 });
});

test('discoverServers finds connectors by tool, not by display name', () => {
  const list = { servers: [{ server: 'Some Jira', tools: [{ name: 'searchJiraIssuesUsingJql' }] }, { server: 'Work Slack', tools: [{ name: 'slack_read_channel' }] }, { server: 'artifacts_data', kind: 'artifact', tools: [] }] };
  assert.deepEqual(discoverServers(list), { jira: 'Some Jira', slack: 'Work Slack' });
  assert.deepEqual(discoverServers({ servers: [] }), { jira: null, slack: null });
});

test('connectorCaller unwraps payloads', async () => {
  const mcp = { callTool: async () => ({ payload: { ok: 1 } }), describeTool: async () => ({}), listTools: async () => ({ servers: [] }) };
  assert.deepEqual(await connectorCaller(mcp).call('s', 't', {}), { ok: 1 });
});

test('generateReport runs the three queries and formats the report', async () => {
  const c = fakeConnectors();
  const out = await generateReport(deps(c), cfg);
  const queries = c.log.filter((l) => l.tool === 'searchJiraIssuesUsingJql');
  assert.equal(queries.length, 3);
  assert.equal(queries[0].input.cloudId, '00000000-0000-0000-0000-000000000001');
  assert.match(queries[0].input.jql, /DURING \("2026-12-16", "2026-12-17"\)/);
  assert.equal(out.report.nothingToReport, false);
  assert.match(out.report.text, /^Daily update\n\nYesterday:\n\n• \[APP-1\]/);
});

test('generateReport skips the fallback query when disabled', async () => {
  const c = fakeConnectors();
  await generateReport(deps(c), withDefaults({ jira: { todoFallback: { enabled: false } } }));
  assert.equal(c.log.filter((l) => l.tool === 'searchJiraIssuesUsingJql').length, 2);
});

test('jira adapter asks for a choice when several sites exist and no cloudId is set', async () => {
  const two = { data: { resources: [{ cloudId: 'a' }, { cloudId: 'b' }] } };
  const a = jiraAdapter({ call: async () => two, server: 'J' });
  await assert.rejects(a.siteId(), /choose_jira_site/);
  assert.equal(await jiraAdapter({ call: async () => two, server: 'J', cloudId: 'b' }).siteId(), 'b');
});

test('slack adapter follows thread cursors and reads identity', async () => {
  const c = fakeConnectors();
  const s = slackAdapter({ call: c.call, describe: c.describe, server: 'S' });
  const t = await s.readThread('C0TESTCHAN1', '1797472821.000004');
  assert.equal(t.complete, true);
  assert.equal(t.messages.length, 5);
  assert.equal(c.log.filter((l) => l.tool === 'slack_read_thread').length, 2);
  assert.deepEqual(await s.me(), { name: 'Me Example', email: 'me@example.com', userId: 'U0000000M1' });
});

test('slack adapter identity survives a missing tool description', async () => {
  const c = fakeConnectors();
  const s = slackAdapter({ call: c.call, describe: async () => { throw new Error('no schema'); }, server: 'S' });
  assert.equal((await s.me()).userId, null);
});

test('slack adapter stops on an endless cursor and on an unknown shape', async () => {
  const loop = slackAdapter({ call: async () => fx('slack-channel-more.json'), describe: async () => ({}), server: 'S' });
  await assert.rejects(loop.readChannelSince('C0TESTCHAN1', 1), /too_many_pages/);
  const odd = slackAdapter({ call: async () => ({ weird: true }), describe: async () => ({}), server: 'S' });
  await assert.rejects(odd.readChannelSince('C0TESTCHAN1', 1), /unknown_slack_shape/);
});

test('checkDuplicate: SKIP when my reply is in the thread (second page)', async () => {
  const r = await checkDuplicate(deps(fakeConnectors()), cfg);
  assert.deepEqual([r.decision, r.reason, r.reminderTs], ['SKIP', 'already_replied', '1797472821.000004']);
});

test('checkDuplicate: PROCEED when only others replied', async () => {
  const c = fakeConnectors({ threadPages: ['slack-thread-others.json', 'slack-thread-others.json'] });
  assert.equal((await checkDuplicate(deps(c), cfg)).decision, 'PROCEED');
});

test('checkDuplicate: an unparsed channel message blocks even when a reminder parsed', async () => {
  const c = fakeConnectors();
  const odd = { messages: fx('slack-channel-last.json').messages + '\n=== Message from Broken Header ===\n', pagination_info: 'There are no more messages available.\n' };
  const slack = slackAdapter({ call: async (s, t, i) => (t === 'slack_read_channel' ? odd : c.call(s, t, i)), describe: c.describe, server: 'S' });
  assert.deepEqual(await checkDuplicate({ ...deps(c), slack }, cfg), { decision: 'UNVERIFIED', reason: 'unparsed_message' });
});

test('checkDuplicate: no reminder, no channel, and unknown identity', async () => {
  const none = { messages: '=== Message from Alice Example <alice@example.com> (U0000000A1) at 2026-12-17 09:00:00 +00 === \nMessage TS: 1.1\n> hi', pagination_info: 'There are no more messages available.\n' };
  const c = fakeConnectors();
  const slack = slackAdapter({ call: async (s, t, i) => (t === 'slack_read_channel' ? none : c.call(s, t, i)), describe: c.describe, server: 'S' });
  assert.equal((await checkDuplicate({ ...deps(c), slack }, cfg)).decision, 'NO_REMINDER');
  await assert.rejects(checkDuplicate(deps(c), defaultConfig()), /channel_not_set/);
  const blind = fakeConnectors({ description: 'nothing' });
  const noProfile = slackAdapter({ call: async (s, t, i) => (t === 'slack_read_user_profile' ? { result: '' } : blind.call(s, t, i)), describe: blind.describe, server: 'S' });
  assert.equal((await checkDuplicate({ ...deps(blind), slack: noProfile }, cfg)).reason, 'no_identity');
});

test('submitReport never posts on SKIP and re-checks before posting', async () => {
  const c = fakeConnectors();
  const r = await submitReport(deps(c), cfg, 'hello');
  assert.equal(r.posted, false);
  assert.equal(c.log.filter((l) => l.tool === 'slack_send_message').length, 0);
});

test('submitReport posts once to the reminder thread on PROCEED', async () => {
  const c = fakeConnectors({ threadPages: ['slack-thread-others.json', 'slack-thread-others.json'] });
  const slack = slackAdapter({ call: c.call, describe: c.describe, server: 'S' });
  const r = await submitReport({ ...deps(c), slack }, cfg, 'hello');
  assert.equal(r.posted, true);
  const sent = c.log.filter((l) => l.tool === 'slack_send_message');
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].input, { channel_id: 'C0TESTCHAN1', message: 'hello', thread_ts: '1797472821.000004' });
});

test('config store: load, save validation, tolerant read, too-new version, reset', async () => {
  const docs = new Map();
  const db = { doc: (p) => ({ get: async () => ({ exists: docs.has(p), data: () => docs.get(p) }), set: async (v) => docs.set(p, v), delete: async () => docs.delete(p) }) };
  const store = configStore({ db, userId: 'u1' });
  assert.deepEqual(await store.load(), { config: null });
  await assert.rejects(store.save({ version: 1 }), /invalid_config/);
  await store.save(cfg);
  assert.equal((await store.load()).config.slack.channelId, 'C0TESTCHAN1');
  docs.set('data/users/u1/config', { ...cfg, futureSetting: true });
  assert.equal((await store.load()).config.futureSetting, undefined);
  docs.set('data/users/u1/config', { version: 3 });
  assert.equal((await store.load()).tooNew, true);
  await store.reset();
  assert.deepEqual(await store.load(), { config: null });
});

test('listMyChannels follows the cursor and sorts by name', async () => {
  const pages = [
    { result: '### #zeta\n- **ID:** C0TESTCHAN9\n\nPagination: More results available. Use cursor: "n1"\n' },
    { result: '### #alpha\n- **ID:** C0TESTCHAN1\n\n---\n' },
  ];
  let n = 0;
  const s = slackAdapter({ call: async () => pages[n++], describe: async () => ({}), server: 'S' });
  assert.deepEqual((await s.listMyChannels()).map((c) => c.name), ['alpha', 'zeta']);
});

test('connector error results are thrown, never read as success', async () => {
  const { connectorCaller } = await import('../src/adapters/mcp.js');
  const caller = connectorCaller({ callTool: async () => ({ isError: true, content: [{ type: 'text', text: 'denied' }] }) });
  await assert.rejects(() => caller.call('Slack', 'slack_send_message', {}), /tool_error/);
});
