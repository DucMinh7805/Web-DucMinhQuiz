function normalizeReference(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function referencesForDeck(deck) {
  const path = String(deck?.path || '');
  return [deck?.id, deck?._id, path, path.split('/').filter(Boolean).at(-1), path.replaceAll('/', '-'), path.replaceAll('/', '_')]
    .map(normalizeReference)
    .filter(Boolean);
}

export function findCatalogSubject(manifest, subjectRef) {
  const reference = normalizeReference(subjectRef);
  if (!reference || !Array.isArray(manifest?.subjects)) return null;
  return manifest.subjects.find((subject) => [subject.id, subject.code, subject._id]
    .map(normalizeReference)
    .includes(reference)) || null;
}

export function getCatalogSubjectName(manifest, subjectRef) {
  return findCatalogSubject(manifest, subjectRef)?.name || 'Môn học';
}

export function findCatalogDeck(manifest, subjectRef, deckRef, fullPath = '') {
  const subject = findCatalogSubject(manifest, subjectRef);
  if (!subject || !Array.isArray(subject.decks)) return null;
  const requested = [deckRef, fullPath, `${subjectRef}/${deckRef}`, `${subjectRef}-${deckRef}`, `${subjectRef}_${deckRef}`]
    .map(normalizeReference)
    .filter(Boolean);
  return subject.decks.find((deck) => {
    const references = referencesForDeck(deck);
    return requested.some((reference) => references.includes(reference));
  }) || null;
}

export function getCatalogDeckName(manifest, subjectRef, deckRef, fullPath = '') {
  const deck = findCatalogDeck(manifest, subjectRef, deckRef, fullPath);
  return deck?.name || deck?.title || 'Đề ôn tập';
}
