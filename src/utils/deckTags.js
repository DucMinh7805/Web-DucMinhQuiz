const yearPattern = /^20\d{2}$/;
const numberedDeckPattern = /^(?:đề|de)\s*\d+/i;

function normalizeTag(rawTag) {
  const value = String(rawTag || '').trim();
  if (!value || numberedDeckPattern.test(value)) return [];

  const sourceYear = /^VTTU_(20\d{2})$/i.exec(value);
  if (sourceYear) {
    return [
      { id: 'source:vttu', label: 'VTTU', kind: 'source' },
      { id: `year:${sourceYear[1]}`, label: sourceYear[1], kind: 'year' }
    ];
  }
  if (yearPattern.test(value)) return [{ id: `year:${value}`, label: value, kind: 'year' }];
  if (value.toLocaleLowerCase('vi') === 'đề theo sách') {
    return [{ id: 'type:de-theo-sach', label: 'Đề theo sách', kind: 'type' }];
  }
  return [{ id: `other:${value.toLocaleLowerCase('vi')}`, label: value, kind: 'other' }];
}

export function getDeckTags(deck) {
  const rawTags = [
    ...(Array.isArray(deck?.tags) ? deck.tags : typeof deck?.tags === 'string' ? deck.tags.split(/[,;|]/) : []),
    ...(typeof deck?.tag === 'string' ? deck.tag.split(/[,;|]/) : [])
  ];
  const tags = new Map();
  rawTags.flatMap(normalizeTag).forEach(tag => tags.set(tag.id, tag));
  const order = { year: 0, source: 1, type: 2, other: 3 };
  return [...tags.values()].sort((a, b) => order[a.kind] - order[b.kind] || a.label.localeCompare(b.label, 'vi'));
}
