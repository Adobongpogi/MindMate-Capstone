const REPLACEMENTS = [
  ['\u00f0\u0178\u017d\u00a5', '\u{1F3A5}'],
  ['\u00f0\u0178\u008c\u017e', '\u{1F31E}'],
  ['\u00f0\u0178\u008c\u0178', '\u{1F31E}'],
  ['\u00f0\u0178\u0092\u00aa', '\u{1F4AA}'],
  ['\u00f0\u0178\u0092\u0161', '\u2764\uFE0F'],
  ['\u00f0\u0178\u0092\u201d', '\u2764\uFE0F'],
  ['\u00f0\u0178\u008c\u00bf', '\u{1F33F}'],
  ['\u00f0\u0178\u02dc\u0160', '\u{1F60A}'],
  ['\u00f0\u0178\u201c\u0161', '\u{1F4DA}'],
  ['\u00f0\u0178\u017d\u00af', '\u{1F3AF}'],
  ['\u00f0\u0178\u201c\u009d', '\u{1F4DA}'],
  ['\u00f0\u0178\u2122\u008f', '\u2764\uFE0F'],
  ['\u00e2\u20ac\u201d', ''],
  ['\u00e2\u20ac\u201c', ''],
  ['\u00e2\u20ac\u02dc', "'"],
  ['\u00e2\u20ac\u2122', "'"],
  ['\u00e2\u20ac\u0153', '"'],
  ['\u00e2\u20ac\u009d', '"'],
  ['\u00e2\u20ac\u00a2', ''],
  ['\u00e2\u20ac\u00a6', ''],
  ['\u00e2\u2020\u2019', ''],
  ['\u00e2\u0153\u2026', ''],
  ['\u00e2\u02dc\u2026', ''],
];

export function cleanText(value) {
  if (value == null) return value;
  let text = String(value);
  for (const [bad, good] of REPLACEMENTS) {
    text = text.split(bad).join(good);
  }
  return text
    .replace(/\u00f0\u0178[\s\S]?/g, '')
    .replace(/\u00e2\u20ac[\s\S]?/g, '')
    .replace(/\u00e2[\s\S]?/g, '');
}
