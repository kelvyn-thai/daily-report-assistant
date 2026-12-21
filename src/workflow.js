import { dateInTimezone, dayWindow, isYmd, previousDayLabel, previousWorkingDay } from './dates.js';
import { fallbackJql, todayJql, yesterdayJql } from './jql.js';
import { selectItems } from './jira.js';
import { formatReport } from './report.js';
import { decideDuplicate, findReminder } from './slack.js';

export function resolveReportDate(now, cfg, reportDate) {
  const today = dateInTimezone(now, cfg.schedule.timezone);
  if (reportDate == null) return today;
  if (!isYmd(reportDate)) throw new Error('invalid_report_date: expected YYYY-MM-DD');
  if (reportDate > today) throw new Error('future_report_date: a report cannot be for a future day');
  return reportDate;
}

export async function generateReport({ jira, now, reportDate }, cfg) {
  const today = resolveReportDate(now, cfg, reportDate);
  const previousWorkday = previousWorkingDay(today, cfg.schedule);
  const yesterday = await jira.search(yesterdayJql(cfg, { previousWorkday, today }));
  const todayQuery = todayJql(cfg);
  const doing = todayQuery ? await jira.search(todayQuery) : [];
  const fallback = cfg.jira.todoFallback.enabled ? await jira.search(fallbackJql(cfg)) : [];
  const selection = selectItems({ yesterday, today: doing, fallback }, cfg);
  const yesterdayLabel = previousDayLabel(today, previousWorkday, cfg.report.sections.yesterday);
  return { dates: { reportDate: today, previousWorkday, yesterdayLabel }, selection, report: formatReport(selection, cfg, yesterdayLabel) };
}

export async function checkDuplicate({ slack, now, reportDate }, cfg) {
  if (!cfg.slack.channelId) throw new Error('channel_not_set: choose the channel in Settings');
  const me = await slack.me();
  const { oldest, latest } = dayWindow(resolveReportDate(now, cfg, reportDate), cfg.schedule.timezone);
  const channel = await slack.readChannelSince(cfg.slack.channelId, oldest, latest);
  if (channel.unparsed > 0) return { decision: 'UNVERIFIED', reason: 'unparsed_message' };
  const inDay = channel.messages.filter((m) => Number(m.ts) >= oldest && Number(m.ts) < latest);
  const { reminder, ambiguous } = findReminder(inDay, cfg.slack.reminderKeyword);
  if (ambiguous) return { decision: 'UNVERIFIED', reason: 'ambiguous_reminder' };
  if (!reminder) return { decision: 'NO_REMINDER', reason: 'reminder_not_found' };
  const thread = await slack.readThread(cfg.slack.channelId, reminder.ts);
  return { ...decideDuplicate(thread, me), reminderTs: reminder.ts, reminderAt: reminder.at };
}

export async function submitReport(deps, cfg, message) {
  const check = await checkDuplicate(deps, cfg);
  if (check.decision !== 'PROCEED') return { posted: false, ...check };
  await deps.slack.post(cfg.slack.channelId, check.reminderTs, message);
  return { posted: true, ...check };
}
