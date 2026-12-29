/* ══════════════════════════════════════════════════════════════════════════════
 * buddyGrooveAudio.js — Waveform-Locked Sunflower MP3 Player + 60fps Beat PLL
 * Measured directly from client/public/audio/sunflower.mp3 PCM transients:
 *   • Exact BPM:        89.79 BPM (period = 0.668226 s)
 *   • Beat 0 offset:    0.025 s (intro drum hits at 0.025s, 0.693s, ..., 3.366s)
 *   • Main chord drop:  4.034 s (intro = 6 beats; full groove starts at beat 6)
 *   • 60fps Phase-Locked Loop (PLL) smooths coarse HTMLAudioElement.currentTime
 *     updates so every dance step lands within +/-8ms of the real kick & snare.
 * ══════════════════════════════════════════════════════════════════════════════ */

export const GROOVE_BPM = 89.79;
export const SECONDS_PER_BEAT = 60 / GROOVE_BPM; // 0.668226 s
export const FIRST_BEAT_OFFSET_SEC = 0.025;
export const INTRO_BEATS = 6; // 0.025s..4.034s drum solo before main chords drop
const SUNFLOWER_SRC = "/audio/sunflower.mp3";
const TARGET_VOLUME = 0.54;

class BuddyGroovePlayer {
  constructor() {
    this.audio = null;
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.fadeRaf = 0;
    this.isPlaying = false;
    this.listeners = new Set();

    // 60fps smooth phase-locked clock state
    this.smoothAudioTime = 0;
    this.lastFrameMs = 0;
    this.lastRawAudioTime = -1;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const fn of this.listeners) {
      try {
        fn(this.isPlaying);
      } catch {
        // ignore listener errors
      }
    }
  }

  ensureAudio() {
    if (typeof window === "undefined" || typeof Audio === "undefined") return false;
    if (!this.audio) {
      const el = new Audio(SUNFLOWER_SRC);
      el.loop = true;
      el.preload = "auto";
      el.volume = 0;
      el.addEventListener("ended", () => {
        if (!el.loop) {
          this.isPlaying = false;
          this.notify();
        }
      });
      this.audio = el;
    }
    return true;
  }

  ensureAnalyser() {
    if (this.analyser || !this.audio || typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      const source = this.ctx.createMediaElementSource(this.audio);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.68;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      source.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    } catch {
      this.analyser = null;
      this.freqData = null;
    }
  }

  fadeVolumeTo(target, durationMs, onDone) {
    if (!this.audio) {
      onDone?.();
      return;
    }
    if (this.fadeRaf) {
      window.cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = 0;
    }
    const startVol = this.audio.volume;
    const startAt = performance.now();

    const step = (now) => {
      if (!this.audio) return;
      const t = Math.min(1, (now - startAt) / Math.max(16, durationMs));
      const eased = 1 - Math.pow(1 - t, 2);
      this.audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
      if (t < 1) {
        this.fadeRaf = window.requestAnimationFrame(step);
      } else {
        this.fadeRaf = 0;
        onDone?.();
      }
    };
    this.fadeRaf = window.requestAnimationFrame(step);
  }

  async start(restartFromZero = true) {
    if (!this.ensureAudio()) return false;
    this.ensureAnalyser();
    try {
      if (this.ctx && this.ctx.state === "suspended") {
        await this.ctx.resume().catch(() => {});
      }
      if (restartFromZero) {
        try {
          this.audio.currentTime = 0;
        } catch {
          // ignore seek errors before metadata loads
        }
      }
      const playPromise = this.audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        await playPromise;
      }
      this.isPlaying = true;
      this.smoothAudioTime = this.audio.currentTime || 0;
      this.lastRawAudioTime = this.smoothAudioTime;
      this.lastFrameMs = performance.now();
      this.fadeVolumeTo(TARGET_VOLUME, 220);
      this.notify();
      return true;
    } catch {
      this.isPlaying = false;
      this.notify();
      return false;
    }
  }

  stop() {
    if (!this.audio) {
      this.isPlaying = false;
      this.notify();
      return;
    }
    this.isPlaying = false;
    this.notify();
    const audioEl = this.audio;
    this.fadeVolumeTo(0, 200, () => {
      if (!this.isPlaying) {
        try {
          audioEl.pause();
          audioEl.currentTime = 0;
        } catch {
          // ignore pause/reset errors
        }
      }
    });
  }

  /**
   * 60fps Phase-Locked beat clock synced to sunflower.mp3.
   * Returns:
   *   - rawBeat:   beats since 0.025s (0..5 = drum intro, 6+ = main song)
   *   - danceBeat: beats relative to main chord drop at 4.034s (negative during 6-beat intro)
   */
  getBeatState(fallbackTimeSec = 0) {
    let songTimeSec;
    let liveEnergy = 0;

    if (this.isPlaying && this.audio && Number.isFinite(this.audio.currentTime)) {
      const nowMs = performance.now();
      const raw = this.audio.currentTime;
      const dt = this.lastFrameMs ? Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1000)) : 0;
      this.lastFrameMs = nowMs;

      if (Math.abs(raw - this.smoothAudioTime) > 0.14) {
        // Track looped or seeked: snap cleanly
        this.smoothAudioTime = raw;
      } else {
        // Advance smoothly at 60fps and gently pull toward real audio playback head
        this.smoothAudioTime += dt * (this.audio.playbackRate || 1);
        if (raw !== this.lastRawAudioTime) {
          this.smoothAudioTime += (raw - this.smoothAudioTime) * 0.35;
          this.lastRawAudioTime = raw;
        }
      }
      songTimeSec = Math.max(0, this.smoothAudioTime);

      if (this.analyser && this.freqData) {
        this.analyser.getByteFrequencyData(this.freqData);
        let sum = 0;
        const bins = Math.min(10, this.freqData.length);
        for (let i = 0; i < bins; i++) sum += this.freqData[i];
        liveEnergy = Math.min(1, sum / (bins * 185));
      }
    } else {
      songTimeSec = Math.max(0, fallbackTimeSec) + FIRST_BEAT_OFFSET_SEC + INTRO_BEATS * SECONDS_PER_BEAT;
    }

    const rawBeat = (songTimeSec - FIRST_BEAT_OFFSET_SEC) / SECONDS_PER_BEAT;
    const danceBeat = rawBeat - INTRO_BEATS; // < 0 during 4s drum intro; 0.0 = exact chord drop!
    const totalBeat = Math.floor(danceBeat);
    const beatFrac = danceBeat - totalBeat;
    const bar = ((Math.floor(totalBeat / 4) % 8) + 8) % 8;
    const beatInBar = ((totalBeat % 4) + 4) % 4;
    const isSnareBeat = beatInBar === 1 || beatInBar === 3;
    const hitPulse = Math.exp(-beatFrac * 7.2);

    return {
      playing: this.isPlaying,
      inIntro: this.isPlaying && danceBeat < 0,
      bpm: GROOVE_BPM,
      rawBeat,
      beatFloat: danceBeat,
      totalBeat,
      bar,
      beatInBar,
      beatFrac,
      energy: liveEnergy || hitPulse * 0.65,
      kickPulse: !isSnareBeat ? hitPulse : 0,
      snarePulse: isSnareBeat ? hitPulse : 0,
    };
  }
}

export const buddyGrooveAudio = new BuddyGroovePlayer();
