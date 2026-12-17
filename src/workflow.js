import { dateInTimezone, previousWorkingDay, startOfDayEpoch } from './dates.js';
import { fallbackJql, todayJql, yesterdayJql } from './jql.js';
import { selectItems } from './jira.js';
import { formatReport } from './report.js';
import { decideDuplicate, findReminder } from './slack.js';

export async function generateReport({ jira, now }, cfg) {
  const today = dateInTimezone(now, cfg.schedule.timezone);
  const previousWorkday = previousWorkingDay(today, cfg.schedule);
  const yesterday = await jira.search(yesterdayJql(cfg, { previousWorkday, today }));
  const doing = await jira.search(todayJql(cfg));
  const fallback = cfg.jira.todoFallback.enabled ? await jira.search(fallbackJql(cfg)) : [];
  const selection = selectItems({ yesterday, today: doing, fallback }, cfg);
  return { dates: { today, previousWorkday }, selection, report: formatReport(selection, cfg) };
}

export async function checkDuplicate({ slack, now }, cfg) {
  if (!cfg.slack.channelId) throw new Error('channel_not_set: choose the channel in Settings');
  const me = await slack.me();
  const oldest = startOfDayEpoch(dateInTimezone(now, cfg.schedule.timezone), cfg.schedule.timezone);
  const channel = await slack.readChannelSince(cfg.slack.channelId, oldest);
  if (channel.unparsed > 0) return { decision: 'UNVERIFIED', reason: 'unparsed_message' };
  const { reminder, ambiguous } = findReminder(channel.messages, cfg.slack.reminderKeyword);
  if (ambiguous) return { decision: 'UNVERIFIED', reason: 'ambiguous_reminder' };
  if (!reminder) return { decision: 'NO_REMINDER', reason: 'reminder_not_found' };
  const thread = await slack.readThread(cfg.slack.channelId, reminder.ts);
  return { ...decideDuplicate(thread, me), reminderTs: reminder.ts };
}

export async function submitReport(deps, cfg, message) {
  const check = await checkDuplicate(deps, cfg);
  if (check.decision !== 'PROCEED') return { posted: false, ...check };
  await deps.slack.post(cfg.slack.channelId, check.reminderTs, message);
  return { posted: true, ...check };
}
