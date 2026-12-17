const parseLoose = (v) => {
  if (typeof v !== 'string') return v;
  try {
    return parseLoose(JSON.parse(v));
  } catch {
    return v;
  }
};

export const payloadOf = (result) => {
  if (result?.payload !== undefined) return parseLoose(result.payload);
  const text = result?.content?.find((c) => c.type === 'text')?.text;
  return parseLoose(text);
};

export function connectorCaller(mcp) {
  return {
    call: async (server, tool, input) => {
      const result = await mcp.callTool(server, tool, input);
      if (result?.isError) throw new Error(`tool_error: ${server} ${tool} reported an error`);
      return payloadOf(result);
    },
    describe: (server, tool) => mcp.describeTool(server, tool),
    list: () => mcp.listTools(),
  };
}

export function discoverServers(listResult) {
  const has = (tool) => listResult.servers.find((s) => s.kind !== 'artifact' && s.tools.some((t) => t.name === tool))?.server ?? null;
  return { jira: has('searchJiraIssuesUsingJql'), slack: has('slack_read_channel') };
}
