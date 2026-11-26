import assert from 'node:assert/strict';
import { getSessionDeckPaths, mergeSessionQuestions, questionResumeSignature } from '../src/utils/quizSession.js';
import { getAttemptCacheKey, readAttemptCache, writeAttemptCache, clearAttemptCache } from '../src/utils/quizAttemptCache.js';

const memoryStore = () => {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
};
globalThis.window = { localStorage: memoryStore(), sessionStorage: memoryStore() };
const paths = getSessionDeckPaths('english/b', '?deck=english%2Fa&deck=english%2Fb');
assert.deepEqual(paths, ['english/a', 'english/b']);
assert.deepEqual(paths, getSessionDeckPaths('english/a', '?deck=english%2Fb'));
assert.throws(() => getSessionDeckPaths('english/a', '?deck=biology%2Fb'));
assert.throws(() => getSessionDeckPaths('english/a', '?deck=english'));
assert.throws(() => getSessionDeckPaths('english/a', Array.from({ length: 201 }, (_, i) => 'deck=english/' + i).join('&')));
assert.deepEqual(mergeSessionQuestions([[{ id: 'one' }], [{ id: 'one' }, { id: 'two' }]]), [{ id: 'one' }, { id: 'two' }]);
assert.notEqual(questionResumeSignature({ id: 'one', answer: 'a' }), questionResumeSignature({ id: 'one', answer: 'b' }));

const config = { userKey: 'user', deckPath: paths.join('|'), mode: 'exam', shuffle: true, limit: 'full' };
const key = getAttemptCacheKey(config);
const draft = {
  attemptId: 'attempt_123', questionIds: ['two', 'one'], currentIndex: 1,
  answers: { 0: 'A' }, draftAnswers: { 1: 'unfinished' }, flagged: { 1: true },
  shuffledOptionsList: [['A', 'B'], ['B', 'A']], deadlineAt: Date.now() + 60000
};
writeAttemptCache(key, draft);
const olderLocal = JSON.parse(window.localStorage.getItem(key));
window.sessionStorage.setItem(key, JSON.stringify({ ...olderLocal, currentIndex: 0, savedAt: olderLocal.savedAt + 1 }));
assert.equal(readAttemptCache(key).currentIndex, 0, 'Restore the newest saved position across both stores');
window.sessionStorage = memoryStore(); // New tab / browser session.
const restored = readAttemptCache(key);
for (const field of Object.keys(draft)) assert.deepEqual(restored[field], draft[field]);
assert.equal(readAttemptCache(getAttemptCacheKey({ ...config, userKey: 'another' })), null);
assert.equal(readAttemptCache(getAttemptCacheKey({ ...config, mode: 'tutor' })), null);
assert.equal(readAttemptCache(getAttemptCacheKey({ ...config, deckPath: 'english/a' })), null);
clearAttemptCache(key);
assert.equal(readAttemptCache(key), null);
window.sessionStorage.setItem(key, JSON.stringify({ ...draft, version: 1 }));
assert.equal(readAttemptCache(key).currentIndex, 1); // Existing drafts remain readable.
Object.defineProperty(window, 'localStorage', { get() { throw new Error('Blocked'); } });
writeAttemptCache(key, draft);
assert.equal(readAttemptCache(key).attemptId, draft.attemptId);
clearAttemptCache(key);
assert.equal(readAttemptCache(key), null);
Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('Blocked'); } });
assert.equal(writeAttemptCache(key, draft), false, 'Exit must not claim to save when browser storage is unavailable');
console.log('Quiz session selection, isolation, restoration, drafts, timer and blocked storage passed.');
