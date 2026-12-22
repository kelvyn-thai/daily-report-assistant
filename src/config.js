export function defaultConfig(timezone = 'UTC') {
  return {
    version: 2,
    slack: { channelId: null, reminderKeyword: 'DAILY REPORT' },
    jira: {
      cloudId: null,
      issueTypes: [],
      projects: [],
      sprints: [],
      includedStatuses: [],
      excludedStatuses: [],
      yesterdayCategories: ['Done'],
      activeCategories: ['To Do', 'In Progress'],
      todayLimit: 2,
      todaySort: 'priority',
      todaySortDirection: 'desc',
      todoFallback: { enabled: true, statuses: [], maxItems: 2, streamRegex: '' },
    },
    schedule: {
      enabled: false,
      time: '09:02',
      timezone,
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      setupConfirmedAt: null,
    },
    prefs: { theme: 'dark', language: 'en' },
    report: {
      greeting: 'Daily update',
      sections: { yesterday: 'Yesterday', today: 'Today', blocker: 'Blocker' },
      bullet: '•',
      empty: 'None',
      titleFormat: '[{key}] {summary}',
      blocker: 'None',
    },
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string';
const noControl = (s) => !/[\u0000-\u001f\u007f\u0085\u2028\u2029]/.test(s);
export const CATEGORIES = ['To Do', 'In Progress', 'Done'];
export const TODAY_LIMITS = [1, 2];
export const TODAY_SORTS = ['priority', 'created'];
export const SORT_DIRECTIONS = ['desc', 'asc'];
export const MAX_VALUE_LENGTH = 100;
export const MAX_VALUES = 50;
export const isValidValue = (s) => isStr(s) && s.length > 0 && s.length <= MAX_VALUE_LENGTH && s === s.trim() && noControl(s);
const valueList = (v) => Array.isArray(v) && v.length <= MAX_VALUES && v.every(isValidValue);
const categoryList = (v) => Array.isArray(v) && v.every((c) => CATEGORIES.includes(c));
const strList = (v) => Array.isArray(v) && v.every((s) => isStr(s) && s.length > 0 && noControl(s));

export function withDefaults(partial, base = defaultConfig()) {
  if (!isObj(partial)) return base;
  const out = { ...base };
  for (const k of Object.keys(partial)) {
    out[k] = isObj(base[k]) && isObj(partial[k]) ? withDefaults(partial[k], base[k]) : partial[k];
  }
  return out;
}

const unknownKeys = (value, shape, path = '') =>
  Object.keys(value).flatMap((k) => {
    if (!(k in shape)) return [`${path}${k} is not a known setting`];
    return isObj(value[k]) && isObj(shape[k]) ? unknownKeys(value[k], shape[k], `${path}${k}.`) : [];
  });

export function validateConfig(c) {
  const e = [];
  if (!isObj(c)) return { ok: false, errors: ['config must be an object'] };
  e.push(...unknownKeys(c, defaultConfig()));
  if (c.version !== 2) e.push('version must be 2');

  const s = c.slack;
  if (!isObj(s)) e.push('slack missing');
  else {
    if (s.channelId !== null && !(isStr(s.channelId) && /^[CG][A-Z0-9]{6,}$/.test(s.channelId))) e.push('slack.channelId must be null or a Slack channel id');
    if (!isStr(s.reminderKeyword) || !s.reminderKeyword.trim() || !noControl(s.reminderKeyword)) e.push('slack.reminderKeyword required');
  }

  const j = c.jira;
  if (!isObj(j)) e.push('jira missing');
  else {
    if (j.cloudId !== null && !(isStr(j.cloudId) && j.cloudId)) e.push('jira.cloudId must be null or a site id');
    if (!valueList(j.issueTypes)) e.push('jira.issueTypes must be a list of issue type names');
    if (!strList(j.projects)) e.push('jira.projects must be a list of keys');
    else if (!j.projects.every((p) => /^[A-Z][A-Z0-9_]*$/.test(p))) e.push('jira.projects entries must look like project keys');
    if (!valueList(j.sprints)) e.push('jira.sprints must be a list of sprint names');
    if (!valueList(j.includedStatuses)) e.push('jira.includedStatuses must be a list of status names');
    if (!valueList(j.excludedStatuses)) e.push('jira.excludedStatuses must be a list of status names');
    if (!categoryList(j.yesterdayCategories)) e.push('jira.yesterdayCategories must be To Do, In Progress or Done');
    if (!categoryList(j.activeCategories)) e.push('jira.activeCategories must be To Do, In Progress or Done');
    if (!TODAY_LIMITS.includes(j.todayLimit)) e.push('jira.todayLimit must be 1 or 2');
    if (!TODAY_SORTS.includes(j.todaySort)) e.push('jira.todaySort must be priority or created');
    if (!SORT_DIRECTIONS.includes(j.todaySortDirection)) e.push('jira.todaySortDirection must be asc or desc');
    const f = j.todoFallback;
    if (!isObj(f)) e.push('jira.todoFallback missing');
    else {
      if (typeof f.enabled !== 'boolean') e.push('jira.todoFallback.enabled must be boolean');
      if (!valueList(f.statuses)) e.push('jira.todoFallback.statuses must be a list of status names');
      if (!Number.isInteger(f.maxItems) || f.maxItems < 1 || f.maxItems > 10) e.push('jira.todoFallback.maxItems must be 1..10');
      if (!isStr(f.streamRegex)) e.push('jira.todoFallback.streamRegex is not a valid regex');
      else try { if (f.streamRegex && new RegExp(f.streamRegex).test('')) e.push('jira.todoFallback.streamRegex must not match an empty text'); } catch { e.push('jira.todoFallback.streamRegex is not a valid regex'); }
    }
  }

  const sc = c.schedule;
  if (!isObj(sc)) e.push('schedule missing');
  else {
    if (typeof sc.enabled !== 'boolean') e.push('schedule.enabled must be boolean');
    if (!isStr(sc.time) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(sc.time)) e.push('schedule.time must be HH:MM');
    if (!isStr(sc.timezone) || !sc.timezone) e.push('schedule.timezone must be an IANA zone');
    else try { new Intl.DateTimeFormat('en-CA', { timeZone: sc.timezone }); } catch { e.push('schedule.timezone must be an IANA zone'); }
    if (!Array.isArray(sc.workingDays) || sc.workingDays.length === 0 || !sc.workingDays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) e.push('schedule.workingDays must be non-empty 0..6 (0 = Sunday)');
    if (!Array.isArray(sc.holidays) || !sc.holidays.every((d) => isStr(d) && /^\d{4}-\d{2}-\d{2}$/.test(d))) e.push('schedule.holidays must be YYYY-MM-DD strings');
    if (sc.setupConfirmedAt !== null && !(isStr(sc.setupConfirmedAt) && !Number.isNaN(Date.parse(sc.setupConfirmedAt)))) e.push('schedule.setupConfirmedAt must be null or a date-time');
  }

  const p = c.prefs;
  if (!isObj(p)) e.push('prefs missing');
  else {
    if (!['system', 'light', 'dark'].includes(p.theme)) e.push('prefs.theme must be system, light or dark');
    if (!['en', 'vi'].includes(p.language)) e.push('prefs.language must be en or vi');
  }

  const r = c.report;
  if (!isObj(r)) e.push('report missing');
  else {
    for (const k of ['greeting', 'bullet', 'empty', 'titleFormat', 'blocker']) if (!isStr(r[k])) e.push(`report.${k} must be a string`);
    if (isStr(r.titleFormat) && !r.titleFormat.includes('{key}')) e.push('report.titleFormat must contain {key}');
    if (!isObj(r.sections) || !['yesterday', 'today', 'blocker'].every((k) => isStr(r.sections[k]) && r.sections[k])) e.push('report.sections needs yesterday, today, blocker labels');
  }
  return { ok: e.length === 0, errors: e };
}

export function pickKnown(value, shape = defaultConfig()) {
  if (!isObj(value) || !isObj(shape)) return value;
  const out = {};
  for (const k of Object.keys(shape)) if (k in value) out[k] = isObj(shape[k]) ? pickKnown(value[k], shape[k]) : value[k];
  return out;
}

export function migrate(raw) {
  if (!isObj(raw) || raw.version !== 1) return raw;
  const out = { ...raw, version: 2 };
  if (isObj(raw.jira)) {
    const j = { ...raw.jira };
    for (const [from, to] of [['yesterdayCategory', 'yesterdayCategories'], ['activeCategory', 'activeCategories']]) {
      if (from in j) {
        if (isStr(j[from]) && j[from]) j[to] = [j[from]];
        delete j[from];
      }
    }
    if (isObj(j.todoFallback)) {
      const f = { ...j.todoFallback };
      if ('status' in f) {
        if (isStr(f.status) && f.status) f.statuses = [f.status];
        delete f.status;
      }
      j.todoFallback = f;
    }
    if (!('includedStatuses' in j)) j.includedStatuses = [];
    out.jira = j;
  }
  return out;
}

export function configWarnings(c) {
  const j = c.jira;
  const excluded = new Set(j.excludedStatuses.map((x) => x.toLowerCase()));
  return {
    conflicts: j.includedStatuses.filter((x) => excluded.has(x.toLowerCase())),
    todayEmpty: j.activeCategories.length === 0 && j.includedStatuses.length === 0,
  };
}
