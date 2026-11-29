'use strict';

const gymAudio = (() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const beats = new Map();
  const pitches = {count: [392], hit: [138, 523], miss: [170], win: [440, 554, 659], click: [294]};
  let context;
  let mixer;
  let source;
  let request = 0;
  let scene = 'room';
  let cabinBuffer;

  function stop() {
    request++;
    source?.stop();
    source = undefined;
  }

  function connect(buffer, delay, offset, level) {
    source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = level;
    source.connect(gain).connect(mixer.music);
    source.onended = () => gain.disconnect();
    source.start(context.currentTime + delay, offset);
  }

  function syncCabin() {
    if (!context || !balikSound.isPageActive() || scene !== 'cabin' || source) return;
    cabinBuffer ??= fetch('../audio/music.mp3')
      .then(response => {
        if (!response.ok) throw Error('Cabin music unavailable');
        return response.arrayBuffer();
      })
      .then(buffer => context.decodeAudioData(buffer))
      .catch(() => { cabinBuffer = undefined; });
    cabinBuffer.then(buffer => {
      if (buffer && scene === 'cabin' && balikSound.isPageActive() && !source) connect(buffer, 0, 0, .28);
    });
  }

  function unlock() {
    if (!AudioEngine || !balikSound.isPageActive()) return;
    if (!context) {
      try { context = new AudioEngine(); } catch { return; }
      mixer = balikSound.createMixer(context, stop, unlock);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    syncCabin();
  }

  function workoutTrack(bpm) {
    if (beats.has(bpm)) return beats.get(bpm);
    const rate = context.sampleRate;
    const beat = 60 / bpm;
    const buffer = context.createBuffer(1, Math.round(beat * 16 * rate), rate);
    const data = buffer.getChannelData(0);
    const notes = [45, 45, 52, 55, 48, 48, 55, 57, 43, 43, 50, 53, 40, 40, 47, 44];
    let seed = 21;
    const noise = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    };
    function write(at, duration, wave) {
      const start = Math.round(at * beat * rate);
      const count = Math.min(Math.round(duration * rate), data.length - start);
      for (let i = 0; i < count; i++) {
        const t = i / rate;
        const edge = Math.min(1, t / .003, (count - i) / (rate * .01));
        data[start + i] += wave(t) * edge;
      }
    }
    for (const [i, note] of notes.entries()) {
      write(i, .17, t => .54 * Math.sin(2 * Math.PI * (48 * t + 4 * (1 - Math.exp(-27 * t)))) * Math.exp(-t * 24));
      write(i + .5, .07, t => .13 * noise() * Math.exp(-t * 65));
      if (i % 2 === 1) write(i, .12, t => .26 * noise() * Math.exp(-t * 26));
      const frequency = 440 * 2 ** ((note - 69) / 12);
      write(i, .31, t => {
        const phase = 2 * Math.PI * frequency * t;
        return (.23 * Math.sin(phase) + .1 * Math.sin(2 * phase)) * Math.exp(-t * 8);
      });
    }
    beats.set(bpm, buffer);
    return buffer;
  }

  function play(bpm, startAt) {
    unlock();
    if (!context || scene !== 'room') return;
    stop();
    const ticket = request;
    const track = workoutTrack(bpm);
    const ready = context.state === 'running' ? Promise.resolve() : context.resume();
    ready.then(() => {
      if (ticket !== request || scene !== 'room' || !balikSound.isPageActive()) return;
      const until = (startAt - performance.now()) / 1000;
      connect(track, Math.max(0, until), Math.max(0, -until) % track.duration, .54);
    }).catch(() => {});
  }

  function cue(type) {
    if (!context || !balikSound.isPageActive()) return;
    for (const [i, frequency] of pitches[type].entries()) {
      const wave = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime + i * .06;
      wave.type = type === 'hit' && i === 0 ? 'triangle' : 'sine';
      wave.frequency.value = frequency;
      gain.gain.setValueAtTime(.002, now);
      gain.gain.exponentialRampToValueAtTime(i === 0 ? .17 : .08, now + .008);
      gain.gain.exponentialRampToValueAtTime(.001, now + .13);
      wave.connect(gain).connect(mixer.effects);
      wave.onended = () => { wave.disconnect(); gain.disconnect(); };
      wave.start(now);
      wave.stop(now + .14);
    }
  }

  document.addEventListener('click', unlock, true);
  document.addEventListener('keydown', unlock, true);
  document.addEventListener('balik:elevator-audio', ({detail}) => {
    if (detail === scene) return;
    scene = detail;
    stop();
    syncCabin();
  });
  balikSound.bindSpeaker(document.querySelector('#sound-toggle'));

  return {play, stop, cue};
})();
