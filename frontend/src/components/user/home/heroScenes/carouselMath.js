// Carousel Math: pure index helpers (no Three.js dependency, safe to import eagerly)

export function wrapOffset(index, currentPos, total) {
  let diff = (((index - currentPos) % total) + total) % total;
  if (diff > total / 2) diff -= total;
  return diff;
}

export function computeShortestStepDiff(targetIndex, currentStep, count) {
  const currentMod = ((currentStep % count) + count) % count;
  let diff = targetIndex - currentMod;
  if (diff > count / 2) diff -= count;
  if (diff < -count / 2) diff += count;
  return diff;
}
