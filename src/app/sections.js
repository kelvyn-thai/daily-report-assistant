// Where each section heading ("Yesterday:", "Today:", "Blocker:") sits in the report text, in the order given.
// A heading that is not in the text gives null. `lines` counts the non-empty lines under the heading.
export function sectionOffsets(text, headings) {
  const lines = String(text).split('\n');
  const starts = [];
  let pos = 0;
  for (const line of lines) {
    starts.push(pos);
    pos += line.length + 1;
  }
  // Each heading is looked for after the one before it, so a greeting or a repeated label cannot claim a later chip.
  // If the user reordered the sections by hand, fall back to the first match anywhere.
  let from = 0;
  const at = headings.map((h) => {
    if (!h) return -1;
    const is = (l) => l.trim() === `${h}:`;
    const after = lines.findIndex((l, i) => i >= from && is(l));
    const i = after >= 0 ? after : lines.findIndex(is);
    if (i >= 0) from = i + 1;
    return i;
  });
  return at.map((i) => {
    if (i < 0) return null;
    const next = Math.min(lines.length, ...at.filter((j) => j > i));
    const start = starts[i] + lines[i].indexOf(lines[i].trim());
    return { line: i, start, end: start + lines[i].trim().length, lines: lines.slice(i + 1, next).filter((l) => l.trim()).length };
  });
}

// The one state shown on the editor's chip. "submitted" only holds for the exact text, date and channel that were posted.
export function reportState({ generating, text, generatedText, posted, reportDate, channelId }) {
  if (generating) return 'generating';
  if (text.trim() === '') return 'empty';
  if (posted && posted.text === text && posted.date === reportDate && posted.channelId === channelId) return 'submitted';
  return generatedText !== '' && text !== generatedText ? 'edited' : 'draft';
}
