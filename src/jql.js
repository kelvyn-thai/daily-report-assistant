const q = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const list = (a) => a.map(q).join(', ');

const one = (field, a) => (a.length === 1 ? `${field} = ${q(a[0])}` : `${field} in (${list(a)})`);

const scope = (cfg) => [
  cfg.jira.issueTypes.length && `issuetype in (${list(cfg.jira.issueTypes)})`,
  cfg.jira.projects.length && `project in (${list(cfg.jira.projects)})`,
].filter(Boolean);

const sprint = (cfg) => (cfg.jira.sprints.length ? one('sprint', cfg.jira.sprints) : 'sprint in openSprints()');

// Rank breaks ties so equal priorities keep the board order.
const todayOrder = (cfg) => `${cfg.jira.todaySort} ${cfg.jira.todaySortDirection.toUpperCase()}, Rank ASC`;

const build = (clauses, order) => `${clauses.join(' AND ')} ORDER BY ${order}`;

export function yesterdayJql(cfg, { previousWorkday, today }) {
  return build([...scope(cfg), `status CHANGED BY currentUser() DURING (${q(previousWorkday)}, ${q(today)})`], 'updated DESC');
}

export function todayJql(cfg) {
  const { activeCategories: cats, includedStatuses: sts, excludedStatuses: out } = cfg.jira;
  const include = [cats.length && one('statusCategory', cats), sts.length && one('status', sts)].filter(Boolean);
  if (include.length === 0) return null;
  const clauses = [...scope(cfg), 'assignee = currentUser()', include.length > 1 ? `(${include.join(' OR ')})` : include[0], sprint(cfg)];
  if (out.length) clauses.push(`status NOT IN (${list(out)})`);
  return build(clauses, todayOrder(cfg));
}

export function fallbackJql(cfg) {
  const sts = cfg.jira.todoFallback.statuses;
  const what = sts.length ? one('status', sts) : `statusCategory = ${q('To Do')}`;
  return build([...scope(cfg), 'assignee = currentUser()', what, sprint(cfg)], todayOrder(cfg));
}
