const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const scheduleState = (cfg) => {
  if (!cfg.schedule.enabled) return 'off';
  return cfg.schedule.setupConfirmedAt ? 'confirmed' : 'not_set_up';
};

export const cronOf = ({ time, workingDays }) => {
  const [h, m] = time.split(':').map(Number);
  return `${m} ${h} * * ${[...workingDays].sort((a, b) => a - b).join(',')}`;
};

export function buildSetupPrompt(cfg, version = 'unknown') {
  const s = cfg.schedule;
  const auto = s.submit === 'auto';
  const snapshot = { version: cfg.version, slack: cfg.slack, jira: cfg.jira, schedule: { time: s.time, timezone: s.timezone, workingDays: s.workingDays, holidays: s.holidays, submit: s.submit }, report: cfg.report };
  return [
    `Create one scheduled task in the Claude desktop app named "daily-report-assistant".`,
    `Schedule: cron "${cronOf(s)}" (${s.workingDays.map((d) => DAY[d]).join(', ')} at ${s.time}), meant for timezone ${s.timezone}. If this computer uses another timezone, convert the time first and tell me what you chose.`,
    `Each run, using my own Jira and Slack connectors:`,
    `1. Find my Jira items per the config below and write the report in the same layout the Daily Report Assistant page produces (greeting, Yesterday, Today, Blocker, "${cfg.report.bullet}" bullets).`,
    `2. Find today's Slack message containing "${cfg.slack.reminderKeyword}" in channel ${cfg.slack.channelId ?? '(choose in the page first)'} and read the whole thread. If I already replied, stop and post nothing. If the reminder is missing or anything is unclear, stop and tell me.`,
    auto ? `3. Otherwise post the report once as my reply in that thread. Never post twice.` : `3. Otherwise do not post. Show me the finished report as a draft so I can post it myself.`,
    `Skip the run on a holiday or a non-working day. Never put names, emails or Slack IDs in the report.`,
    `Config snapshot (app ${version}, no identity inside):`,
    JSON.stringify(snapshot, null, 2),
  ].join('\n');
}
