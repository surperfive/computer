/**
 * Procedural Web Audio synthesizer for authentic 1985 mechanical keyboard
 * buckling-spring clicks, floppy drive latches, rotary knobs, and PSU rocker clunks.
 * Pure client-side synthesis with zero external audio files.
 */

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playKeyClick(isLargeKey = false) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Buckling-spring high transient ping
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = isLargeKey ? 680 : 1120;
    osc.frequency.setValueAtTime(baseFreq * 1.65, now);
    osc.frequency.exponentialRampToValueAtTime(isLargeKey ? 170 : 280, now + 0.028);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);

    // Subtle keycap bottom-out thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(isLargeKey ? 145 : 210, now + 0.004);
    thump.frequency.exponentialRampToValueAtTime(65, now + 0.036);
    thumpGain.gain.setValueAtTime(0.09, now + 0.004);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now + 0.004);
    thump.stop(now + 0.042);
  } catch {
    // Audio unavailable or blocked by browser autoplay policy
  }
}

export function playHeavySwitch(on: boolean) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 240 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 95 : 68, now + 0.055);

    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  } catch {
    // Ignore audio errors
  }
}

export function playFloppyLatch(mounted: boolean) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(mounted ? 320 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(mounted ? 110 : 180, now + 0.065);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);

    if (mounted) {
      // Brief floppy stepper seek rattle
      for (let i = 0; i < 3; i++) {
        const t = now + 0.09 + i * 0.055;
        const seek = ctx.createOscillator();
        const sg = ctx.createGain();
        seek.type = 'triangle';
        seek.frequency.setValueAtTime(190 + i * 35, t);
        sg.gain.setValueAtTime(0.06, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
        seek.connect(sg);
        sg.connect(ctx.destination);
        seek.start(t);
        seek.stop(t + 0.04);
      }
    }
  } catch {
    // Ignore audio errors
  }
}

export function playKnobTick() {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.02);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.026);
  } catch {
    // Ignore audio errors
  }
}

export function playDiskLaunch(mounted: boolean) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Solenoid latch clunk
    const clunk = ctx.createOscillator();
    const cg = ctx.createGain();
    clunk.type = 'square';
    clunk.frequency.setValueAtTime(mounted ? 210 : 340, now);
    clunk.frequency.exponentialRampToValueAtTime(mounted ? 78 : 135, now + 0.065);
    cg.gain.setValueAtTime(0.12, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    clunk.connect(cg);
    cg.connect(ctx.destination);
    clunk.start(now);
    clunk.stop(now + 0.075);

    if (mounted) {
      // Vintage disk pack spin-up & head-seek confirmation chirp
      const spin = ctx.createOscillator();
      const sg = ctx.createGain();
      spin.type = 'triangle';
      spin.frequency.setValueAtTime(160, now + 0.06);
      spin.frequency.exponentialRampToValueAtTime(420, now + 0.24);
      sg.gain.setValueAtTime(0.001, now + 0.06);
      sg.gain.linearRampToValueAtTime(0.06, now + 0.14);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      spin.connect(sg);
      sg.connect(ctx.destination);
      spin.start(now + 0.06);
      spin.stop(now + 0.27);
    }
  } catch {
    // Ignore audio errors
  }
}
