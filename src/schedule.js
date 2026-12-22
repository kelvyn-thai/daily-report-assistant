import { fallbackJql, todayJql, yesterdayJql } from './jql.js';

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const scheduleState = (cfg) => {
  if (!cfg.schedule.enabled) return 'off';
  return cfg.schedule.setupConfirmedAt ? 'confirmed' : 'not_set_up';
};

export const cronOf = ({ time, workingDays }) => {
  const [h, m] = time.split(':').map(Number);
  return `${m} ${h} * * ${[...workingDays].sort((a, b) => a - b).join(',')}`;
};

const todayRules = (cfg) => {
  const { todayLimit, todoFallback: fb } = cfg.jira;
  const query = todayJql(cfg);
  return [
    query ? `Today's Jira JQL:\n${query}` : 'Today has no Jira query: no category or status is selected.',
    `Today selection: de-duplicate by issue key, drop keys already listed under Yesterday, then keep only the first ${todayLimit} in the order Jira returns them. Never re-sort and never list more than ${todayLimit}.`,
    ...(fb.enabled ? [`Only if Today is then empty, run this JQL and keep at most ${Math.min(fb.maxItems, todayLimit)} in the order returned, again skipping Yesterday's keys${fb.streamRegex ? ' and keeping only summaries whose todoFallback.streamRegex match also appears in a Yesterday summary' : ''}:\n${fallbackJql(cfg)}`] : []),
  ];
};

export function buildSetupPrompt(cfg, version = 'unknown') {
  const s = cfg.schedule;
  const snapshot = { version: cfg.version, slack: cfg.slack, jira: cfg.jira, schedule: { time: s.time, timezone: s.timezone, workingDays: s.workingDays, holidays: s.holidays }, report: cfg.report };
  return [
    `Create one scheduled task in the Claude desktop app named "daily-report-assistant".`,
    `Schedule: cron "${cronOf(s)}" (${s.workingDays.map((d) => DAY[d]).join(', ')} at ${s.time}), meant for timezone ${s.timezone}. If this computer uses another timezone, convert the time first and tell me what you chose.`,
    `Each run, using my own Jira and Slack connectors:`,
    `Dates: compute them at run time, never reuse a date written here. TODAY = the current date in timezone ${s.timezone}. PREVIOUS_WORKING_DAY = the latest calendar date before TODAY whose weekday is one of ${s.workingDays.map((d) => DAY[d]).join(', ')} and which is not in the holidays [${s.holidays.join(', ')}]: step back one day at a time until both hold (for example, in a Monday to Friday week, Monday gives Friday). This is the same rule the Daily Report Assistant page uses. Read all dates as dates in ${s.timezone}.`,
    `Yesterday's Jira JQL, after replacing <PREVIOUS_WORKING_DAY> and <TODAY> with those two dates (YYYY-MM-DD) at run time:`,
    yesterdayJql(cfg, { previousWorkday: '<PREVIOUS_WORKING_DAY>', today: '<TODAY>' }),
    `Report headings: the first section heading is "${cfg.report.sections.yesterday}" only when PREVIOUS_WORKING_DAY is the calendar day right before TODAY; otherwise it is "Last <weekday name of PREVIOUS_WORKING_DAY>" (for example "Last Friday" on a Monday). Never write "${cfg.report.sections.yesterday}" for an older day. The other headings are "${cfg.report.sections.today}" and "${cfg.report.sections.blocker}".`,
    `Yesterday selection: de-duplicate by issue key and keep only items whose current status category is ${cfg.jira.yesterdayCategories?.length ? cfg.jira.yesterdayCategories.join(', ') : 'any category (no filter)'}.`,
    `Jira reads date-only JQL values in the profile timezone of the Jira user running the search. If that timezone differs from ${s.timezone}, tell me in the draft that the window may be shifted instead of silently continuing.`,
    ...todayRules(cfg),
    `1. Find my Jira items per the config below (Yesterday with that JQL) and write the report in the same layout the Daily Report Assistant page produces (greeting, the previous-day section with the heading rule above, Today, Blocker, "${cfg.report.bullet}" bullets).`,
    `2. Find today's Slack message containing "${cfg.slack.reminderKeyword}" in channel ${cfg.slack.channelId ?? '(choose in the page first)'} and read the whole thread. If I already replied, stop and post nothing. If the reminder is missing or anything is unclear, stop and tell me.`,
    `3. Otherwise do not post anything. Show me the finished report as a draft so I can review and post it myself.`,
    `Skip the run on a holiday or a non-working day. Never put names, emails or Slack IDs in the report.`,
    `Config snapshot (app ${version}, no identity inside):`,
    JSON.stringify(snapshot, null, 2),
  ].join('\n');
}
