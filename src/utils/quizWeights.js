const SCALE = 100;
const TOTAL = 100 * SCALE;

export function equalPercentages(paths) {
  if (!paths.length) return {};
  const base = Math.floor(TOTAL / paths.length);
  const extra = TOTAL % paths.length;
  return Object.fromEntries(paths.map((path, index) => [path, (base + (index < extra ? 1 : 0)) / SCALE]));
}

// Keep the most recently edited ratios. The remaining decks share the balance.
export function rebalancePercentages(paths, weights, editedPaths, changedPath, requestedValue) {
  if (!paths.includes(changedPath)) return { weights, editedPaths };
  if (paths.length === 1) return { weights: { [changedPath]: 100 }, editedPaths: [] };

  const previousEdits = editedPaths.filter(path => paths.includes(path) && path !== changedPath);
  const nextEdits = [...previousEdits, changedPath].slice(-(paths.length - 1));
  const fixedOthers = nextEdits.filter(path => path !== changedPath);
  const fixedTotal = fixedOthers.reduce((sum, path) => sum + Math.round((Number(weights[path]) || 0) * SCALE), 0);
  const requested = Number.isFinite(Number(requestedValue)) ? Math.round(Number(requestedValue) * SCALE) : 0;
  const changed = Math.max(0, Math.min(TOTAL - fixedTotal, requested));
  const next = Object.fromEntries(fixedOthers.map(path => [path, Number(weights[path]) || 0]));
  next[changedPath] = changed / SCALE;

  const automatic = paths.filter(path => !nextEdits.includes(path));
  const remaining = TOTAL - fixedTotal - changed;
  const base = Math.floor(remaining / automatic.length);
  const extra = remaining % automatic.length;
  automatic.forEach((path, index) => { next[path] = (base + (index < extra ? 1 : 0)) / SCALE; });
  return { weights: next, editedPaths: nextEdits };
}
