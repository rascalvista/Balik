'use strict';

const officeAudio = (() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const cues = {
    click: [410], shoot: [440, 660], land: [240], pop: [570, 760, 1014],
    drop: [280, 165], win: [392, 523, 659, 784], lose: [329, 261, 196]
  };
  const offsets = {office: 0, cabin: 0};
  let context;
  let mixer;
  let music;
  let tune;
  let cabin;
  let scene = 'room';

  function officeTrack() {
    if (tune) return tune;
    const rate = context.sampleRate;
    const beat = 60 / 111;
    tune = context.createBuffer(1, Math.round(rate * beat * 64), rate);
    const data = tune.getChannelData(0);
    const keys = [
      [41, 57, 65, 69], [38, 57, 62, 65], [43, 58, 62, 67], [36, 55, 64, 67],
      [39, 55, 63, 67], [46, 57, 65, 70], [43, 57, 62, 70], [36, 58, 64, 67],
      [41, 57, 65, 69], [40, 55, 62, 67], [38, 57, 65, 69], [45, 57, 61, 64],
      [46, 58, 65, 74], [43, 58, 62, 67], [36, 55, 64, 70], [41, 57, 60, 67],
    ];
    function note(at, midi, length, volume, harmonic) {
      const start = Math.round(at * beat * rate);
      const size = Math.min(Math.round(length * beat * rate), data.length - start);
      const phaseStep = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) / rate;
      for (let i = 0; i < size; i++) {
        const envelope = Math.min(1, i / (rate * .011), (size - i) / (rate * .054)) * Math.exp(-7 * i / rate);
        data[start + i] += (Math.sin(phaseStep * i) + harmonic * Math.sin(phaseStep * 3 * i)) * envelope * volume;
      }
    }
    for (const [bar, [root, low, middle, high]] of keys.entries()) {
      const at = bar * 4;
      note(at, root, 1.1, .22, .14);
      note(at + 2.5, root + 7, .65, .13, .17);
      note(at + .64, low, .53, .095, .25);
      note(at + 1.34, middle, .38, .072, .22);
      note(at + (bar % 2 ? 1.96 : 2.19), high, .46, .085, .21);
      note(at + 3.24, bar % 3 ? middle : high, .49, .072, .25);
      if (bar % 4 === 2) note(at + .25, high + 7, .63, .079, .18);
    }
    return tune;
  }

  function cabinTrack() {
    cabin ??= fetch('../audio/music.mp3')
      .then(response => {
        if (!response.ok) throw Error('Music unavailable');
        return response.arrayBuffer();
      })
      .then(bytes => context.decodeAudioData(bytes))
      .catch(() => { cabin = undefined; return null; });
    return cabin;
  }

  function stopMusic() {
    const previous = music;
    music = undefined;
    if (!previous?.source) return;
    const {source, key, startedAt} = previous;
    offsets[key] = (offsets[key] + context.currentTime - startedAt) % source.buffer.duration;
    source.stop();
  }

  function sync() {
    if (!context || !balikSound.isPageActive() || scene === 'departing') return;
    const key = scene === 'cabin' ? 'cabin' : 'office';
    const volume = scene === 'cabin' ? .22 : scene === 'arcade' ? .31 : .19;
    if (music) {
      music.volume = volume;
      music.gain?.gain.setTargetAtTime(volume, context.currentTime, .07);
      return;
    }
    const request = {key, volume};
    music = request;
    Promise.resolve(key === 'cabin' ? cabinTrack() : officeTrack()).then(buffer => {
      if (music !== request) return;
      if (!buffer || !balikSound.isPageActive()) {
        music = undefined;
        return;
      }
      const source = context.createBufferSource();
      const gain = context.createGain();
      const now = context.currentTime;
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain).connect(mixer.music);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(request.volume, now + .25);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      Object.assign(request, {source, gain, startedAt: now});
      source.start(now, offsets[key]);
    });
  }

  function activate() {
    if (!AudioEngine || !balikSound.isPageActive()) return;
    if (!context) {
      try { context = new AudioEngine(); } catch { return; }
      mixer = balikSound.createMixer(context, stopMusic, activate);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    sync();
  }

  function cue(name) {
    activate();
    if (!context || !balikSound.isPageActive()) return;
    for (const [index, pitch] of cues[name].entries()) {
      const note = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime + index * .058;
      note.type = name === 'pop' ? 'triangle' : 'sine';
      note.frequency.value = pitch;
      note.connect(gain).connect(mixer.effects);
      gain.gain.setValueAtTime(.001, now);
      gain.gain.exponentialRampToValueAtTime(.098, now + .01);
      gain.gain.exponentialRampToValueAtTime(.001, now + .16);
      note.onended = () => { note.disconnect(); gain.disconnect(); };
      note.start(now);
      note.stop(now + .17);
    }
  }

  function stage(next) {
    if (next === scene) return;
    const office = value => value === 'room' || value === 'arcade';
    if (!office(next) || !office(scene)) stopMusic();
    scene = next;
    sync();
  }

  document.addEventListener('click', activate, true);
  document.addEventListener('keydown', activate, true);
  document.addEventListener('balik:elevator-audio', ({detail}) => stage(detail));
  balikSound.bindSpeaker(document.querySelector('#sound-toggle'));

  return {cue, stage};
})();
