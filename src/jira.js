const parse = (raw) => {
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('unknown_jira_shape: response is not JSON');
  }
};

const issueArray = (o) => {
  if (Array.isArray(o?.data?.issues)) return o.data.issues;
  if (Array.isArray(o?.issues?.nodes)) return o.issues.nodes;
  if (Array.isArray(o?.issues)) return o.issues;
  return null;
};

const toIssue = (i) => {
  const f = i?.fields ?? i;
  const key = i?.key;
  const summary = f?.summary;
  if (typeof key !== 'string' || typeof summary !== 'string') throw new Error('unknown_jira_shape: issue without key or summary');
  return {
    key,
    summary,
    type: f.issuetype?.name ?? f.issueType?.name ?? '',
    status: f.status?.name ?? (typeof f.status === 'string' ? f.status : ''),
    category: f.status?.statusCategory?.name ?? '',
  };
};

export function normalizeIssues(raw) {
  const arr = issueArray(parse(raw));
  if (!arr) throw new Error('unknown_jira_shape: no issues array');
  return arr.map(toIssue);
}

export function pickCloudId(raw) {
  const o = parse(raw);
  const sites = o?.data?.resources ?? o?.resources;
  if (!Array.isArray(sites) || sites.length === 0) throw new Error('unknown_jira_shape: no accessible sites');
  const ids = sites.map((s) => s.cloudId ?? s.id).filter((x) => typeof x === 'string');
  if (ids.length === 0) throw new Error('unknown_jira_shape: site without cloudId');
  return ids.length === 1 ? { cloudId: ids[0] } : { choices: ids };
}

export function pickSiteUrl(raw, cloudId) {
  const o = parse(raw);
  const sites = o?.data?.resources ?? o?.resources;
  if (!Array.isArray(sites)) return null;
  const site = sites.find((s) => (s.cloudId ?? s.id) === cloudId);
  const url = typeof site?.url === 'string' ? site.url.replace(/\/+$/, '') : '';
  return /^https:\/\/[a-z0-9.-]+$/i.test(url) ? url : null;
}

const dedupe = (items) => [...new Map(items.map((i) => [i.key, i])).values()];

const lower = (xs) => new Set(xs.map((x) => x.toLowerCase()));

export function selectItems({ yesterday, today, fallback }, cfg) {
  const cats = lower(cfg.jira.yesterdayCategories);
  const done = dedupe(yesterday).filter((i) => cats.size === 0 || cats.has(i.category.toLowerCase()));
  const doneKeys = new Set(done.map((i) => i.key));
  const excluded = lower(cfg.jira.excludedStatuses);
  let doing = dedupe(today).filter((i) => !excluded.has(i.status.toLowerCase()) && !doneKeys.has(i.key));
  const fb = cfg.jira.todoFallback;
  if (doing.length === 0 && fb.enabled) {
    const candidates = dedupe(fallback).filter((i) => !doneKeys.has(i.key));
    if (fb.streamRegex) {
      const stream = new RegExp(fb.streamRegex);
      const prefix = (s) => s.match(stream)?.[0] ?? null;
      const reported = new Set(done.map((i) => prefix(i.summary)).filter(Boolean));
      doing = candidates.filter((i) => reported.has(prefix(i.summary))).slice(0, fb.maxItems);
    } else {
      doing = candidates.slice(0, fb.maxItems);
    }
  }
  return { yesterday: done, today: doing.slice(0, cfg.jira.todayLimit) };
}
