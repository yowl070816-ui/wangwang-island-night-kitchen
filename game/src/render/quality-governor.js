// Trades resolution, then sea reflections, for a steady frame rate on slower laptops.

const QUALITY_STEPS = [1, 0.85, 0.7, 0.58];
const SAMPLE_FRAMES = 90;
const SLOW_FRAME = 1 / 55;

class QualityGovernor {
  constructor(onChange) {
    this.onChange = onChange;
    this.step = 0;
    this.frames = 0;
    this.elapsed = 0;
  }

  get scale() {
    return QUALITY_STEPS[this.step];
  }

  get allowsMirror() {
    return this.step < QUALITY_STEPS.length - 1;
  }

  /** Averages a window of frames; hitches such as a hidden tab are left out. */
  measure(seconds) {
    if (seconds > 0.25) return;
    this.frames += 1;
    this.elapsed += seconds;
    if (this.frames < SAMPLE_FRAMES) return;
    const average = this.elapsed / this.frames;
    this.frames = 0;
    this.elapsed = 0;
    if (average < SLOW_FRAME || this.step === QUALITY_STEPS.length - 1) return;
    this.step += 1;
    this.onChange();
  }
}
