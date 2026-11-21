export function getSessionDeckPaths(primaryPath, search) {
  const params = new URLSearchParams(search);
  const subject = primaryPath.split('/')[0];
  const paths = [...new Set([primaryPath, ...params.getAll('deck')])].sort();
  if (paths.length > 200 || paths.some(path => !/^[^/]+\/[^/]+$/.test(path) || path.split('/')[0] !== subject)) {
    throw new Error('Hãy chọn tối đa 200 đề trong cùng một môn.');
  }
  if (paths.length > 1) getSessionWeights(paths, search);
  return paths;
}

export function getSessionWeights(paths, search) {
  const raw = new URLSearchParams(search).get('weights');
  if (!raw) return Object.fromEntries(paths.map(path => [path, 1]));
  let weights;
  try { weights = JSON.parse(raw); } catch { throw new Error('Tỉ lệ câu hỏi không hợp lệ.'); }
  if (!weights || Array.isArray(weights) || typeof weights !== 'object'
    || Object.keys(weights).length !== paths.length
    || paths.some(path => !Number.isFinite(weights[path]) || weights[path] < 0 || weights[path] > 100)
    || Math.abs(paths.reduce((sum, path) => sum + weights[path], 0) - 100) > 0.000001) {
    throw new Error('Tổng tỉ lệ câu hỏi phải bằng 100%.');
  }
  return Object.fromEntries(paths.map(path => [path, weights[path]]));
}

// Allocate integer quotas, redistributing seats when a source runs out.
export function sampleMergedQuestions(questions, { paths, weights, limit = 'full', shuffle = true, random = Math.random }) {
  const unique = mergeSessionQuestions([questions]);
  const groups = paths.map(path => ({ path, weight: weights?.[path] ?? 1, questions: unique.filter(question => question.deckPath === path), count: 0 }));
  const cap = limit === 'full' ? 150 : 60;
  let remaining = Math.min(cap, groups.filter(group => group.weight > 0).reduce((sum, group) => sum + group.questions.length, 0));
  while (remaining > 0) {
    const eligible = groups.filter(group => group.weight > 0 && group.count < group.questions.length);
    if (!eligible.length) break;
    const totalWeight = eligible.reduce((sum, group) => sum + group.weight, 0);
    const quotas = eligible.map(group => ({ group, exact: remaining * group.weight / totalWeight, tie: random() }));
    for (const { group, exact } of quotas) {
      const take = Math.min(group.questions.length - group.count, Math.floor(exact));
      group.count += take;
      remaining -= take;
    }
    quotas.sort((a, b) => (b.exact % 1) - (a.exact % 1) || a.tie - b.tie);
    for (const { group } of quotas) {
      if (remaining > 0 && group.count < group.questions.length) { group.count++; remaining--; }
    }
  }
  const randomize = items => {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  };
  const selected = groups.flatMap(group => {
    const chosen = new Set(randomize(group.questions).slice(0, group.count));
    return group.questions.filter(question => chosen.has(question));
  });
  return shuffle ? randomize(selected) : selected;
}

export function mergeSessionQuestions(groups) {
  const seen = new Set();
  return groups.flat().filter(question => {
    const id = String(question.id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function questionResumeSignature(question) {
  return JSON.stringify([
    question.id, question.type, question.question, question.parsedOptions || question.options,
    question.answer, question.correctOptionIds, question.contentRevision
  ]);
}
