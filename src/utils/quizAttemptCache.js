const CACHE_PREFIX = 'medquiz_attempt_v1';

function availableStores() {
  if (typeof window === 'undefined') return [];
  const stores = [];
  for (const name of ['localStorage', 'sessionStorage']) {
    try { if (window[name]) stores.push(window[name]); } catch { /* Private browser mode. */ }
  }
  return stores;
}

export function createAttemptId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '_');
  }
  return `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function getAttemptCacheKey({ userKey, deckPath, mode, shuffle, limit }) {
  return [CACHE_PREFIX, userKey || 'guest', deckPath, mode, shuffle ? 'shuffle' : 'ordered', limit]
    .map(value => encodeURIComponent(String(value ?? '')))
    .join(':');
}

export function readAttemptCache(key) {
  let latest = null;
  for (const store of availableStores()) {
    try {
      const value = JSON.parse(store.getItem(key) || 'null');
      if (value?.version === 1 && (!latest || (Number(value.savedAt) || 0) > (Number(latest.savedAt) || 0))) {
        latest = value;
      }
    } catch { /* Try the next store. */ }
  }
  return latest;
}

export function writeAttemptCache(key, value) {
  let saved = false;
  const payload = JSON.stringify({ ...value, version: 1, savedAt: Date.now() });
  for (const store of availableStores()) {
    try {
      store.setItem(key, payload);
      saved = true;
    } catch { /* Keep the quiz usable when storage is full. */ }
  }
  return saved;
}

export function clearAttemptCache(key) {
  for (const store of availableStores()) {
    try { store.removeItem(key); } catch { /* Storage can be blocked. */ }
  }
}

function sessionFromKey(key) {
  try {
    const [prefix, userKey, rawPaths, mode, order, rawLimit] = key.split(':').map(decodeURIComponent);
    if (prefix !== CACHE_PREFIX || !rawPaths) return null;
    const paths = rawPaths.split('|');
    const subjectId = paths[0]?.split('/')[0];
    if (!subjectId || paths.some(path => !/^[^/]+\/[^/]+$/.test(path) || !path.startsWith(`${subjectId}/`))) return null;
    const params = new URLSearchParams({ mode, shuffle: order === 'shuffle' ? 'true' : 'false' });
    if (paths.length > 1) {
      const match = /^sample-v2:(60|150):(.*)$/.exec(rawLimit);
      params.set('limit', match?.[1] === '60' ? '60' : 'full');
      if (match) {
        const weights = JSON.parse(match[2]);
        if (weights && Object.values(weights).some(value => value !== 1)) params.set('weights', JSON.stringify(weights));
      }
      paths.slice(1).forEach(path => params.append('deck', path));
    } else {
      params.set('limit', rawLimit === '30' ? '30' : 'full');
    }
    return { userKey, subjectId, paths, url: `/quiz/${encodeURIComponent(paths[0])}?${params}` };
  } catch { return null; }
}

export function listSavedAttempts({ userKey, subjectId } = {}) {
  const latestByKey = new Map();
  for (const store of availableStores()) {
    try {
      for (let index = 0; index < store.length; index++) {
        const key = store.key(index);
        if (!key?.startsWith(`${CACHE_PREFIX}:`)) continue;
        const session = sessionFromKey(key);
        if (!session || (userKey && session.userKey !== userKey) || (subjectId && session.subjectId !== subjectId)) continue;
        const value = JSON.parse(store.getItem(key) || 'null');
        if (value?.version !== 1 || !Array.isArray(value.questionIds) || !value.questionIds.length) continue;
        const previous = latestByKey.get(key);
        if (!previous || (Number(value.savedAt) || 0) > (Number(previous.savedAt) || 0)) {
          latestByKey.set(key, { ...session, key, currentIndex: Number(value.currentIndex) || 0,
            totalQuestions: value.questionIds.length, savedAt: Number(value.savedAt) || 0 });
        }
      }
    } catch { /* Ignore unavailable storage. */ }
  }
  return [...latestByKey.values()].sort((a, b) => b.savedAt - a.savedAt);
}
