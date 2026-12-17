import { normalizeIssues, pickCloudId } from '../jira.js';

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
    search: async (jql) =>
      normalizeIssues(await call(server, 'searchJiraIssuesUsingJql', { cloudId: await siteId(), jql, fields: ['summary', 'status', 'issuetype'], maxResults: 100 })),
  };
}
