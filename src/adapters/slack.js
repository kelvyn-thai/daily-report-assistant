import { nextCursor, parseChannelMessages, parseMyChannels, parseProfile, parseThread, userIdFromToolDescription } from '../slack.js';

const MAX_PAGES = 20;

export function slackAdapter({ call, describe, server }) {
  const readAll = async (tool, input) => {
    const texts = [];
    let cursor = null;
    for (let page = 0; page < MAX_PAGES; page++) {
      const r = await call(server, tool, { ...input, response_format: 'detailed', ...(cursor ? { cursor } : {}) });
      if (typeof r?.messages !== 'string') throw new Error('unknown_slack_shape: no messages text');
      texts.push(r.messages);
      cursor = nextCursor(r.pagination_info);
      if (!cursor) return texts.join('\n');
    }
    throw new Error('too_many_pages: Slack returned more pages than the safety limit');
  };

  return {
    me: async () => {
      const profile = parseProfile(await call(server, 'slack_read_user_profile', { response_format: 'concise' }));
      let userId = null;
      try {
        userId = userIdFromToolDescription((await describe(server, 'slack_search_users')).description);
      } catch {
        userId = null;
      }
      return { ...profile, userId };
    },
    readChannelSince: async (channelId, oldestEpoch, latestEpoch) => ({
      ...parseChannelMessages(await readAll('slack_read_channel', { channel_id: channelId, oldest: String(oldestEpoch), ...(latestEpoch ? { latest: String(latestEpoch) } : {}), limit: 100 })),
      complete: true,
    }),
    readThread: async (channelId, ts) => ({
      ...parseThread(await readAll('slack_read_thread', { channel_id: channelId, message_ts: ts, limit: 200 })),
      complete: true,
    }),
    listMyChannels: async () => {
      const all = [];
      let cursor = null;
      for (let page = 0; page < 10; page++) {
        const r = parseMyChannels(await call(server, 'slack_list_user_channels', { limit: 200, exclude_archived: true, ...(cursor ? { cursor } : {}) }));
        all.push(...r.channels);
        cursor = r.cursor;
        if (!cursor) break;
      }
      return all.sort((x, y) => x.name.localeCompare(y.name));
    },
    post: (channelId, ts, message) => call(server, 'slack_send_message', { channel_id: channelId, message, thread_ts: ts }),
  };
}
