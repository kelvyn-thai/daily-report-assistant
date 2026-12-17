import { defaultConfig, validateConfig } from '../config.js';
import { dateInTimezone } from '../dates.js';
import { composeMessage, linesFromText } from '../report.js';
import { checkDuplicate, generateReport, submitReport } from '../workflow.js';
import { connectorCaller, discoverServers } from '../adapters/mcp.js';
import { jiraAdapter } from '../adapters/jira.js';
import { slackAdapter } from '../adapters/slack.js';
import { configStore } from '../adapters/storage.js';

const $ = (id) => document.getElementById(id);
const say = (m) => {
  $('status').textContent = m;
  $('status').classList.toggle('busy', /…$/.test(m));
};

const ERROR_TEXT = {
  server_not_connected: 'is not connected. Add it in Claude settings under Connectors, then reload.',
  needs_reauth: 'needs you to reconnect it in Claude settings under Connectors.',
  selection_required: 'has several connectors with the same name. Choose one when Claude asks.',
  approval_required: 'needs your approval. Click the button again and allow the request.',
  not_in_manifest: 'was not allowed for this app. Reload and allow it when asked.',
  blocked_by_policy: 'is not available to you here.',
  server_unavailable: 'did not answer. Try again in a moment.',
};
const describeError = (e) => {
  const known = ERROR_TEXT[e?.code];
  if (known) return `${e.server ?? 'A connector'} ${known}`;
  return String(e?.message ?? e).slice(0, 300);
};

const state = { channels: [], nothing: false, busy: false, frozen: null, cfg: defaultConfig(Intl.DateTimeFormat().resolvedOptions().timeZone), loaded: false, store: null, deps: null, reminderOk: false, armed: false };

const csv = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

function channelLabel(id) {
  if (!id) return 'not chosen';
  const found = state.channels.find((ch) => ch.id === id);
  return found ? `#${found.name}` : id;
}

function paintContext() {
  const c = state.cfg;
  $('context').textContent = `Channel: ${channelLabel(c.slack.channelId)} · Thread keyword: ${c.slack.reminderKeyword} · Timezone ${c.schedule.timezone} · Today ${dateInTimezone(new Date(), c.schedule.timezone)}`;
}

function paintSettings() {
  const c = state.cfg;
  $('s-keyword').value = c.slack.reminderKeyword;
  $('s-types').value = c.jira.issueTypes.join(', ');
  $('s-excluded').value = c.jira.excludedStatuses.join(', ');
  $('s-fallback').checked = c.jira.todoFallback.enabled;
  $('s-greeting').value = c.report.greeting;
  $('s-cloudid').value = c.jira.cloudId ?? '';
  $('s-projects').value = c.jira.projects.join(', ');
  $('s-stream').value = c.jira.todoFallback.streamRegex;
  $('s-l-yesterday').value = c.report.sections.yesterday;
  $('s-l-today').value = c.report.sections.today;
  $('s-l-blocker').value = c.report.sections.blocker;
  $('s-blocker').value = c.report.blocker;
  $('l-yesterday').textContent = c.report.sections.yesterday;
  $('l-today').textContent = c.report.sections.today;
  $('l-blocker').textContent = c.report.sections.blocker;
  $('s-timezone').value = c.schedule.timezone;
  $('channel-selected').textContent = channelLabel(c.slack.channelId);
  fillChannelSelect();
  paintContext();
  $('channel-hint').textContent = '';
}

function showTab(name) {
  $('report').hidden = name !== 'report';
  $('settings').hidden = name !== 'settings';
  $('tab-report').setAttribute('aria-selected', String(name === 'report'));
  $('tab-settings').setAttribute('aria-selected', String(name === 'settings'));
}

function enableReport() {
  const ready = Boolean(state.cfg.slack.channelId);
  $('gen').disabled = !ready;
  $('check').disabled = !ready;
}

const currentLines = () => ({
  yesterday: linesFromText($('yesterday').value, state.cfg),
  today: linesFromText($('today').value, state.cfg),
  blocker: linesFromText($('blocker').value, state.cfg),
});
const currentMessage = () => state.frozen ?? composeMessage(currentLines(), state.cfg);
const lockEditing = (on) => ['yesterday', 'today', 'blocker', 'gen', 'check', 'save', 'reset', 'channel-select', 'channel-q'].forEach((id) => { $(id).disabled = on || (id === 'gen' || id === 'check' ? !state.cfg.slack.channelId : false); });
function updatePreview() {
  state.frozen = null;
  $('preview').value = currentMessage();
  state.reminderOk = false;
  state.armed = false;
  $('submit').disabled = true;
  $('submit').textContent = 'Submit to thread';
}

const DUPLICATE_TEXT = {
  SKIP: 'You already replied in today\'s thread. Nothing will be posted.',
  NO_REMINDER: 'Today\'s reminder message was not found in the channel. Check the channel and keyword in Settings. Not posting.',
  UNVERIFIED: 'Could not prove you have not replied yet, so nothing will be posted.',
};
const REASON_TEXT = {
  thread_incomplete: 'The thread was not fully read.',
  unparsed_message: 'A message in Slack had an unexpected format.',
  empty_thread: 'The thread came back empty.',
  no_identity: 'Your Slack identity could not be resolved.',
  identity_mismatch: 'Slack returned conflicting identity details.',
  no_parent_message: 'The reminder message was missing from the thread.',
  reply_count_mismatch: 'Slack returned fewer replies than the thread reports.',
  ambiguous_reminder: 'More than one bot message matches the reminder keyword. Make the keyword more specific in Settings.',
  identity_uncorroborated: 'Your email could not be confirmed, so a missing reply cannot be proven.',
  bot_named_like_me: 'A bot reply carries your name, so it may be your own earlier post.',
};
const verdictText = (r) => `${DUPLICATE_TEXT[r.decision] ?? ''}${REASON_TEXT[r.reason] ? ` ${REASON_TEXT[r.reason]}` : ''}`.trim();

async function onGenerate() {
  if (state.busy || state.armed) return;
  state.busy = true;
  $('gen').disabled = true;
  try {
    say('Reading Jira…');
    const out = await generateReport({ jira: state.deps.jira, now: new Date() }, state.cfg);
    $('yesterday').value = out.report.lines.yesterday.join('\n');
    $('today').value = out.report.lines.today.join('\n');
    $('blocker').value = out.report.lines.blocker.join('\n');
    const body = $('jira').tBodies[0];
    body.replaceChildren();
    const shown = out.selection.yesterday.length + out.selection.today.length > 0;
    $('jira-empty').hidden = shown;
    $('jira').parentElement.hidden = !shown;
    if (!shown) $('jira-empty').textContent = `Jira returned no ${state.cfg.jira.issueTypes.join(' or ')} items for yesterday or today. Check the issue types in Settings, or type your own lines below.`;
    const rows = [...out.selection.yesterday.map((i) => [i, state.cfg.report.sections.yesterday]), ...out.selection.today.map((i) => [i, state.cfg.report.sections.today])];
    for (const [i, used] of rows) {
      const tr = body.insertRow();
      [i.key, i.type, i.status, i.summary, used].forEach((v) => {
        tr.insertCell().textContent = v;
      });
    }
    updatePreview();
    state.nothing = out.report.nothingToReport;
    say(out.report.nothingToReport ? `No ${state.cfg.jira.issueTypes.join(' or ')} activity found for yesterday or today. There is nothing to report.` : `Preview ready: ${out.selection.yesterday.length} done yesterday, ${out.selection.today.length} for today. Edit if needed, then check for a duplicate.`);
  } catch (e) {
    say(`Could not read Jira: ${describeError(e)} Nothing was changed.`);
  } finally {
    state.busy = false;
    $('gen').disabled = !state.cfg.slack.channelId;
  }
}

async function onCheck() {
  if (state.busy) return;
  if (state.nothing) return say('Nothing to report today. Edit the report text if you still want to post.');
  try {
    say('Checking today\'s thread…');
    const r = await checkDuplicate({ slack: state.deps.slack, now: new Date() }, state.cfg);
    state.reminderOk = r.decision === 'PROCEED';
    $('submit').disabled = !state.reminderOk;
    say(state.reminderOk ? 'No reply from you yet. You can submit.' : verdictText(r));
  } catch (e) {
    state.reminderOk = false;
    $('submit').disabled = true;
    say(`Duplicate check failed: ${describeError(e)} Not posting.`);
  }
}

async function onSubmit() {
  if (state.busy) return;
  if (!state.reminderOk) return say('Run the duplicate check first.');
  if (!state.armed) {
    state.frozen = composeMessage(currentLines(), state.cfg);
    $('preview').value = state.frozen;
    state.armed = true;
    lockEditing(true);
    $('submit').textContent = 'Confirm: post as me';
    return say('Click Confirm to post exactly this message to today\'s thread under your name. Edit or Save are locked until you finish.');
  }
  state.busy = true;
  $('submit').disabled = true;
  const message = state.frozen;
  try {
    say('Checking once more, then posting…');
    const r = await submitReport({ slack: state.deps.slack, now: new Date() }, state.cfg, message);
    say(r.posted ? 'Posted to the thread. Verify it in Slack.' : verdictText(r));
  } catch (e) {
    say(`Post failed: ${describeError(e)} Check Slack before trying again.`);
  } finally {
    state.busy = false;
    state.armed = false;
    state.reminderOk = false;
    state.frozen = null;
    $('submit').textContent = 'Submit to thread';
    $('submit').disabled = true;
    lockEditing(false);
  }
}

function fillChannelSelect() {
  const sel = $('channel-select');
  const q = $('channel-q').value.trim().toLowerCase();
  const current = state.cfg.slack.channelId;
  sel.replaceChildren();
  const head = document.createElement('option');
  head.value = '';
  head.textContent = state.channels.length ? 'Choose a channel…' : 'No channels found';
  sel.appendChild(head);
  for (const ch of state.channels.filter((c) => c.id === current || c.name.toLowerCase().includes(q))) {
    const o = document.createElement('option');
    o.value = ch.id;
    o.textContent = `#${ch.name}`;
    sel.appendChild(o);
  }
  sel.value = current ?? '';
}

async function loadChannels() {
  try {
    state.channels = await state.deps.slack.listMyChannels();
  } catch (e) {
    state.channels = [];
    say(`Could not list your Slack channels: ${describeError(e)}`);
  }
  fillChannelSelect();
  $('channel-selected').textContent = channelLabel(state.cfg.slack.channelId);
  paintContext();
}

function onChannelPick() {
  const id = $('channel-select').value;
  if (!id || state.armed) return;
  state.cfg.slack.channelId = id;
  $('channel-selected').textContent = channelLabel(id);
  $('channel-hint').textContent = '(not saved yet: you can use it now, click Save settings to keep it)';
  enableReport();
  paintContext();
}

let pending = Promise.resolve();
const serial = (fn) => {
  pending = pending.then(fn, fn);
  return pending;
};

async function onSave() {
  if (state.busy || state.armed) return say('Finish or cancel the pending submission first.');
  const next = structuredClone(state.cfg);
  next.slack.reminderKeyword = $('s-keyword').value.trim();
  next.jira.issueTypes = csv($('s-types').value);
  next.jira.excludedStatuses = csv($('s-excluded').value);
  next.jira.todoFallback.enabled = $('s-fallback').checked;
  next.report.greeting = $('s-greeting').value.trim();
  next.jira.cloudId = $('s-cloudid').value.trim() || null;
  next.jira.projects = csv($('s-projects').value);
  next.jira.todoFallback.streamRegex = $('s-stream').value.trim();
  next.report.sections = { yesterday: $('s-l-yesterday').value.trim(), today: $('s-l-today').value.trim(), blocker: $('s-l-blocker').value.trim() };
  next.report.blocker = $('s-blocker').value.trim() || 'None';
  next.schedule.timezone = $('s-timezone').value.trim();
  const { ok, errors } = validateConfig(next);
  if (!ok) return say(`Settings not saved:\n${errors.join('\n')}`);
  try {
    await serial(() => state.store.save(next));
    state.cfg = next;
    state.deps.jira = jiraAdapter({ call: state.deps.callRef, server: state.deps.jiraServer, cloudId: next.jira.cloudId });
    updatePreview();
    paintSettings();
    enableReport();
    say('Settings saved.');
  } catch (e) {
    say(`Could not save settings: ${describeError(e)}`);
  }
}

async function onReset() {
  if (state.busy || state.armed) return say('Finish or cancel the pending submission first.');
  try {
    await serial(() => state.store.reset());
    state.cfg = defaultConfig(Intl.DateTimeFormat().resolvedOptions().timeZone);
    updatePreview();
    paintSettings();
    enableReport();
    say('Your settings were deleted.');
  } catch (e) {
    say(`Could not reset settings: ${describeError(e)}`);
  }
}

async function boot() {
  $('reload').onclick = () => {
    if (state.busy) return say('Wait for the current step to finish, then refresh.');
    location.reload();
  };
  $('tab-report').onclick = () => showTab('report');
  $('tab-settings').onclick = () => showTab('settings');
  $('gen').onclick = onGenerate;
  $('check').onclick = onCheck;
  $('submit').onclick = onSubmit;
  $('channel-select').onchange = onChannelPick;
  $('channel-q').addEventListener('input', fillChannelSelect);
  $('save').onclick = onSave;
  $('reset').onclick = onReset;
  ['yesterday', 'today', 'blocker'].forEach((id) => $(id).addEventListener('input', () => {
    state.nothing = false;
    updatePreview();
  }));

  const claude = window.claude;
  const [mcp, db, user] = await Promise.all([claude?.use?.('mcp'), claude?.use?.('db'), claude?.use?.('user')]);
  if (!mcp || !db || !user) return say('This app needs connectors, storage and your identity, which are not available in this view. Open it from its Claude link while signed in.');

  const caller = connectorCaller(mcp);
  let servers;
  try {
    servers = discoverServers(await caller.list());
  } catch (e) {
    return say(`Could not list your connectors: ${describeError(e)}`);
  }
  const missing = [!servers.jira && 'Jira', !servers.slack && 'Slack'].filter(Boolean);
  if (missing.length) return say(`Connect ${missing.join(' and ')} in Claude settings under Connectors, then reload this page.`);

  state.store = configStore({ db, userId: await user.id() });
  const loaded = await state.store.load();
  if (loaded.tooNew) return say('Your saved settings come from a newer version of this app. Reload after the owner updates the shared version. Nothing was changed.');
  state.cfg = loaded.config ?? defaultConfig(Intl.DateTimeFormat().resolvedOptions().timeZone);
  state.loaded = Boolean(loaded.config);
  const notice = loaded.invalid ? `Your saved settings were invalid and are ignored until you save again (${loaded.invalid[0]}). ` : '';
  state.deps = {
    callRef: caller.call,
    jiraServer: servers.jira,
    jira: jiraAdapter({ call: caller.call, server: servers.jira, cloudId: state.cfg.jira.cloudId }),
    slack: slackAdapter({ call: caller.call, describe: caller.describe, server: servers.slack }),
  };
  paintSettings();
  enableReport();
  await loadChannels();
  if (!state.cfg.slack.channelId) {
    showTab('settings');
    return say(`${notice}Welcome. Choose your Slack channel and save, then generate your first report.`);
  }
  say(`${notice}Ready. Nothing is posted until you check for a duplicate, submit and confirm.`);
}

async function offerInstall() {
  try {
    const desktop = await window.claude?.use?.('desktop');
    if (!desktop?.install || desktop.fs) return;
    const state = await desktop.install.state();
    if (state !== 'available') return;
    $('install-row').hidden = false;
    $('install').onclick = () => desktop.install.request();
  } catch {
    $('install-row').hidden = true;
  }
}

offerInstall();
boot().catch((e) => say(`Startup failed: ${describeError(e)}`));
