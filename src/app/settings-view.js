import { CATEGORIES, configWarnings } from '../config.js';
import { fallbackJql, todayJql, yesterdayJql } from '../jql.js';
import { normalizeNames, normalizeStatuses } from '../jira-options.js';
import { multiSelect } from './multi-select.js';
import { t } from './i18n.js';

const CAT_KEYS = { 'To Do': 'catTodo', 'In Progress': 'catProgress', Done: 'catDone' };
const catLabel = (v) => t(CAT_KEYS[v]);
const lowerSet = (xs) => new Set(xs.map((x) => x.toLowerCase()));
export const keepNew = (old, next, other) => {
  const was = lowerSet(old);
  const blocked = lowerSet(other);
  return next.filter((v) => was.has(v.toLowerCase()) || !blocked.has(v.toLowerCase()));
};

export function chips(container, options, selected, onToggle) {
  container.replaceChildren(...options.map((o) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = o;
    b.setAttribute('aria-pressed', String(selected.includes(o)));
    b.onclick = () => onToggle(o);
    return b;
  }));
}

export function seg(container, value, onPick) {
  [...container.children].forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.v === value));
    b.onclick = () => onPick(b.dataset.v);
  });
}

export function initSettings({ $, state, saveConfig, onTheme, onLanguage, onTimezone, onReset, say, loadOptions }) {
  const timeZones = Intl.supportedValuesOf?.('timeZone') ?? ['UTC', 'Asia/Singapore'];
  $('tz-list').replaceChildren(...timeZones.map((z) => Object.assign(document.createElement('option'), { value: z })));
  $('a-max').replaceChildren(...Array.from({ length: 10 }, (_, i) => Object.assign(document.createElement('option'), { value: String(i + 1), textContent: String(i + 1) })));

  let flashTimer = null;
  const flash = () => {
    $('saved').classList.add('on');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => $('saved').classList.remove('on'), 1400);
  };

  const unknownWarn = (jiraField, selected) => {
    const bad = lowerSet(state.unknownValues[jiraField] ?? []);
    const hit = selected.filter((v) => bad.has(v.toLowerCase()));
    return hit.length ? { key: 'warnUnknown', vars: { v: hit.join(', ') } } : null;
  };
  const metaTypes = () => normalizeNames([...state.options.issueTypes, ...state.evidence.map((i) => i.type)]).map((value) => ({ value }));
  const metaStatuses = () => normalizeStatuses([...state.options.statuses, ...state.evidence.map((i) => ({ name: i.status, category: i.category }))]).map((x) => ({ value: x.name, group: x.category || 'other' }));
  const groupLabel = (g) => (g === 'other' ? t('msOther') : catLabel(g));
  const categories = () => CATEGORIES.map((value) => ({ value }));
  const field = (id, label, get, set, extra) => multiSelect($(id), {
    id, label: () => t(label), get: () => get(state.cfg), options: () => [], optionsState: () => state.options.status,
    change: (fn) => commit((x) => set(x, fn(get(x))), 'a-err'), ...extra,
  });
  const fields = [
    field('f-sprint', 'fSprint', (c) => c.jira.sprints, (x, v) => { x.jira.sprints = v; }, { options: () => [], custom: true, empty: () => t('emptySprint'), hint: 'hintSprint', warn: () => unknownWarn('sprint', state.cfg.jira.sprints) }),
    field('f-types', 'fTypes', (c) => c.jira.issueTypes, (x, v) => { x.jira.issueTypes = v; }, { options: metaTypes, custom: true, empty: () => t('emptyTypes'), hint: 'hintTypes', warn: () => unknownWarn('issuetype', state.cfg.jira.issueTypes), suggest: () => metaTypes().map((o) => o.value).filter((v) => /^(task|sub-?task)$/i.test(v)) }),
    field('f-ycat', 'fYesterday', (c) => c.jira.yesterdayCategories, (x, v) => { x.jira.yesterdayCategories = v; }, { options: categories, fixed: true, show: catLabel, empty: () => t('emptyAny'), hint: 'hintYesterday' }),
    field('f-tcat', 'fTodayCat', (c) => c.jira.activeCategories, (x, v) => { x.jira.activeCategories = v; }, { options: categories, fixed: true, show: catLabel, empty: () => t('emptyNone'), warn: () => (configWarnings(state.cfg).todayEmpty ? { key: 'warnTodayEmpty' } : null) }),
    field('f-tinc', 'fTodayInc', (c) => c.jira.includedStatuses, (x, v) => { x.jira.includedStatuses = keepNew(x.jira.includedStatuses, v, x.jira.excludedStatuses); }, {
      options: metaStatuses, groupLabel, custom: true, empty: () => t('emptyNone'),
      lock: (v) => (lowerSet(state.cfg.jira.excludedStatuses).has(v.toLowerCase()) ? 'lockExcluded' : null),
      warn: () => {
        const conflicts = configWarnings(state.cfg).conflicts;
        const gone = lowerSet(conflicts);
        if (!conflicts.length) return unknownWarn('status', state.cfg.jira.includedStatuses);
        return { key: 'warnConflict', vars: { v: conflicts.join(', ') }, fixLabel: 'fixConflict', fix: () => commit((x) => { x.jira.includedStatuses = x.jira.includedStatuses.filter((v) => !gone.has(v.toLowerCase())); }, 'a-err') };
      },
    }),
    field('f-texc', 'fTodayExc', (c) => c.jira.excludedStatuses, (x, v) => { x.jira.excludedStatuses = keepNew(x.jira.excludedStatuses, v, x.jira.includedStatuses); }, {
      options: metaStatuses, groupLabel, custom: true, empty: () => t('emptyNone'),
      warn: () => unknownWarn('status', state.cfg.jira.excludedStatuses),
      lock: (v) => (lowerSet(state.cfg.jira.includedStatuses).has(v.toLowerCase()) ? 'lockIncluded' : null),
    }),
    field('f-fb', 'fFallback', (c) => c.jira.todoFallback.statuses, (x, v) => { x.jira.todoFallback.statuses = v; }, { options: metaStatuses, groupLabel, custom: true, empty: () => t('emptyAnyTodo'), hint: 'hintFallback', warn: () => unknownWarn('status', state.cfg.jira.todoFallback.statuses) }),
  ];

  const paintOptionsBar = () => {
    const o = state.options;
    const text = { loading: t('optLoading'), unavailable: t('optUnavailable', { err: o.error ?? '' }), idle: '' }[o.status] ?? (o.source === 'site' ? t('optFromSite') : t('optFromIssues'));
    const bar = $('a-meta');
    const button = (label, full) => Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: label, onclick: () => loadOptions({ force: true, full }) });
    bar.replaceChildren(
      Object.assign(document.createElement('span'), { textContent: text }),
      ...(o.status === 'loading' ? [] : [button(t('refresh'), o.source === 'site'), ...(o.source === 'site' ? [] : [button(t('optLoadFull'), true)])]),
    );
  };
  const paintRule = () => {
    const c = state.cfg;
    const today = todayJql(c);
    const lines = [`${t('ruleYesterday')}: ${yesterdayJql(c, { previousWorkday: 'YYYY-MM-DD', today: 'YYYY-MM-DD' })}`, `${t('ruleToday')}: ${today ?? t('ruleNothing')}`];
    if (c.jira.todoFallback.enabled) lines.push(`${t('ruleFallback')}: ${fallbackJql(c)}`);
    $('a-rule').textContent = lines.join('\n\n');
  };

  const paint = () => {
    const c = state.cfg;
    const put = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
    $('p-lang').value = c.prefs.language;
    seg($('p-theme'), c.prefs.theme, (v) => commit((x) => { x.prefs.theme = v; }, 'p-err', onTheme));
    put('p-tz', c.schedule.timezone);
    put('p-greeting', c.report.greeting);
    put('p-l-yesterday', c.report.sections.yesterday);
    put('p-l-today', c.report.sections.today);
    put('p-l-blocker', c.report.sections.blocker);
    put('p-blocker', c.report.blocker);
    fields.forEach((f) => f.render());
    paintOptionsBar();
    paintRule();
    $('a-fb').setAttribute('aria-checked', String(c.jira.todoFallback.enabled));
    $('a-max').value = String(c.jira.todoFallback.maxItems);
    $('a-limit').value = String(c.jira.todayLimit);
    $('a-sort').value = c.jira.todaySort;
    $('a-dir').value = c.jira.todaySortDirection;
    put('a-keyword', c.slack.reminderKeyword);
    put('a-regex', c.jira.todoFallback.streamRegex);
  };

  async function commit(mutate, errId, after) {
    const r = await saveConfig(mutate);
    $(errId).textContent = r.ok ? '' : t('saveFailed', { err: r.error });
    if (r.ok) {
      flash();
      after?.();
    }
    paint();
    return r.ok;
  }

  $('p-lang').onchange = () => commit((x) => { x.prefs.language = $('p-lang').value; }, 'p-err', onLanguage);
  $('p-tz').onchange = () => {
    const v = $('p-tz').value.trim();
    try {
      new Intl.DateTimeFormat('en-CA', { timeZone: v });
    } catch {
      $('p-err').textContent = t('tzInvalid');
      return paint();
    }
    return commit((x) => { x.schedule.timezone = v; }, 'p-err', onTimezone);
  };
  $('p-greeting').onchange = () => commit((x) => { x.report.greeting = $('p-greeting').value.trim(); }, 'p-err');
  for (const [id, key] of [['p-l-yesterday', 'yesterday'], ['p-l-today', 'today'], ['p-l-blocker', 'blocker']]) {
    $(id).onchange = () => commit((x) => { x.report.sections[key] = $(id).value.trim(); }, 'p-err');
  }
  $('p-blocker').onchange = () => commit((x) => { x.report.blocker = $('p-blocker').value.trim() || 'None'; }, 'p-err');
  $('a-adv').addEventListener('toggle', () => { if ($('a-adv').open) loadOptions(); });
  $('a-fb').onclick = () => commit((x) => { x.jira.todoFallback.enabled = !x.jira.todoFallback.enabled; }, 'a-err');
  $('a-max').onchange = () => commit((x) => { x.jira.todoFallback.maxItems = Number($('a-max').value); }, 'a-err');
  $('a-limit').onchange = () => commit((x) => { x.jira.todayLimit = Number($('a-limit').value); }, 'a-err');
  $('a-sort').onchange = () => commit((x) => { x.jira.todaySort = $('a-sort').value; }, 'a-err');
  $('a-dir').onchange = () => commit((x) => { x.jira.todaySortDirection = $('a-dir').value; }, 'a-err');
  $('a-keyword').onchange = () => commit((x) => { x.slack.reminderKeyword = $('a-keyword').value.trim(); }, 'a-err');
  $('a-regex').onchange = () => commit((x) => { x.jira.todoFallback.streamRegex = $('a-regex').value; }, 'a-err');

  $('reset').onclick = () => { $('reset-c').hidden = false; };
  $('reset-no').onclick = () => { $('reset-c').hidden = true; };
  $('reset-yes').onclick = async () => {
    $('reset-c').hidden = true;
    const msg = await onReset();
    if (msg) say(msg);
  };
  return { paint };
}
