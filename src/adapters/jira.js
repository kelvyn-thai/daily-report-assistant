import { normalizeIssues, pickCloudId, pickSiteUrl } from '../jira.js';
import { normalizeNames, normalizeStatuses, optionsFromIssues, pickProjectIssueTypes, pickStatuses, RECENT_ISSUES_JQL } from '../jira-options.js';

const UNKNOWN_VALUE = /The value '(.+?)' does not exist for the field '(\w+)'|Sprint with name '(.+?)' does not exist/g;
const friendly = (message) => {
  const found = [...String(message).matchAll(UNKNOWN_VALUE)].map((m) => (m[3] ? { field: 'sprint', value: m[3] } : { field: m[2], value: m[1] }));
  if (!found.length) return null;
  const err = new Error(`unknown_jira_value: Jira does not know ${found.map((f) => `${f.field} "${f.value}"`).join(', ')}. Remove or fix it in Advanced settings.`);
  err.code = 'unknown_jira_value';
  err.values = found;
  return err;
};

export function jiraAdapter({ call, server, cloudId = null }) {
  let site = cloudId;
  const siteId = async () => {
    if (site) return site;
    const found = pickCloudId(await call(server, 'getAccessibleAtlassianResources', {}));
    if (found.choices) throw new Error(`choose_jira_site: several Jira sites are available, enter one site id in Settings (${found.choices.join(', ')})`);
    site = found.cloudId;
    return site;
  };
  return {
    siteId,
    siteUrl: async () => pickSiteUrl(await call(server, 'getAccessibleAtlassianResources', {}), await siteId()),
    search: async (jql) => {
      try {
        return normalizeIssues(await call(server, 'searchJiraIssuesUsingJql', { cloudId: await siteId(), jql, fields: ['summary', 'status', 'issuetype'], maxResults: 100 }));
      } catch (err) {
        throw friendly(err?.message) ?? err;
      }
    },
    optionsFromRecentIssues: async () => optionsFromIssues(normalizeIssues(await call(server, 'searchJiraIssuesUsingJql', { cloudId: await siteId(), jql: RECENT_ISSUES_JQL, fields: ['summary', 'status', 'issuetype'], maxResults: 100 }))),
    optionsFromSite: async (projects = []) => {
      const cloud = await siteId();
      const read = (name, inputs) => call(server, 'executeRead', { name, cloudId: cloud, inputs });
      const types = [];
      for (let startAt = 0, more = true; more && startAt < 500; startAt += 100) {
        const page = await read('listJiraProjects', { expand: 'issueTypes', maxResults: 100, startAt });
        types.push(...pickProjectIssueTypes(page));
        const body = typeof page === 'string' ? JSON.parse(page) : page;
        more = (body?.data ?? body)?.isLast === false;
      }
      const statuses = [];
      const modes = projects.length ? projects.map((projectKey) => ({ mode: 'project', projectKey })) : [{ mode: 'site' }];
      for (const m of modes) statuses.push(...pickStatuses(await read('listJiraStatuses', m)));
      return { issueTypes: normalizeNames(types), statuses: normalizeStatuses(statuses) };
    },
  };
}
