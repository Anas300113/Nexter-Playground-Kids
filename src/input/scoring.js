export class BowlingScorecard {
  constructor() {
    this.frames = [];
  }
  roll(pins) {
    const value = Math.max(0, Math.min(10, Math.round(pins)));
    let frame = this.frames.at(-1);
    if (!frame || frame.complete) {
      frame = { rolls: [], complete: false };
      this.frames.push(frame);
    }
    frame.rolls.push(value);
    const index = this.frames.length - 1;
    if (index === 9) {
      frame.complete = frame.rolls.length === 3 ||
        (frame.rolls.length === 2 && frame.rolls[0] + frame.rolls[1] < 10);
    } else if (frame.rolls.length === 2 || frame.rolls[0] === 10) {
      frame.complete = true;
    }
  }
  score() {
    const rolls = [];
    for (let i = 0; i < 9; i++) {
      const frame = this.frames[i];
      if (frame) frame.rolls.forEach((roll) => rolls.push(roll));
    }
    const tenth = this.frames[9];
    if (tenth) tenth.rolls.forEach((roll) => rolls.push(roll));
    let total = 0;
    let rollIndex = 0;
    for (let frameIndex = 0; frameIndex < 10; frameIndex++) {
      if (rollIndex >= rolls.length) break;
      if (rolls[rollIndex] === 10) {
        total += 10 + (rolls[rollIndex + 1] || 0) + (rolls[rollIndex + 2] || 0);
        rollIndex++;
      } else if ((rolls[rollIndex] || 0) + (rolls[rollIndex + 1] || 0) === 10) {
        total += 10 + (rolls[rollIndex + 2] || 0);
        rollIndex += 2;
      } else {
        total += (rolls[rollIndex] || 0) + (rolls[rollIndex + 1] || 0);
        rollIndex += 2;
      }
    }
    return total;
  }
}
