const rand = (a, b) => a + Math.random() * (b - a);

export class Speaker {
  constructor() {
    this.talking = false;
    this.burst = 0;
    this.gain = 1;
    this.env = 0;
    this.pause = 0;
    this.left = 0;
    this.age = 0;
    this.stress = 1;
    this.syl = 0;
    this.len = 0;
    this.peak = 0;
    this.gap = 0;
  }

  speak() {
    this.pause = 0;
    this.left = 0;
    this.gap = 0;
    this.len = 0;
  }

  step(h) {
    let target = 0;
    if (this.burst > 0) this.burst -= h;
    if (this.talking || this.burst > 0) {
      if (this.pause > 0) this.pause -= h;
      else {
        if (this.left <= 0) {
          this.left = rand(1.1, 3.6);
          this.stress = rand(0.75, 1);
          this.age = 0;
          this.len = 0;
        }
        this.left -= h;
        this.age += h;
        if (this.left <= 0) this.pause = rand(0.3, 1.1);
        if (this.gap > 0) this.gap -= h;
        else {
          this.syl += h;
          if (this.syl >= this.len) {
            this.syl = 0;
            this.len = rand(0.09, 0.24);
            const trail = 1 - 0.35 * Math.min(1, this.age / 3);
            this.peak = this.stress * trail * (Math.random() < 0.3 ? rand(0.75, 1) : rand(0.28, 0.7));
            this.gap = Math.random() < 0.16 ? rand(0.1, 0.22) : Math.random() < 0.3 ? rand(0.03, 0.07) : 0;
          }
          if (this.gap <= 0) target = this.peak * Math.pow(Math.sin((Math.PI * this.syl) / this.len), 0.7);
        }
      }
    }
    target *= 0.72 + 0.28 * Math.random();
    this.env += (target - this.env) * (1 - Math.exp(-h / (target > this.env ? 0.008 : 0.07)));
    return Math.max(this.env * this.gain * (this.talking ? 1 : 0.55), 0.003 + 0.004 * Math.random());
  }
}
