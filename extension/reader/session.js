export class Session {
  #run;

  constructor(settings) {
    this.settings = { ...settings };
  }

  play(now) {
    this.#run ??= { started: now, initialSettings: { ...this.settings }, changes: [] };
  }

  change(key, value, index, now) {
    if (this.settings[key] === value) return false;
    this.settings[key] = value;
    if (this.#run) {
      const { started, changes } = this.#run;
      changes.push({ atMs: now - started, word: index + 1, key, value });
    }
    return true;
  }

  finish(summary) {
    const { initialSettings, changes } = this.#run;
    this.#run = null;
    const finalSettings = { ...this.settings };
    return { ...summary, finalWpm: finalSettings.wpm, effort: null, initialSettings, finalSettings, changes };
  }
}
