export function defaultConfig(timezone = 'UTC') {
  return {
    version: 1,
    slack: { channelId: null, reminderKeyword: 'DAILY REPORT' },
    jira: {
      cloudId: null,
      issueTypes: ['Task', 'Sub-task'],
      projects: [],
      excludedStatuses: [],
      yesterdayCategory: 'Done',
      activeCategory: 'In Progress',
      todoFallback: { enabled: true, status: 'TODO', maxItems: 2, streamRegex: '' },
    },
    schedule: {
      enabled: false,
      time: '09:02',
      timezone,
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      submit: 'manual',
    },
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
const noControl = (s) => !/[\u0000-\u001f\u007f]/.test(s);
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
  if (c.version !== 1) e.push('version must be 1');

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
    if (!strList(j.issueTypes) || j.issueTypes.length === 0) e.push('jira.issueTypes needs at least one type');
    if (!strList(j.projects)) e.push('jira.projects must be a list of keys');
    else if (!j.projects.every((p) => /^[A-Z][A-Z0-9_]*$/.test(p))) e.push('jira.projects entries must look like project keys');
    if (!strList(j.excludedStatuses)) e.push('jira.excludedStatuses must be a list of names');
    if (!isStr(j.yesterdayCategory) || !j.yesterdayCategory) e.push('jira.yesterdayCategory required');
    if (!isStr(j.activeCategory) || !j.activeCategory || !noControl(j.activeCategory)) e.push('jira.activeCategory required');
    const f = j.todoFallback;
    if (!isObj(f)) e.push('jira.todoFallback missing');
    else {
      if (typeof f.enabled !== 'boolean') e.push('jira.todoFallback.enabled must be boolean');
      if (!isStr(f.status) || !f.status || !noControl(f.status)) e.push('jira.todoFallback.status required');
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
    if (sc.submit !== 'manual' && sc.submit !== 'auto') e.push("schedule.submit must be 'manual' or 'auto'");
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
