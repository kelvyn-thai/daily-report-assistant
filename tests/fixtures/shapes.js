const issue = (key, summary, status, category, type = 'Task') => ({
  key,
  fields: { summary, status: { name: status, statusCategory: { name: category } }, issuetype: { name: type } },
});

export const doneIssue = issue('APP-1', '[Alpha] Build form', 'Done', 'Done');
export const doneSub = issue('APP-2', '[Alpha] Wire API', 'Done', 'Done', 'Sub-task');
export const stillOpen = issue('APP-3', '[Beta] Other', 'In Progress', 'In Progress');
export const inQa = issue('APP-4', '[Gamma] Waiting', 'In Review', 'In Progress');
export const todoSameStream = issue('APP-5', '[Alpha] Next step', 'TODO', 'To Do');
export const todoOtherStream = issue('APP-6', '[Zeta] Unrelated', 'TODO', 'To Do');

export const chatShape = (issues) => ({ data: { issues } });
export const bridgeShape = (issues) => ({ issues: { nodes: issues } });

export const sites = (n) => ({ data: { resources: Array.from({ length: n }, (_, i) => ({ cloudId: `cloud-${i}`, url: `https://site${i}.example.com` })) } });
