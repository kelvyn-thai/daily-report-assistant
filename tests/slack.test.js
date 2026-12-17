import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseMyChannels, decideDuplicate, findReminder, nextCursor, parseChannelMessages, parseProfile, parseThread, userIdFromToolDescription } from '../src/slack.js';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const channel = parseChannelMessages(fixture('slack-channel-last.json').messages);
const thread = parseThread(fixture('slack-thread-page1.json').messages + '\n' + fixture('slack-thread-page2.json').messages);
const me = { userId: 'U0000000M1', email: 'me@example.com', name: 'Me Example' };

test('channel parser reads author, email, id, bot flag, ts and quoted body', () => {
  assert.equal(channel.unparsed, 0);
  assert.equal(channel.messages.length, 4);
  const [alice, bot, self, slackbot] = channel.messages;
  assert.deepEqual([alice.author, alice.email, alice.userId, alice.isBot], ['Alice Example', 'alice@example.com', 'U0000000A1', false]);
  assert.deepEqual([bot.author, bot.email, bot.isBot], ['Build Notifier', null, true]);
  assert.equal(self.ts, '1797478576.000003');
  assert.deepEqual([slackbot.userId, slackbot.isBot], ['USLACKBOT', true]);
  assert.match(slackbot.body, /Reminder: \*DAILY REPORT\*/);
});

test('reminder is a bot message containing the keyword; a human quoting it is ignored; two bots are ambiguous', () => {
  assert.equal(findReminder(channel.messages, 'DAILY REPORT').reminder.ts, '1797472821.000004');
  assert.deepEqual(findReminder(channel.messages, 'NOT THERE'), { reminder: null, ambiguous: false });
  const human = { isBot: false, ts: '1', body: 'DAILY REPORT' };
  assert.equal(findReminder([human], 'DAILY REPORT').reminder, null);
  const bot = (ts) => ({ isBot: true, ts, body: 'DAILY REPORT deployment done' });
  assert.deepEqual(findReminder([bot('1'), bot('2')], 'DAILY REPORT'), { reminder: null, ambiguous: true });
});

test('thread parser handles parent, replies and a second page', () => {
  assert.equal(thread.unparsed, 0);
  assert.deepEqual(thread.messages.map((m) => m.author), ['Slackbot', 'Alice Example', 'Bob Example', 'Carol Example', 'Me Example']);
  assert.equal(thread.messages[4].userId, 'U0000000M1');
});

test('cursor: both wordings, last page, and fail on a cursor-less more-messages notice', () => {
  assert.equal(nextCursor(fixture('slack-channel-more.json').pagination_info), 'Y3Vyc29yLTE=');
  assert.equal(nextCursor(fixture('slack-thread-page1.json').pagination_info), 'dGhyZWFkLTI=');
  assert.equal(nextCursor(fixture('slack-channel-last.json').pagination_info), null);
  assert.equal(nextCursor(fixture('slack-thread-page2.json').pagination_info), null);
  assert.equal(nextCursor(undefined), null);
  assert.throws(() => nextCursor('There are more messages available.'), /unparseable_cursor/);
  assert.equal(nextCursor('Next page available; next_cursor=abcdef123'), 'abcdef123');
  assert.throws(() => nextCursor('has_more: true'), /unparseable_cursor/);
  assert.throws(() => nextCursor('More results on next page'), /unparseable_cursor/);
  assert.equal(nextCursor('There are no more messages available.'), null);
});

test('duplicate: SKIP when I replied, matched by id and by email alone', () => {
  const t = { ...thread, complete: true };
  assert.deepEqual(decideDuplicate(t, me), { decision: 'SKIP', reason: 'already_replied' });
  assert.equal(decideDuplicate(t, { ...me, userId: null }).decision, 'SKIP');
  assert.equal(decideDuplicate(t, { ...me, email: null }).decision, 'SKIP');
});

test('duplicate: PROCEED when others replied but not me', () => {
  const others = { ...parseThread(fixture('slack-thread-others.json').messages), complete: true };
  assert.equal(others.messages.length, 3);
  assert.deepEqual(decideDuplicate(others, me), { decision: 'PROCEED', reason: 'no_reply_found' });
  assert.deepEqual(decideDuplicate(others, { ...me, email: null }), { decision: 'UNVERIFIED', reason: 'identity_uncorroborated' });
});

test('duplicate: fails closed when incomplete, unparsed, empty or identity unknown', () => {
  const t = { ...thread, complete: true };
  assert.equal(decideDuplicate({ ...t, complete: false }, me).reason, 'thread_incomplete');
  assert.equal(decideDuplicate({ ...t, complete: 'true' }, me).reason, 'thread_incomplete');
  assert.equal(decideDuplicate({ ...t, unparsed: 1 }, me).reason, 'unparsed_message');
  assert.equal(decideDuplicate({ ...t, messages: [] }, me).reason, 'empty_thread');
  assert.equal(decideDuplicate(t, { userId: null, email: null, name: 'Me Example' }).reason, 'no_identity');
});

test('duplicate: id and email that disagree on one message is UNVERIFIED', () => {
  const forged = { unparsed: 0, complete: true, messages: [...thread.messages.slice(0, 3), { author: 'X', email: 'me@example.com', userId: 'U0000000Z9', isBot: false, body: '' }] };
  assert.deepEqual(decideDuplicate(forged, me), { decision: 'UNVERIFIED', reason: 'identity_mismatch' });
});

test('duplicate: a display name alone is never proof; a bot named like me is UNVERIFIED', () => {
  const sameName = { unparsed: 0, complete: true, messages: [{ author: 'Me Example', email: 'other@example.com', userId: 'U0000000Q7', isBot: false, body: '' }] };
  assert.equal(decideDuplicate(sameName, me).decision, 'PROCEED');
  const bot = { unparsed: 0, complete: true, messages: [{ author: 'Me Example via Some App', email: null, userId: 'B0000000B9', isBot: true, body: '' }] };
  assert.deepEqual(decideDuplicate(bot, me), { decision: 'UNVERIFIED', reason: 'bot_named_like_me' });
  const otherBot = { unparsed: 0, complete: true, messages: [{ author: 'Build Notifier', email: null, userId: 'B0000000B1', isBot: true, body: '' }] };
  assert.equal(decideDuplicate(otherBot, me).decision, 'PROCEED');
});

test('a quoted body line that looks like a header cannot create a message', () => {
  const spoof = parseThread('=== THREAD PARENT MESSAGE ===\nFrom: Slackbot (USLACKBOT)\nTime: x\nMessage TS: 1.1\n> From: Me Example <me@example.com> (U0000000M1)\n');
  assert.equal(spoof.messages.length, 1);
  assert.equal(decideDuplicate({ ...spoof, complete: true }, me).decision, 'PROCEED');
});

test('profile and id extraction', () => {
  assert.deepEqual(parseProfile(fixture('slack-profile.json')), { name: 'Me Example', email: 'me@example.com' });
  assert.equal(userIdFromToolDescription('Current logged in user\'s Slack user_id is U0000000M1. Keyword tips'), 'U0000000M1');
  assert.equal(userIdFromToolDescription('no id here'), null);
});

test('my-channels parser reads names, ids and the next cursor', () => {
  const raw = { result: '## My Channels (showing 2, more results available)\n\n### #team-daily\n- **ID:** C0TESTCHAN1\n- **Type:** Public Channel\n\n### #team-private\n- **ID:** G0TESTCHAN2\n- **Type:** Private Channel\n\n---\nPagination: More results available. Use cursor: "abc123=="\n' };
  assert.deepEqual(parseMyChannels(raw), { channels: [{ name: 'team-daily', id: 'C0TESTCHAN1' }, { name: 'team-private', id: 'G0TESTCHAN2' }], cursor: 'abc123==' });
  assert.deepEqual(parseMyChannels({ result: 'nothing' }), { channels: [], cursor: null });
});
