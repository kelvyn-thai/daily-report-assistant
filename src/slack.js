const CHANNEL_HEAD = /^=== Message from (.+?)(?: <([^<>\s]+@[^<>\s]+)>)? \(([A-Z][A-Z0-9]{2,})\) at (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [+-]\d{2}(?:\d{2})?) ===\s*$/;
const THREAD_FROM = /^From: (.+?)(?: <([^<>\s]+@[^<>\s]+)>)? \(([A-Z][A-Z0-9]{2,})\)$/;
const THREAD_BLOCK = /^(?:=== THREAD PARENT MESSAGE ===|--- Reply \d+ of \d+ ---)$/;

const isBotId = (id) => id === 'USLACKBOT' || id.startsWith('B');
const person = (author, email, userId) => ({ author: author.trim(), email: email ? email.toLowerCase() : null, userId, isBot: isBotId(userId) });
const bodyOf = (lines) => lines.filter((l) => l.startsWith('>')).map((l) => l.replace(/^> ?/, ''));
const tsOf = (lines) => lines.find((l) => l.startsWith('Message TS: '))?.slice(12).trim() ?? null;

export function parseChannelMessages(text) {
  const blocks = [];
  let unparsed = 0;
  for (const line of String(text).split('\n')) {
    if (line.startsWith('=== Message from ')) {
      const m = line.match(CHANNEL_HEAD);
      if (m) blocks.push({ ...person(m[1], m[2], m[3]), at: m[4], lines: [] });
      else unparsed++;
    } else if (/^(===|---) /.test(line)) unparsed++;
    else if (blocks.length) blocks[blocks.length - 1].lines.push(line);
  }
  return { messages: blocks.map(({ lines, ...h }) => ({ ...h, ts: tsOf(lines), body: bodyOf(lines).join('\n') })), unparsed };
}

const THREAD_SUMMARY = /^=== THREAD REPLIES \(\d+ of \d+ replies\) ===$/;

export function parseThread(text) {
  const blocks = [];
  let unparsed = 0;
  for (const line of String(text).split('\n')) {
    if (THREAD_BLOCK.test(line)) blocks.push({ parent: line.startsWith('==='), lines: [] });
    else if (/^(===|---) /.test(line) && !THREAD_SUMMARY.test(line)) unparsed++;
    else if (blocks.length) blocks[blocks.length - 1].lines.push(line);
  }
  const messages = [];
  for (const b of blocks) {
    const froms = b.lines.filter((l) => l.startsWith('From: '));
    const from = froms.map((l) => l.match(THREAD_FROM)).find(Boolean);
    if (from && froms.length === 1) messages.push({ ...person(from[1], from[2], from[3]), ts: tsOf(b.lines), body: bodyOf(b.lines).join('\n'), parent: b.parent });
    else unparsed++;
  }
  const parent = messages.find((m) => m.parent);
  const expectedReplies = parent ? Number(parent.body.match(/Thread: (\d+) repl/)?.[1] ?? 0) : null;
  return { messages, unparsed, hasParent: Boolean(parent), expectedReplies };
}

export function nextCursor(paginationInfo) {
  if (!paginationInfo) return null;
  const text = String(paginationInfo);
  const m = text.match(/cursor: `([^`]+)`/) ?? text.match(/cursor\W+`?([A-Za-z0-9+/=_-]{6,})/i);
  if (m) return m[1];
  if (/\b(more messages|next page|has_more|next_cursor)\b/i.test(text) && !/\bno more\b/i.test(text)) throw new Error('unparseable_cursor: more messages reported without a cursor');
  return null;
}

export function findReminder(messages, keyword) {
  const found = messages.filter((m) => m.isBot && m.ts && m.body.includes(keyword));
  return { reminder: found.length === 1 ? found[0] : null, ambiguous: found.length > 1 };
}

export function decideDuplicate(thread, me) {
  const { messages, unparsed, complete } = thread;
  const verdict = (decision, reason) => ({ decision, reason });
  const id = me?.userId || null;
  const email = me?.email ? String(me.email).trim().toLowerCase() : null;
  const name = me?.name ? String(me.name).trim().toLowerCase() : null;
  if (complete !== true) return verdict('UNVERIFIED', 'thread_incomplete');
  if (unparsed > 0) return verdict('UNVERIFIED', 'unparsed_message');
  if (messages.length === 0) return verdict('UNVERIFIED', 'empty_thread');
  if (thread.hasParent === false) return verdict('UNVERIFIED', 'no_parent_message');
  if (Number.isInteger(thread.expectedReplies) && messages.length - 1 !== thread.expectedReplies) return verdict('UNVERIFIED', 'reply_count_mismatch');
  if (!id && !email) return verdict('UNVERIFIED', 'no_identity');

  let hit = false;
  for (const m of messages) {
    if (m.isBot) {
      if (name && m.author.toLowerCase().includes(name)) return verdict('UNVERIFIED', 'bot_named_like_me');
      continue;
    }
    const byId = Boolean(id) && m.userId === id;
    const byEmail = Boolean(email) && m.email === email;
    if ((byId && m.email && email && m.email !== email) || (byEmail && id && m.userId !== id)) return verdict('UNVERIFIED', 'identity_mismatch');
    if (byId || byEmail) hit = true;
  }
  if (hit) return verdict('SKIP', 'already_replied');
  return email ? verdict('PROCEED', 'no_reply_found') : verdict('UNVERIFIED', 'identity_uncorroborated');
}

export function parseProfile(raw) {
  const text = typeof raw === 'string' ? raw : (raw?.result ?? '');
  const first = text.split('\n')[0] ?? '';
  const named = first.match(/^(.+?) \((.+)\)$/);
  return { name: (named ? named[2] : first).trim() || null, email: text.match(/[^\s<>]+@[^\s<>]+/)?.[0].toLowerCase() ?? null };
}

export const userIdFromToolDescription = (description) => String(description ?? '').match(/user_id is (U[A-Z0-9]{6,})/)?.[1] ?? null;

export function parseMyChannels(raw) {
  const text = typeof raw === 'string' ? raw : (raw?.result ?? '');
  const channels = [...text.matchAll(/^### #?(\S+)\n- \*\*ID:\*\* ([CG][A-Z0-9]+)/gm)].map((m) => ({ name: m[1], id: m[2] }));
  const cursor = text.match(/cursor: "([^"]+)"/)?.[1] ?? null;
  return { channels, cursor };
}
