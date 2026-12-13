/**
 * Тёплый Web Audio синтезатор для кассеты, голосовой мелодии и звуковых эффектов.
 * Работает полностью локально без внешних аудиофайлов (но поддерживает и audioUrl).
 */
class PostcardAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.currentTrackIndex = 0;
    this.tracks = [];
    this.elapsed = 0;
    this.duration = 90;
    this.stepIndex = 0;
    this.synthStartTime = 0;
    this.synthGain = null;
    this.schedulerTimer = null;
    this.progressTimer = null;
    this.htmlAudio = null;
    this.crackleNode = null;
    this.crackleGain = null;
    this.vinylEnabled = false;
    this.volume = 0.75;
    this.hasStarted = false;
    this.onStateChange = null;
    this.voicePlaying = false;
    this.voiceTimer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime(this.volume * 0.85, this.ctx.currentTime);
    }
  }

  setVolume(val) {
    const clamped = Math.max(0, Math.min(1, Number(val)));
    this.volume = Number.isFinite(clamped) ? clamped : 0.75;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.85, this.ctx.currentTime, 0.02);
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = this.volume;
    }
    this.emit();
  }

  setTracks(tracks) {
    const previous = this.tracks[this.currentTrackIndex];
    this.tracks = tracks || [];
    const matchingIndex = previous ? this.tracks.findIndex((track) =>
      track.id === previous.id && track.audioUrl === previous.audioUrl &&
      track.preset === previous.preset && track.durationSec === previous.durationSec
    ) : -1;

    if (matchingIndex >= 0) {
      this.currentTrackIndex = matchingIndex;
    } else {
      this.resetTrackPlayback();
      this.currentTrackIndex = 0;
      this.duration = this.tracks[0]?.durationSec || 90;
      this.hasStarted = false;
    }
    this.emit();
  }

  selectTrack(index) {
    const track = this.tracks[index];
    if (!track || index === this.currentTrackIndex) return;
    this.resetTrackPlayback();
    this.currentTrackIndex = index;
    this.duration = track.durationSec || 90;
    this.emit();
  }

  getActiveMedia() {
    const url = this.tracks[this.currentTrackIndex]?.audioUrl;
    if (url && this.htmlAudio?.src === new URL(url, location.href).href) return this.htmlAudio;
    return null;
  }

  prepareMedia(track) {
    if (!this.htmlAudio) {
      const audio = new Audio();
      audio.preload = "metadata";
      audio.addEventListener("durationchange", () => {
        if (audio !== this.getActiveMedia() || !Number.isFinite(audio.duration)) return;
        this.syncPlaybackPosition();
        this.emit();
      });
      audio.addEventListener("ended", () => {
        if (this.isPlaying && audio.ended && audio === this.getActiveMedia()) this.stopAtTrackEnd();
      });
      this.htmlAudio = audio;
    }
    const audio = this.htmlAudio;
    audio.volume = this.volume;
    const url = new URL(track.audioUrl, location.href).href;
    if (audio.src !== url) {
      audio.src = url;
      audio.load();
    }
    return audio;
  }

  syncPlaybackPosition() {
    const media = this.getActiveMedia();
    if (media) {
      if (Number.isFinite(media.duration)) this.duration = media.duration;
      this.elapsed = Math.min(this.duration, media.currentTime);
    } else if (this.isPlaying && this.synthGain) {
      this.elapsed = Math.min(this.duration, Math.max(0, this.ctx.currentTime - this.synthStartTime));
    }
  }

  seek(time) {
    const track = this.tracks[this.currentTrackIndex];
    if (!track || !Number.isFinite(time)) return;
    const media = track.audioUrl ? this.prepareMedia(track) : null;
    if (Number.isFinite(media?.duration)) this.duration = media.duration;

    this.elapsed = Math.max(0, Math.min(time, this.duration));
    if (this.isPlaying && this.elapsed >= this.duration) {
      this.stopAtTrackEnd();
      return;
    }
    if (media) {
      media.currentTime = this.elapsed;
    } else if (this.isPlaying) {
      this.startSynthPlayback(track);
    }
    this.emit();
  }

  emit() {
    if (typeof this.onStateChange === "function") {
      this.onStateChange({
        isPlaying: this.isPlaying,
        hasStarted: this.hasStarted,
        currentTrackIndex: this.currentTrackIndex,
        elapsed: this.elapsed,
        duration: this.duration,
        voicePlaying: this.voicePlaying,
        vinylEnabled: this.vinylEnabled,
        volume: this.volume
      });
    }
  }

  /* ---------- Мягкие UI-эффекты ---------- */

  playTone(freq, duration = 0.14, type = "sine", gainVal = 0.12, delay = 0) {
    try {
      this.ensureContext();
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) {
      // Игнорируем до первого жеста пользователя
    }
  }

  playKeyClick(digit) {
    const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5, 587.33, 659.25];
    const idx = Number.isInteger(Number(digit)) ? Number(digit) % scale.length : 0;
    this.playTone(scale[idx], 0.1, "triangle", 0.09);
  }

  playError() {
    this.playTone(311.13, 0.16, "triangle", 0.11, 0);
    this.playTone(261.63, 0.24, "triangle", 0.11, 0.12);
  }

  playUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => this.playTone(f, 0.35, "sine", 0.11, i * 0.075));
  }

  playEnvelopeOpen() {
    const chord = [392.0, 493.88, 587.33, 739.99, 987.77];
    chord.forEach((f, i) => this.playTone(f, 0.55, "sine", 0.08, i * 0.085));
  }

  playHeartPop() {
    this.playTone(659.25, 0.12, "sine", 0.08, 0);
    this.playTone(987.77, 0.2, "sine", 0.07, 0.06);
  }

  /* ---------- Виниловый тёплый шум ---------- */

  startVinylCrackle() {
    if (!this.vinylEnabled || this.crackleNode || !this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Тихий ламповый песок + редкие микро-щёлчки
      const base = (Math.random() * 2 - 1) * 0.008;
      const pop = Math.random() < 0.0007 ? (Math.random() * 0.18 - 0.09) : 0;
      data[i] = base + pop;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.25;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();
    this.crackleNode = noise;
    this.crackleGain = gain;
  }

  stopVinylCrackle() {
    if (this.crackleNode) {
      try {
        this.crackleNode.stop();
        this.crackleNode.disconnect();
      } catch (_) {}
      this.crackleNode = null;
      this.crackleGain = null;
    }
  }

  toggleVinyl() {
    this.vinylEnabled = !this.vinylEnabled;
    if (this.isPlaying && this.vinylEnabled) {
      this.startVinylCrackle();
    } else {
      this.stopVinylCrackle();
    }
    this.emit();
  }

  /* ---------- Музыкальный синтезатор кассеты ---------- */

  playRhodesNote(freq, dur, vol = 0.09, delay = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1600, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(vol * 0.45, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.14;

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(this.synthGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.05);
    osc2.stop(now + dur + 0.05);
  }

  playMusicBoxNote(freq, dur = 0.85, vol = 0.08, delay = 0, output = this.masterGain) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const hGain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    harmonic.type = "sine";
    harmonic.frequency.setValueAtTime(freq * 3, now);
    hGain.gain.value = 0.08;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    harmonic.connect(hGain);
    hGain.connect(gain);
    gain.connect(output);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + dur + 0.03);
    harmonic.stop(now + dur + 0.03);
  }

  playAcousticPluck(freq, dur = 1.1, vol = 0.085, delay = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + dur * 0.8);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.synthGain);

    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  scheduleStep() {
    const track = this.tracks[this.currentTrackIndex];
    if (!track) return;

    const step = this.stepIndex % 16;

    if (track.preset === "lofi") {
      // Cmaj7 - Am7 - Fmaj7 - G6
      const chords = [
        [261.63, 329.63, 392.0, 493.88],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 329.63]
      ];
      const melody = [
        659.25, 0, 587.33, 523.25,
        493.88, 0, 440.0, 523.25,
        440.0, 523.25, 659.25, 0,
        587.33, 0, 493.88, 392.0
      ];
      if (step % 4 === 0) {
        const chord = chords[Math.floor(step / 4)];
        chord.forEach((n, idx) => this.playRhodesNote(n, 2.2, 0.055, idx * 0.04));
        this.playRhodesNote(chord[0] / 2, 2.3, 0.075, 0);
      }
      if (melody[step]) {
        this.playRhodesNote(melody[step], 0.9, 0.065, 0.02);
      }
    } else if (track.preset === "musicbox") {
      // Fmaj7 - Em7 - Dm7 - Cmaj7
      const arps = [
        [349.23, 440.0, 523.25, 659.25],
        [329.63, 392.0, 493.88, 587.33],
        [293.66, 349.23, 440.0, 523.25],
        [261.63, 329.63, 392.0, 523.25]
      ];
      const bar = Math.floor(step / 4);
      const pos = step % 4;
      const note = arps[bar][pos];
      this.playMusicBoxNote(note * 2, 1.1, 0.065, 0, this.synthGain);
      if (pos === 0) {
        this.playRhodesNote(arps[bar][0] / 2, 2.1, 0.05, 0);
      }
      if (pos === 2) {
        this.playMusicBoxNote(arps[bar][3] * 2, 0.9, 0.04, 0.24, this.synthGain);
      }
    } else {
      // Acoustic G - D/F# - Em7 - Cadd9
      const patterns = [
        [196.0, 293.66, 392.0, 493.88],
        [185.0, 293.66, 369.99, 440.0],
        [164.81, 246.94, 329.63, 392.0],
        [130.81, 261.63, 329.63, 392.0]
      ];
      const bar = Math.floor(step / 4);
      const pos = step % 4;
      const chord = patterns[bar];
      this.playAcousticPluck(chord[pos], 1.25, 0.065, 0);
      if (pos === 0) {
        this.playRhodesNote(chord[0], 2.1, 0.04, 0);
      }
      if (pos === 1 || pos === 3) {
        this.playAcousticPluck(chord[3] * 1.5, 0.85, 0.035, 0.22);
      }
    }

    this.stepIndex += 1;
  }

  startSynthPlayback(track) {
    this.stopSynthPlayback();
    this.synthGain = this.ctx.createGain();
    this.synthGain.connect(this.masterGain);
    this.startVinylCrackle();

    const stepMs = track.preset === "lofi" ? 620 : track.preset === "musicbox" ? 500 : 540;
    this.synthStartTime = this.ctx.currentTime - this.elapsed;
    this.stepIndex = Math.floor(this.elapsed * 1000 / stepMs);
    this.scheduleStep();
    this.schedulerTimer = setInterval(() => this.scheduleStep(), stepMs);
  }

  stopSynthPlayback() {
    clearInterval(this.schedulerTimer);
    this.schedulerTimer = null;
    this.stopVinylCrackle();
    if (this.synthGain) {
      const gain = this.synthGain;
      gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.008);
      setTimeout(() => gain.disconnect(), 50);
      this.synthGain = null;
    }
  }

  playTrack(index = this.currentTrackIndex) {
    const track = this.tracks[index];
    if (!track) return;
    this.selectTrack(index);
    this.ensureContext();
    this.stopVoiceNote();
    if (this.elapsed >= this.duration) this.elapsed = 0;

    if (track.audioUrl) {
      const media = this.prepareMedia(track);
      if (media.ended || (Number.isFinite(media.duration) && media.currentTime >= media.duration)) media.currentTime = 0;
      media.play().catch(() => {});
    } else {
      this.startSynthPlayback(track);
    }

    this.hasStarted = true;
    this.isPlaying = true;
    clearInterval(this.progressTimer);
    this.progressTimer = setInterval(() => {
      if (!this.isPlaying) return;
      this.syncPlaybackPosition();
      if (this.synthGain && this.elapsed >= this.duration) {
        this.stopAtTrackEnd();
        return;
      }
      this.emit();
    }, 250);

    this.emit();
  }

  stopAtTrackEnd() {
    this.resetTrackPlayback();
    this.emit();
  }

  pausePlayback() {
    if (this.isPlaying) this.syncPlaybackPosition();
    this.stopPlaybackOnly();
    this.isPlaying = false;
  }

  resetTrackPlayback() {
    this.pausePlayback();
    this.elapsed = 0;
    this.stepIndex = 0;
    if (this.htmlAudio) this.htmlAudio.currentTime = 0;
  }

  pause() {
    this.pausePlayback();
    this.emit();
  }

  togglePlay(index = this.currentTrackIndex) {
    if (this.isPlaying && index === this.currentTrackIndex) {
      this.pause();
    } else {
      this.playTrack(index);
    }
  }

  nextTrack() {
    if (!this.tracks.length) return;
    const next = (this.currentTrackIndex + 1) % this.tracks.length;
    if (next === this.currentTrackIndex) this.resetTrackPlayback();
    this.playTrack(next);
  }

  stopPlaybackOnly() {
    clearInterval(this.progressTimer);
    this.progressTimer = null;
    this.stopSynthPlayback();
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
  }

  /* ---------- Короткая мелодия для заметки в ящичке ---------- */

  toggleVoiceNote() {
    this.ensureContext();
    if (this.voicePlaying) {
      this.stopVoiceNote();
      this.emit();
      return;
    }
    if (this.isPlaying) {
      this.pause();
    }
    this.voicePlaying = true;
    this.emit();

    const phrase = [
      [523.25, 0],
      [659.25, 0.28],
      [783.99, 0.56],
      [1046.5, 0.88],
      [987.77, 1.32],
      [783.99, 1.65],
      [659.25, 2.02],
      [587.33, 2.38],
      [523.25, 2.8]
    ];
    phrase.forEach(([freq, delay]) => {
      this.playMusicBoxNote(freq, 0.95, 0.085, delay);
    });

    clearTimeout(this.voiceTimer);
    this.voiceTimer = setTimeout(() => {
      this.voicePlaying = false;
      this.emit();
    }, 3600);
  }

  stopVoiceNote() {
    clearTimeout(this.voiceTimer);
    this.voicePlaying = false;
  }
}

window.audioEngine = new PostcardAudioEngine();
