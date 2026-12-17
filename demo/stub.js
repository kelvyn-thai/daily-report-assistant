// Demo runtime: fakes window.claude with synthetic data so the app runs in a plain browser.
// Used by `npm run demo` and for README screenshots. Never talks to Jira, Slack or Claude.
(() => {
  const q = new URLSearchParams(location.search).get('s') || 'ok';
  const get = (u) => fetch(u).then((r) => r.json());
  const docs = new Map();
  if (q !== 'fresh') docs.set('data/users/demo-user/config', { version: 1, slack: { channelId: 'C0TESTCHAN1', reminderKeyword: 'DAILY REPORT' } });
  const tools = {
    getAccessibleAtlassianResources: () => get('/fx/jira-sites.json'),
    searchJiraIssuesUsingJql: async (i) => (/status = "TODO"/.test(i.jql) ? { data: { issues: [] } } : get(q === 'empty' ? '/fx/jira-chat.json' : '/demo/jira-demo.json')),
    slack_read_user_profile: () => get('/fx/slack-profile.json'),
    slack_read_channel: () => get('/fx/slack-channel-last.json'),
    slack_read_thread: () => get(q === 'dup' ? '/fx/slack-thread-page2.json' : '/fx/slack-thread-others.json'),
    slack_search_users: () => ({}),
    slack_list_user_channels: () => ({ result: '### #team-daily\n- **ID:** C0TESTCHAN1\n\n### #project-alpha\n- **ID:** C0TESTCHAN2\n' }),
    slack_send_message: () => ({ ok: true }),
  };
  window.__calls = [];
  const mcp = {
    listTools: async () => ({ servers: [{ server: 'Jira', tools: [{ name: 'searchJiraIssuesUsingJql' }] }, { server: 'Slack', tools: [{ name: 'slack_read_channel' }] }] }),
    describeTool: async () => ({ description: 'user_id is U0000000M1.' }),
    callTool: async (_s, tool, input) => (window.__calls.push(tool), { payload: await tools[tool](input || {}) }),
  };
  const db = { doc: (p) => ({ get: async () => ({ exists: docs.has(p), data: () => docs.get(p) }), set: async (v) => docs.set(p, v), delete: async () => docs.delete(p) }) };
  window.claude = { use: async (n) => ({ mcp, db, user: { id: async () => 'demo-user' } })[n] };
})();
