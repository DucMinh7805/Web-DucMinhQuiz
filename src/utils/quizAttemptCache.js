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
