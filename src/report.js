const bullet = (text, cfg) => `${cfg.report.bullet} ${text}`;
const itemText = (i, cfg) => cfg.report.titleFormat.replaceAll('{key}', () => i.key).replaceAll('{summary}', () => i.summary);

export const itemLines = (items, cfg) => (items.length ? items.map((i) => bullet(itemText(i, cfg), cfg)) : [bullet(cfg.report.empty, cfg)]);

export const linesFromText = (text, cfg) => {
  const lines = String(text).split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.length ? lines : [bullet(cfg.report.empty, cfg)];
};

export function composeMessage({ yesterday, today, blocker }, cfg) {
  const s = cfg.report.sections;
  const block = (title, lines) => `${title}:\n\n${lines.join('\n')}`;
  return [cfg.report.greeting.trim() ? cfg.report.greeting : null, block(s.yesterday, yesterday), block(s.today, today), block(s.blocker, blocker)].filter((b) => b !== null).join('\n\n');
}

export function formatReport({ yesterday, today }, cfg) {
  const lines = { yesterday: itemLines(yesterday, cfg), today: itemLines(today, cfg), blocker: [bullet(cfg.report.blocker, cfg)] };
  return { lines, text: composeMessage(lines, cfg), nothingToReport: yesterday.length === 0 && today.length === 0 };
}
