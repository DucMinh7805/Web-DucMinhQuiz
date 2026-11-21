import assert from 'node:assert/strict';
import { getSessionDeckPaths, getSessionWeights, sampleMergedQuestions } from '../src/utils/quizSession.js';
import { getAttemptCacheKey } from '../src/utils/quizAttemptCache.js';

const paths = ['english/a', 'english/b', 'english/c'];
const make = counts => counts.flatMap((count, index) => Array.from({ length: count }, (_, number) => ({ id: `${index}-${number}`, deckPath: paths[index] })));
const seed = value => () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
const run = (questions, options = {}) => sampleMergedQuestions(questions, { paths, random: seed(42), ...options });
const counts = questions => paths.map(path => questions.filter(question => question.deckPath === path).length);
const source = make([300, 300, 300]);
const full = run(source);
assert.equal(full.length, 150);
assert.deepEqual(counts(full), [50, 50, 50]);
assert.equal(new Set(full.map(question => question.id)).size, 150);
assert.deepEqual(counts(run(source, { limit: '60' })), [20, 20, 20]);
assert.equal(run(source, { limit: '30' }).length, 60); // Old merged URLs use the new cap.
const weighted = run(source, { limit: '60', weights: { [paths[0]]: 50, [paths[1]]: 30, [paths[2]]: 20 } });
assert.deepEqual(counts(weighted), [30, 18, 12]);
assert.deepEqual(counts(run(make([2, 300, 300]), { limit: '60' })), [2, 29, 29]);
assert.equal(run(make([2, 3, 4])).length, 9);
assert.deepEqual(counts(run(source, { weights: { [paths[0]]: 100, [paths[1]]: 0, [paths[2]]: 0 } })), [150, 0, 0]);
assert.deepEqual(counts(run(make([1, 300, 300]), { weights: { [paths[0]]: 98, [paths[1]]: 1, [paths[2]]: 1 } })), [1, 75, 74]);
assert.notDeepEqual(full.map(question => question.id), run(source, { random: seed(7) }).map(question => question.id));
const ordered = run(source, { shuffle: false });
assert.deepEqual(ordered, [...ordered].sort((a, b) => source.indexOf(a) - source.indexOf(b)));
assert.equal(run([...source, ...source]).length, 150);
assert.equal(new Set(run([...source, ...source]).map(question => question.id)).size, 150);

const weightsSearch = '?weights=' + encodeURIComponent(JSON.stringify({ [paths[0]]: 50, [paths[1]]: 30, [paths[2]]: 20 }));
assert.deepEqual(Object.values(getSessionWeights(paths, weightsSearch)), [50, 30, 20]);
assert.deepEqual(Object.values(getSessionWeights(paths, '')), [1, 1, 1]);
for (const value of ['null', '{', '[]', '{"english/a":100}', JSON.stringify({ [paths[0]]: -1, [paths[1]]: 51, [paths[2]]: 50 })]) {
  assert.throws(() => getSessionWeights(paths, '?weights=' + encodeURIComponent(value)));
}
assert.equal(getSessionDeckPaths(paths[0], '?deck=english/b&deck=english/c' + weightsSearch.replace('?', '&')).length, 3);
const config = { userKey: 'test', deckPath: paths.join('|'), mode: 'exam', shuffle: true };
assert.notEqual(getAttemptCacheKey({ ...config, limit: 'sample-v2:60' }), getAttemptCacheKey({ ...config, limit: 'sample-v2:150' }));
console.log('Sampling caps, equal and custom quotas, shortages, zero weights, randomness, ordering, duplicates and ratio validation passed.');
