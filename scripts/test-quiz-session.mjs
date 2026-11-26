import assert from 'node:assert/strict';
import { getSessionDeckPaths, mergeSessionQuestions, questionResumeSignature } from '../src/utils/quizSession.js';
import { getAttemptCacheKey, readAttemptCache, writeAttemptCache, clearAttemptCache, listSavedAttempts } from '../src/utils/quizAttemptCache.js';
import { equalPercentages, rebalancePercentages } from '../src/utils/quizWeights.js';

const memoryStore = () => {
  const values = new Map();
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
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
assert.equal(listSavedAttempts({ userKey: 'user', subjectId: 'english' })[0].currentIndex, 1);
assert.equal(listSavedAttempts({ userKey: 'another', subjectId: 'english' }).length, 0);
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
const ratioPaths = ['a', 'b', 'c'];
let ratio = { weights: equalPercentages(ratioPaths), editedPaths: [] };
ratio = rebalancePercentages(ratioPaths, ratio.weights, ratio.editedPaths, 'a', 60);
assert.deepEqual(ratio.weights, { a: 60, b: 20, c: 20 });
ratio = rebalancePercentages(ratioPaths, ratio.weights, ratio.editedPaths, 'b', 30);
assert.deepEqual(ratio.weights, { a: 60, b: 30, c: 10 });
ratio = rebalancePercentages(ratioPaths, ratio.weights, ratio.editedPaths, 'a', 90);
assert.deepEqual(ratio.weights, { a: 70, b: 30, c: 0 }, 'An edited ratio cannot exceed the unassigned balance');
ratio = rebalancePercentages(ratioPaths, ratio.weights, ratio.editedPaths, 'c', 25);
assert.deepEqual(ratio.weights, { a: 70, b: 5, c: 25 }, 'The oldest edit becomes automatic when every deck is edited');
console.log('Quiz session selection, isolation, restoration, drafts, timer and blocked storage passed.');
