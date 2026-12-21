import { defaultConfig, validateConfig } from '../config.js';
import { dateInTimezone } from '../dates.js';
import { isStaleFor } from '../report.js';
import { checkDuplicate, generateReport, submitReport } from '../workflow.js';
import { buildSetupPrompt, scheduleState } from '../schedule.js';
import { connectorCaller, discoverServers } from '../adapters/mcp.js';
import { jiraAdapter } from '../adapters/jira.js';
import { slackAdapter } from '../adapters/slack.js';
import { configStore, optionsStore } from '../adapters/storage.js';
import { cacheKeyOf, isFresh } from '../jira-options.js';
import { applyStatic, getLang, setLang, t } from './i18n.js';
import { applyTheme } from './theme.js';
import { chips, initSettings, seg } from './settings-view.js';

const $ = (id) => document.getElementById(id);
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const state = {
  cfg: defaultConfig(browserZone()), channels: [], store: null, deps: null,
  reportDate: null, generatedText: '', generatedFor: null, nothing: false, evidence: [], options: { issueTypes: [], statuses: [], source: null, status: 'idle', error: null }, optionsStore: null, optionsSeq: 0, unknownValues: {},
  pendingSave: 0, caller: null, servers: null, conn: { jira: 'unknown', slack: 'unknown' }, jiraUrl: null, verdict: null, checking: false, checkSeq: 0, busy: false, armed: false, frozen: null, promptShown: false, refreshWarned: false,
};

const todayYmd = () => dateInTimezone(new Date(), state.cfg.schedule.timezone);
const fmtDate = (ymd) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString(getLang() === 'vi' ? 'vi-VN' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const channelName = (id) => (id ? `#${state.channels.find((c) => c.id === id)?.name ?? id}`.replace('##', '#') : '');
const editorText = () => $('report').value;
const isDirty = () => editorText() !== state.generatedText && (state.generatedText !== '' || editorText().trim() !== '');

const say = (m, cls = '') => {
  const el = $('status');
  el.textContent = m;
  el.className = cls;
};
const sayBusy = (m) => {
  const el = $('status');
  const sp = document.createElement('span');
  sp.className = 'spin';
  el.replaceChildren(sp, m);
  el.className = '';
};

const describeError = (e) => (e?.code && STRINGS_HAS(`e_${e.code}`) ? `${e.server ?? t('e_connector')} ${t(`e_${e.code}`)}` : String(e?.message ?? e).slice(0, 300));
const STRINGS_HAS = (k) => t(k) !== k;

const verdictText = (v) => {
  const vars = { channel: channelName(state.cfg.slack.channelId), date: fmtDate(state.reportDate), keyword: state.cfg.slack.reminderKeyword };
  const reason = STRINGS_HAS(`r_${v.reason}`) ? ` ${t(`r_${v.reason}`)}` : '';
  if (v.decision === 'SKIP') return t('skip', vars);
  if (v.decision === 'NO_REMINDER') return t('noReminder', vars);
  return `${t('unverified', vars)}${reason}`.trim();
};

let pending = Promise.resolve();
const serial = (fn) => {
  pending = pending.then(fn, fn);
  return pending;
};

const checkKey = (c) => JSON.stringify([c.slack.channelId, c.slack.reminderKeyword, c.schedule.timezone]);
const promptKey = (c) => JSON.stringify([c.slack, c.jira, { ...c.schedule, setupConfirmedAt: null }, c.report]);

async function saveConfig(mutate, { keepConfirm = false } = {}) {
  if (state.busy || state.armed) return { ok: false, error: t('pendingBlock') };
  if (!state.store) return { ok: false, error: t('needRuntime') };
  const probe = structuredClone(state.cfg);
  mutate(probe);
  const affectsCheck = checkKey(probe) !== checkKey(state.cfg);
  state.pendingSave++;
  if (affectsCheck) {
    state.checkSeq++;
    state.verdict = null;
    state.checking = false;
  }
  paintControls();
  let result;
  try {
    result = await serial(async () => {
      const next = structuredClone(state.cfg);
      mutate(next);
      if (!keepConfirm && promptKey(next) !== promptKey(state.cfg)) {
        next.schedule.setupConfirmedAt = null;
        state.promptShown = false;
      }
      const { ok, errors } = validateConfig(next);
      if (!ok) return { ok: false, error: errors.join('; ') };
      await state.store.save(next);
      state.cfg = next;
      return { ok: true };
    });
  } catch (e) {
    result = { ok: false, error: describeError(e) };
  }
  state.pendingSave--;
  if (affectsCheck && state.pendingSave === 0) runCheck();
  else paintControls();
  return result;
}

function button(label, cls, onclick, id) {
  const b = document.createElement('button');
  b.className = `btn ${cls}`.trim();
  b.textContent = label;
  b.onclick = onclick;
  if (id) b.id = id;
  return b;
}

function paintTarget() {
  const el = $('target');
  const c = state.cfg;
  const v = state.verdict;
  const past = state.reportDate < todayYmd();
  const vars = { channel: channelName(c.slack.channelId), date: fmtDate(state.reportDate), time: v?.reminderAt?.slice(11, 16) ?? '' };
  let cls = '';
  let text = '';
  if (!c.slack.channelId) text = t('noChannel');
  else if (state.checking) text = t('checking');
  else if (v?.error) { cls = 'bad'; text = t('checkFailed', { err: v.error }); }
  else if (v?.decision === 'PROCEED') { cls = past ? 'past' : 'ok'; text = t(past ? 'threadOkPast' : 'threadOk', vars); }
  else if (v) { cls = 'bad'; text = verdictText(v); }
  el.className = `target ${cls}`;
  const dot = document.createElement('span');
  dot.className = 'dot';
  const msg = document.createElement('span');
  msg.textContent = text;
  const nodes = [dot, msg];
  if (state.checking) { dot.className = 'spin'; dot.style.background = 'none'; dot.style.width = dot.style.height = '12px'; }
  if (c.slack.channelId && !state.checking) {
    const again = button(t('checkAgain'), 'quiet sp', runCheck);
    again.disabled = state.busy || state.armed;
    nodes.push(again);
  }
  el.replaceChildren(...nodes);
}

const canSubmit = () => state.pendingSave === 0 && Boolean(state.cfg.slack.channelId) && state.verdict?.decision === 'PROCEED' && editorText().trim() !== '' && !(state.nothing && editorText() === state.generatedText) && !isStaleFor(state.generatedFor, state.reportDate) && !state.busy;

function renderAct() {
  const act = $('act');
  if (!state.armed) {
    const b = button(t('submit'), 'primary', arm, 'submit');
    b.disabled = !canSubmit();
    act.replaceChildren(b);
    return;
  }
  const f = state.frozen;
  const row = document.createElement('div');
  row.className = 'confirm';
  const q = document.createElement('span');
  q.textContent = t('confirmAsk', { date: fmtDate(f.reportDate), channel: channelName(f.channelId) }) + (f.reportDate < todayYmd() ? t('pastTag') : '');
  row.append(q, button(t('cancel'), '', cancelArm, 'cancel-post'), button(t('confirmPost'), 'primary', confirmPost, 'confirm-post'));
  act.replaceChildren(row);
}

function paintConn() {
  $('conn').replaceChildren(...['jira', 'slack'].map((k) => {
    const bad = state.conn[k] === 'bad';
    const el = document.createElement('span');
    el.className = state.conn[k] === 'unknown' ? '' : state.conn[k];
    el.append(document.createElement('i'), `${k === 'jira' ? 'Jira' : 'Slack'}${bad ? ` ${t('connBad')}` : ''}`);
    return el;
  }));
}

const sprintScope = () => state.cfg.jira.sprints.join(', ') || t('sprintCurrent');

function paintEditor() {
  const empty = state.nothing && state.generatedFor && editorText() === state.generatedText;
  $('empty').hidden = !empty;
  if (empty) $('empty').textContent = t('emptyBanner', { date: fmtDate(state.generatedFor), types: state.cfg.jira.issueTypes.join(', ') || t('typesAny'), scope: sprintScope() });
  const edited = state.generatedText !== '' && editorText() !== state.generatedText;
  $('edited').hidden = !edited;
  $('discard').hidden = !edited || state.armed;
  $('copy').disabled = editorText() === '';
}

function paintEvidence() {
  const body = $('jira').tBodies[0];
  body.replaceChildren();
  for (const r of state.evidence) {
    const tr = body.insertRow();
    const keyCell = tr.insertCell();
    if (state.jiraUrl) {
      const a = document.createElement('a');
      a.href = `${state.jiraUrl}/browse/${encodeURIComponent(r.key)}`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = r.key;
      a.title = t('openTicket', { key: r.key });
      keyCell.append(a);
    } else keyCell.textContent = r.key;
    [r.status, r.summary, t(r.used === 'yesterday' ? 'usedYesterday' : 'usedToday')].forEach((v) => { tr.insertCell().textContent = v; });
  }
  $('ev-sum').textContent = state.generatedFor ? t('evidenceN', { n: state.evidence.length }) : t('evidence');
}

function paintControls() {
  const frozen = state.busy || state.armed || state.pendingSave > 0;
  $('gen').disabled = frozen || !state.cfg.slack.channelId || !state.deps;
  $('channel').disabled = frozen;
  $('date').disabled = frozen;
  $('report').readOnly = frozen;
  $('date').max = todayYmd();
  $('date').value = state.reportDate;
  paintConn();
  paintTarget();
  paintEditor();
  renderAct();
}

function fillChannelSelect() {
  const sel = $('channel');
  const current = state.cfg.slack.channelId;
  const opts = [Object.assign(document.createElement('option'), { value: '', textContent: state.channels.length ? t('channelPick') : t('channelNone') })];
  const list = state.channels.some((c) => c.id === current) || !current ? state.channels : [...state.channels, { id: current, name: current }];
  for (const ch of list) opts.push(Object.assign(document.createElement('option'), { value: ch.id, textContent: `#${ch.name}` }));
  sel.replaceChildren(...opts);
  sel.value = current ?? '';
}

async function runCheck() {
  const seq = ++state.checkSeq;
  state.verdict = null;
  if (!state.deps || !state.cfg.slack.channelId) {
    state.checking = false;
    return paintControls();
  }
  state.checking = true;
  paintControls();
  try {
    const r = await checkDuplicate({ slack: state.deps.slack, now: new Date(), reportDate: state.reportDate }, state.cfg);
    if (seq !== state.checkSeq) return;
    state.verdict = r;
    state.conn.slack = 'ok';
  } catch (e) {
    if (seq !== state.checkSeq) return;
    state.verdict = { error: describeError(e) };
    state.conn.slack = 'bad';
  }
  state.checking = false;
  paintControls();
}

async function doGenerate() {
  const forDate = state.reportDate;
  state.busy = true;
  paintControls();
  sayBusy(t('readingJira'));
  try {
    const out = await generateReport({ jira: state.deps.jira, now: new Date(), reportDate: forDate }, state.cfg);
    $('report').value = out.report.text;
    state.generatedText = out.report.text;
    state.generatedFor = forDate;
    state.nothing = out.report.nothingToReport;
    state.evidence = [...out.selection.yesterday.map((i) => ({ ...i, used: 'yesterday' })), ...out.selection.today.map((i) => ({ ...i, used: 'today' }))];
    state.unknownValues = {};
    state.conn.jira = 'ok';
    try {
      state.jiraUrl = await state.deps.jira.siteUrl();
    } catch {
      state.jiraUrl = null;
    }
    settings.paint();
    paintEvidence();
    const past = forDate < todayYmd();
    if (state.nothing) say('');
    else say((past ? t('generatedPast', { date: fmtDate(forDate) }) : t('generated', { done: out.selection.yesterday.length, todo: out.selection.today.length })) + ' ' + t('sprintScoped', { scope: sprintScope() }));
  } catch (e) {
    state.unknownValues = Object.fromEntries(['issuetype', 'status', 'sprint'].map((f) => [f, (e?.values ?? []).filter((v) => v.field === f).map((v) => v.value)]));
    settings.paint();
    state.conn.jira = 'bad';
    say(t('jiraFail', { err: describeError(e) }), 'err');
  } finally {
    state.busy = false;
    paintControls();
  }
}

function onGenerate() {
  if (state.busy || state.armed) return;
  if (isDirty()) {
    $('ask-text').textContent = t('askReplace');
    $('ask').hidden = false;
    return;
  }
  doGenerate();
}

function arm() {
  if (!canSubmit()) return;
  const text = editorText();
  state.frozen = { text, channelId: state.cfg.slack.channelId, reportDate: state.reportDate };
  state.armed = true;
  paintControls();
  say('');
}

function cancelArm() {
  state.armed = false;
  state.frozen = null;
  paintControls();
}

async function confirmPost() {
  if (state.busy) return;
  const f = state.frozen;
  if (isStaleFor(state.generatedFor, f.reportDate)) {
    cancelArm();
    return say(t('dateChanged'));
  }
  state.busy = true;
  $('confirm-post').disabled = true;
  sayBusy(t('posting'));
  try {
    const cfg = { ...state.cfg, slack: { ...state.cfg.slack, channelId: f.channelId } };
    const r = await submitReport({ slack: state.deps.slack, now: new Date(), reportDate: f.reportDate }, cfg, f.text);
    if (r.posted) say(t('posted', { date: fmtDate(f.reportDate) }), 'okk');
    else say(t('postBlocked', { why: verdictText(r) }), 'err');
  } catch (e) {
    say(t('postFailed', { err: describeError(e) }), 'err');
  } finally {
    state.busy = false;
    state.armed = false;
    state.frozen = null;
    runCheck();
  }
}

async function onCopy() {
  try {
    await navigator.clipboard.writeText(editorText());
    say(t('copied'), 'okk');
  } catch {
    $('report').select();
    say(t('copyBlocked'), 'err');
  }
}

function onDateChange() {
  const v = $('date').value;
  if (!v || v > todayYmd()) {
    $('date').value = state.reportDate;
    return;
  }
  state.reportDate = v;
  if (state.generatedFor && state.generatedFor !== v) say(t('dateChanged'));
  runCheck();
}

async function onChannelPick() {
  const id = $('channel').value;
  if (!id) return;
  const r = await saveConfig((c) => { c.slack.channelId = id; });
  if (!r.ok) say(t('saveFailed', { err: r.error }), 'err');
  fillChannelSelect();
}

function paintSched() {
  const c = state.cfg;
  const s = c.schedule;
  const st = scheduleState(c);
  $('s-on').setAttribute('aria-checked', String(s.enabled));
  $('s-body').hidden = !s.enabled;
  $('sched-sum').textContent = t({ off: 'schedOff', not_set_up: 'schedNotSet', confirmed: 'schedConfirmed' }[st]);
  $('s-time').value = s.time;
  $('s-tz').textContent = s.timezone;
  const names = t('days').split(',');
  chips($('days'), names, s.workingDays.map((d) => names[d]), (n) => sched((x) => {
    const d = names.indexOf(n);
    x.workingDays = x.workingDays.includes(d) ? x.workingDays.filter((y) => y !== d) : [...x.workingDays, d].sort();
  }));
  const box = $('s-status');
  box.className = `target ${st === 'confirmed' ? 'ok' : ''}`;
  const dot = document.createElement('span');
  dot.className = 'dot';
  const msg = document.createElement('span');
  msg.textContent = st === 'confirmed' ? t('schedStatusConfirmed') : t('schedStatusNot', { copied: state.promptShown ? t('schedPromptCopied') : '' });
  box.replaceChildren(dot, msg);
  $('s-confirm').disabled = !state.promptShown && st !== 'confirmed';
}

async function sched(mutate, { keepConfirm = false } = {}) {
  const wasOn = state.cfg.schedule.enabled;
  const r = await saveConfig((c) => mutate(c.schedule), { keepConfirm });
  $('s-err').textContent = r.ok ? '' : t('saveFailed', { err: r.error });
  if (r.ok && wasOn && !state.cfg.schedule.enabled) say(t('schedDeleteHint'));
  paintSched();
}

async function copyPrompt() {
  const text = buildSetupPrompt(state.cfg, window.APP_VERSION);
  try {
    await navigator.clipboard.writeText(text);
    say(t('schedPromptOk'), 'okk');
  } catch {
    let box = $('s-prompt');
    if (!box) {
      box = Object.assign(document.createElement('textarea'), { id: 's-prompt', readOnly: true, rows: 8 });
      box.style.cssText = 'width:100%;margin-top:8px;font:12px ui-monospace,monospace';
      $('s-err').before(box);
    }
    box.value = text;
    box.select();
    say(t('copyBlocked'), 'err');
  }
  state.promptShown = true;
  paintSched();
}

function showTab(name) {
  $('report-page').hidden = name !== 'report';
  $('settings-page').hidden = name !== 'settings';
  $('tab-report').setAttribute('aria-selected', String(name === 'report'));
  $('tab-settings').setAttribute('aria-selected', String(name === 'settings'));
}

function repaintAll() {
  applyStatic();
  fillChannelSelect();
  paintControls();
  paintEvidence();
  paintSched();
  settings.paint();
}

const settings = initSettings({
  $, state, saveConfig, say, loadOptions,
  onTheme: () => applyTheme(state.cfg.prefs.theme),
  onLanguage: () => { setLang(state.cfg.prefs.language); repaintAll(); },
  onTimezone: () => {
    if (state.reportDate > todayYmd()) {
      state.reportDate = todayYmd();
      runCheck();
    }
    repaintAll();
  },
  onReset: async () => {
    if (state.busy || state.armed) return t('pendingBlock');
    try {
      await serial(() => state.store.reset());
    } catch (e) {
      return t('saveFailed', { err: describeError(e) });
    }
    state.cfg = defaultConfig(browserZone());
    state.promptShown = false;
    state.deps = buildDeps();
    setLang(state.cfg.prefs.language);
    applyTheme(state.cfg.prefs.theme);
    state.reportDate = todayYmd();
    repaintAll();
    runCheck();
    return t('resetDone');
  },
});

async function loadOptions({ force = false, full = false } = {}) {
  if (!state.deps || state.options.status === 'loading') return;
  const seq = ++state.optionsSeq;
  let key;
  const apply = (entry) => { state.options = { issueTypes: entry.issueTypes, statuses: entry.statuses, source: entry.source, status: 'ready', error: null }; };
  state.options = { ...state.options, status: 'loading' };
  settings.paint();
  try {
    key = cacheKeyOf(state.cfg, await state.deps.jira.siteId());
    const cached = force ? null : await state.optionsStore?.load().catch(() => null);
    if (cached?.key === key && isFresh(cached, Date.now())) apply(cached);
    else {
      const got = full ? await state.deps.jira.optionsFromSite(state.cfg.jira.projects) : await state.deps.jira.optionsFromRecentIssues();
      const entry = { key, source: full ? 'site' : 'issues', fetchedAt: Date.now(), ...got };
      await state.optionsStore?.save(entry).catch(() => {});
      if (seq === state.optionsSeq) apply(entry);
    }
  } catch (e) {
    if (seq === state.optionsSeq) state.options = { ...state.options, status: 'unavailable', error: describeError(e) };
  }
  settings.paint();
}

const buildDeps = () => ({
  jira: jiraAdapter({ call: state.caller.call, server: state.servers.jira, cloudId: state.cfg.jira.cloudId }),
  slack: slackAdapter({ call: state.caller.call, describe: state.caller.describe, server: state.servers.slack }),
});

async function boot() {
  applyStatic();
  applyTheme(state.cfg.prefs.theme);
  state.reportDate = todayYmd();
  $('reload').onclick = () => {
    if (state.busy || state.armed) return say(t('busyRefresh'));
    if (isDirty() && !state.refreshWarned) {
      state.refreshWarned = true;
      return say(t('refreshDirty'));
    }
    location.reload();
  };
  $('tab-report').onclick = () => showTab('report');
  $('tab-settings').onclick = () => showTab('settings');
  $('gen').onclick = onGenerate;
  $('copy').onclick = onCopy;
  $('discard').onclick = () => { $('report').value = state.generatedText; paintControls(); say(t('discarded')); };
  $('ask-keep').onclick = () => { $('ask').hidden = true; };
  $('ask-replace').onclick = () => { $('ask').hidden = true; doGenerate(); };
  $('channel').onchange = onChannelPick;
  $('date').onchange = onDateChange;
  addEventListener('beforeunload', (e) => { if (isDirty()) e.preventDefault(); });
  $('report').addEventListener('input', () => { state.refreshWarned = false; $('ask').hidden = true; paintEditor(); renderAct(); });
  $('s-on').onclick = () => sched((x) => { x.enabled = !x.enabled; });
  $('s-time').onchange = () => $('s-time').value && sched((x) => { x.time = $('s-time').value; });
  $('s-copy').onclick = copyPrompt;
  $('s-confirm').onclick = () => sched((x) => { x.setupConfirmedAt = new Date().toISOString(); }, { keepConfirm: true });
  repaintAll();
  say(t('loading'));

  const claude = window.claude;
  const [mcp, db, user] = await Promise.all([claude?.use?.('mcp'), claude?.use?.('db'), claude?.use?.('user')]);
  if (!mcp || !db || !user) return say(t('needRuntime'));

  const caller = connectorCaller(mcp);
  let servers;
  try {
    servers = discoverServers(await caller.list());
  } catch (e) {
    return say(t('connectorsList', { err: describeError(e) }));
  }
  const missing = [!servers.jira && 'Jira', !servers.slack && 'Slack'].filter(Boolean);
  if (!servers.jira) state.conn.jira = 'bad';
  if (!servers.slack) state.conn.slack = 'bad';
  if (missing.length) {
    paintConn();
    return say(t('connect', { what: missing.join(' / ') }));
  }

  const userId = await user.id();
  state.store = configStore({ db, userId });
  state.optionsStore = optionsStore({ db, userId });
  const loaded = await state.store.load();
  if (loaded.tooNew) return say(t('tooNew'));
  if (loaded.config) state.cfg = loaded.config;
  const retiredNote = loaded.autoSubmitRetired ? t('autoSubmitRetired') : null;
  const invalidNote = loaded.invalid ? t('invalidSaved', { err: loaded.invalid.slice(0, 3).join('; ') }) : null;
  setLang(state.cfg.prefs.language);
  applyTheme(state.cfg.prefs.theme);
  state.reportDate = todayYmd();
  state.caller = caller;
  state.servers = servers;
  state.deps = buildDeps();
  repaintAll();
  try {
    state.channels = await state.deps.slack.listMyChannels();
    state.conn.slack = 'ok';
  } catch (e) {
    state.channels = [];
    state.conn.slack = 'bad';
    say(t('channelsFail', { err: describeError(e) }), 'err');
  }
  repaintAll();
  if (invalidNote) return say(invalidNote, 'err');
  if (retiredNote) return say(retiredNote, 'err');
  if (!state.cfg.slack.channelId) return say(t('welcome'));
  say(t('ready'));
  runCheck();
}

async function offerInstall() {
  try {
    const desktop = await window.claude?.use?.('desktop');
    if (!desktop?.install || desktop.fs) return;
    if ((await desktop.install.state()) !== 'available') return;
    $('install-row').hidden = false;
    $('install').onclick = () => desktop.install.request();
  } catch {
    $('install-row').hidden = true;
  }
}

offerInstall();
boot().catch((e) => say(t('startupFail', { err: describeError(e) })));
