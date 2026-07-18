const fromCodes = (...codes) => String.fromCharCode(...codes);

const DIRECT_REPLACEMENTS = [
  [fromCodes(0x00e2, 0x20ac, 0x201d), '-'],
  [fromCodes(0x00e2, 0x20ac, 0x201c), '-'],
  [fromCodes(0x00e2, 0x20ac, 0x02dc), "'"],
  [fromCodes(0x00e2, 0x20ac, 0x2122), "'"],
  [fromCodes(0x00e2, 0x20ac, 0x0153), '"'],
  [fromCodes(0x00e2, 0x20ac, 0x009d), '"'],
  [fromCodes(0x00e2, 0x20ac, 0x00a2), '-'],
  [fromCodes(0x00e2, 0x20ac, 0x00a6), '...'],
  [fromCodes(0x00e2, 0x2020, 0x2019), '->'],
  [fromCodes(0x00e2, 0x0153, 0x201c), ''],
  [fromCodes(0x00e2, 0x02dc, 0x2026), ''],
  [fromCodes(0x00c2, 0x00b7), '-'],
  [fromCodes(0x00c2), ''],
  [fromCodes(0x00c3, 0x2014), 'x'],
  [fromCodes(0x00c3, 0x00b1), 'n'],
];

const MOJIBAKE_PATTERNS = [
  new RegExp(`${fromCodes(0x00c3, 0x0192)}[^\\s.,!?;:)\\]}]*`, 'g'),
  new RegExp(`${fromCodes(0x00c3, 0x00a2)}[^\\s.,!?;:)\\]}]*`, 'g'),
  new RegExp(`${fromCodes(0x00c3, 0x00b0)}[^\\s.,!?;:)\\]}]*`, 'g'),
  new RegExp(`${fromCodes(0x00c3, 0x2026)}[^\\s.,!?;:)\\]}]*`, 'g'),
  new RegExp(`${fromCodes(0x00c3, 0x2039)}[^\\s.,!?;:)\\]}]*`, 'g'),
  new RegExp(`${fromCodes(0x00c3, 0x201a)}[^\\s.,!?;:)\\]}]*`, 'g'),
  new RegExp(`${fromCodes(0x00e2)}[^\\s.,!?;:)\\]}]*`, 'g'),
  new RegExp(`${fromCodes(0x00f0)}[^\\s.,!?;:)\\]}]*`, 'g'),
  new RegExp(fromCodes(0x00ef, 0x00bb, 0x00bf), 'g'),
  /\uFFFD+/g,
];

export function cleanText(value) {
  if (value == null) return value;

  let text = String(value);

  for (const [bad, good] of DIRECT_REPLACEMENTS) {
    text = text.split(bad).join(good);
  }

  for (const pattern of MOJIBAKE_PATTERNS) {
    text = text.replace(pattern, '');
  }

  return text
    .replace(/\s+\?\?(?=\s|$|[.,!?])/g, '')
    .replace(/\s+\?(?=\s+[A-Z])/g, '.')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
