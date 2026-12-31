// The ride clock advances at 4 Hz. Interpolate one measured tick behind it,
// never extrapolate distance, points or a pickup from a predicted speed.
export class FrameClock {
  private origin = 0;
  private target = 0;
  private age = 0;
  private span = 0;

  sample(value: number, seconds: number, dt: number): number {
    if (value !== this.target) {
      // One frame may straddle two updates (7.5 frames per tick at 30 Hz).
      // Account for its remaining fraction before starting the next segment.
      const remaining = this.span - this.age;
      const crossing = remaining > 0 && remaining <= dt;
      this.origin = crossing ? this.target : this.read();
      this.target = value;
      this.span = Math.min(0.35, Math.max(0, seconds));
      this.age = crossing ? -remaining : 0;
      // Seek immediately after a restored ride or a long interruption.
      if (seconds > 0.5 || value < this.origin) this.span = 0;
    }
    this.age += dt;
    return this.read();
  }

  settle(value: number): number {
    this.origin = this.target = value;
    this.age = this.span = 0;
    return value;
  }

  private read(): number {
    if (this.age >= this.span) return this.target;
    return this.origin + (this.target - this.origin) * (this.age / this.span);
  }
}
