const q = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const list = (a) => a.map(q).join(', ');

const scope = (cfg) => {
  const parts = [`issuetype in (${list(cfg.jira.issueTypes)})`];
  if (cfg.jira.projects.length) parts.push(`project in (${list(cfg.jira.projects)})`);
  return parts.join(' AND ');
};

const notExcluded = (cfg) => (cfg.jira.excludedStatuses.length ? ` AND status NOT IN (${list(cfg.jira.excludedStatuses)})` : '');

export function yesterdayJql(cfg, { previousWorkday, today }) {
  return `${scope(cfg)} AND status CHANGED BY currentUser() DURING (${q(previousWorkday)}, ${q(today)}) ORDER BY updated DESC`;
}

export function todayJql(cfg) {
  return `${scope(cfg)} AND assignee = currentUser() AND statusCategory = ${q(cfg.jira.activeCategory)}${notExcluded(cfg)} ORDER BY Rank ASC`;
}

export function fallbackJql(cfg) {
  return `${scope(cfg)} AND assignee = currentUser() AND status = ${q(cfg.jira.todoFallback.status)} AND sprint in openSprints() ORDER BY Rank ASC`;
}
