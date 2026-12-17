import { CATEGORIES, isValidValue } from './config.js';

export const OPTIONS_TTL_MS = 24 * 60 * 60 * 1000;
export const RECENT_ISSUES_JQL = '(assignee = currentUser() OR status CHANGED BY currentUser() AFTER -30d) AND updated >= -30d ORDER BY updated DESC';

const KEY_TO_CATEGORY = { new: 'To Do', indeterminate: 'In Progress', done: 'Done' };
const clean = (s) => (typeof s === 'string' ? s.normalize('NFC').trim() : '');
const categoryOf = (c) => KEY_TO_CATEGORY[c] ?? (CATEGORIES.includes(c) ? c : '');

export function normalizeNames(names) {
  const seen = new Map();
  for (const n of names.map(clean)) if (isValidValue(n) && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export function normalizeStatuses(statuses) {
  const seen = new Map();
  for (const s of statuses) {
    const name = clean(s?.name);
    if (!isValidValue(name)) continue;
    const key = name.toLowerCase();
    const category = categoryOf(s.category);
    if (!seen.has(key)) seen.set(key, { name, category });
    else if (!seen.get(key).category && category) seen.get(key).category = category;
  }
  const rank = (c) => (c ? CATEGORIES.indexOf(c) : CATEGORIES.length);
  return [...seen.values()].sort((a, b) => rank(a.category) - rank(b.category) || a.name.localeCompare(b.name));
}

export function optionsFromIssues(issues) {
  return {
    issueTypes: normalizeNames(issues.map((i) => i.type)),
    statuses: normalizeStatuses(issues.map((i) => ({ name: i.status, category: i.category }))),
  };
}

const rowsOf = (raw) => {
  const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return o?.data ?? o;
};

export function pickProjectIssueTypes(raw) {
  const values = rowsOf(raw)?.values;
  if (!Array.isArray(values)) throw new Error('unknown_jira_shape: no projects');
  return values.flatMap((p) => (Array.isArray(p.issueTypes) ? p.issueTypes.map((t) => t.name) : []));
}

export function pickStatuses(raw) {
  const statuses = rowsOf(raw)?.statuses;
  if (!Array.isArray(statuses)) throw new Error('unknown_jira_shape: no statuses');
  return statuses;
}

export const isFresh = (entry, now) => Boolean(entry) && Number.isFinite(entry.fetchedAt) && now - entry.fetchedAt >= 0 && now - entry.fetchedAt < OPTIONS_TTL_MS;

export const cacheKeyOf = (cfg, siteId) => JSON.stringify([siteId ?? cfg.jira.cloudId, [...cfg.jira.projects].sort()]);
