'use strict';

const gymAudio = (() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const beats = new WeakMap();
  const pitches = {count: [392], hit: [138, 523], miss: [170], win: [440, 554, 659], click: [294]};
  let context;
  let mixer;
  let source;
  let transport;
  let scene = 'room';
  let cabinBuffer;

  function stop() {
    transport = undefined;
    source?.stop();
    source = undefined;
  }

  function connect(buffer, when, offset, level) {
    source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = level;
    source.connect(gain).connect(mixer.music);
    source.onended = () => gain.disconnect();
    source.start(when, offset);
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
      if (buffer && scene === 'cabin' && balikSound.isPageActive() && !source) connect(buffer, context.currentTime, 0, .28);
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

  function workoutTrack(bpm, punches) {
    if (beats.has(punches)) return beats.get(punches);
    const rate = context.sampleRate;
    const beat = 60 / bpm;
    const phrases = Math.ceil((punches.at(-1).beat + .5) / 16);
    const totalBeats = phrases * 16;
    const buffer = context.createBuffer(1, Math.round(beat * totalBeats * rate), rate);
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
    for (let i = 0; i < totalBeats; i++) {
      const note = notes[i % notes.length];
      write(i, .17, t => .54 * Math.sin(2 * Math.PI * (48 * t + 4 * (1 - Math.exp(-27 * t)))) * Math.exp(-t * 24));
      write(i + .5, .07, t => .13 * noise() * Math.exp(-t * 65));
      if (i % 2 === 1) write(i, .12, t => .26 * noise() * Math.exp(-t * 26));
      const frequency = 440 * 2 ** ((note - 69) / 12);
      write(i, .31, t => {
        const phase = 2 * Math.PI * frequency * t;
        return (.23 * Math.sin(phase) + .1 * Math.sin(2 * phase)) * Math.exp(-t * 8);
      });
    }
    for (const {beat: at, lane} of punches) {
      write(at, .092, t => {
        const phase = 2 * Math.PI * (lane ? 580 : 420) * t;
        return (.28 * Math.sin(phase) + .09 * Math.sin(phase * 2.31) + .045 * noise()) * Math.exp(-t * 37);
      });
    }
    beats.set(punches, buffer);
    return buffer;
  }

  function audibleTime(now) {
    const stamp = context.getOutputTimestamp?.();
    if (stamp?.performanceTime > 0 && Number.isFinite(stamp.contextTime)) {
      return Math.min(context.currentTime, stamp.contextTime + (now - stamp.performanceTime) / 1000);
    }
    return context.currentTime - (context.baseLatency ?? 0) - (context.outputLatency ?? 0);
  }

  function position(now = performance.now()) {
    if (!transport) return 0;
    const {wallOrigin, audioOrigin} = transport;
    if (audioOrigin === undefined) return now - wallOrigin;
    if (context.state === 'running') {
      transport.position = Math.max(transport.position, (audibleTime(now) - audioOrigin) * 1000);
    }
    return transport.position;
  }

  function play(bpm, from, punches) {
    const wallOrigin = performance.now() - from;
    unlock();
    stop();
    const clock = {wallOrigin, position: from};
    transport = clock;
    if (!context || scene !== 'room') return;
    const track = workoutTrack(bpm, punches);
    const ready = context.state === 'running' ? Promise.resolve() : context.resume();
    ready.then(() => {
      if (transport !== clock || scene !== 'room' || !balikSound.isPageActive()) return;
      const now = performance.now();
      const elapsed = position(now);
      // Anchor the dots to the same output clock and offset as the backing track.
      const offset = Math.max(0, elapsed) / 1000;
      const when = Math.max(audibleTime(now) + Math.max(0, -elapsed) / 1000, context.currentTime + .015);
      connect(track, when, offset % track.duration, .54);
      clock.position = elapsed;
      clock.audioOrigin = when - offset;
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

  return {play, position, stop, cue};
})();
