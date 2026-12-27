export const dueAt = study => study.finishedAt + 24 * 60 * 60 * 1000;

export function phase(study, now) {
  if (study.scores) return 'complete';
  if (study.recall) return 'review';
  if (now >= dueAt(study)) return 'recall';
  return study.immediate ? 'waiting' : 'immediate';
}

export function submit(study, step, data, now) {
  if (phase(study, now) !== step) throw new Error('stepExpired');
  function answer(name) {
    const value = data.get(name)?.trim();
    if (!value) throw new Error('blankAnswer');
    return value;
  }
  function mark(name, max) {
    const value = answer(name);
    if (!/^[0-3]$/.test(value) || Number(value) > max) throw new Error('invalidScore');
    return Number(value);
  }
  switch (step) {
    case 'immediate': {
      const reference = (data.get('reference') || '').split('\n').map(line => line.trim()).filter(Boolean);
      if (reference.length && reference.length !== 3) {
        throw new Error('invalidGuide');
      }
      return { ...study, immediate: { literal: answer('literal'), inference: answer('inference'), reference, at: now } };
    }
    case 'recall':
      return { ...study, recall: { ideas: answer('ideas'), at: now } };
    case 'review':
      return { ...study, scores: {
        literal: study.immediate ? mark('literal', 1) : null,
        inference: study.immediate ? mark('inference', 1) : null,
        recall: mark('recall', 3)
      } };
    default:
      throw new Error('stepExpired');
  }
}
