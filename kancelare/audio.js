'use strict';

const officeAudio = (() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const cues = {
    click: [410], shoot: [440, 660], land: [240], pop: [570, 760, 1014],
    drop: [280, 165], win: [392, 523, 659, 784], lose: [329, 261, 196]
  };
  const offsets = {office: 0, arcade: 0, cabin: 0};
  let context;
  let mixer;
  let music;
  let tune;
  let arcade;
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

  function arcadeTrack() {
    if (arcade) return arcade;
    const rate = context.sampleRate;
    const beat = 60 / 132;
    const chords = [
      [38, 62, 66, 69], [43, 62, 67, 71], [40, 64, 67, 71], [45, 61, 64, 69],
      [42, 62, 66, 69], [47, 62, 66, 71], [43, 62, 67, 71], [45, 61, 67, 69],
      [47, 62, 66, 71], [40, 64, 67, 71], [43, 62, 67, 74], [38, 62, 66, 69],
      [47, 63, 66, 69], [40, 64, 67, 71], [45, 61, 64, 67], [38, 62, 66, 69],
      [43, 62, 67, 71], [45, 61, 64, 69], [42, 61, 66, 69], [47, 62, 66, 71],
      [40, 64, 67, 71], [43, 62, 67, 74], [45, 61, 67, 69], [45, 61, 64, 69],
    ];
    // Eighth-note melody. A dash extends the previous note, a dot is a rest.
    const melody = [
      '74 . 78 81 - 78 76 .', '74 71 - . 67 . 71 74',
      '76 79 . 83 - 79 76 .', '73 . 76 81 . 79 76 73',
      '74 78 . 81 . 86 - .', '83 . 81 78 - 74 78 .',
      '79 81 83 - . 86 83 .', '81 - 79 . 76 73 - .',
      '78 . 74 71 . 74 78 83', '83 - 79 76 . 79 83 .',
      '86 . 83 79 . 74 79 83', '81 - 78 . 74 - . .',
      '75 78 . 81 . 83 - .', '79 . 76 74 71 - . 76',
      '79 81 . 85 - 81 79 76', '78 - 76 . 74 - - .',
      '79 . 83 - 79 . 74 79', '81 . 85 - 81 76 . 73',
      '78 81 85 88 - . 85 81', '83 - 81 . 78 74 71 .',
      '76 . 79 83 - 86 83 .', '79 . 83 86 . 88 86 83',
      '81 - . 79 76 . 73 76', '81 . 79 76 73 - . .',
    ];
    arcade = context.createBuffer(1, Math.round(rate * beat * chords.length * 4), rate);
    const data = arcade.getChannelData(0);

    function note(at, midi, duration, volume, bright = false) {
      const start = Math.round(at * beat * rate);
      const length = Math.min(data.length - start, Math.round(duration * beat * rate));
      const speed = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) / rate;
      for (let i = 0; i < length; i++) {
        const time = i / rate;
        const phase = speed * i + (bright ? .16 * Math.sin(time * 27) : 0);
        const wave = Math.sin(phase) + (bright ? .29 : .11) * Math.sin(phase * 3)
          + (bright ? .11 : .03) * Math.sin(phase * 5);
        const envelope = Math.min(1, time / .009, (length - i) / (rate * .035)) * Math.exp(-3.8 * time);
        data[start + i] += wave * envelope * volume;
      }
    }

    let seed = 74;
    function drum(at, kind, volume) {
      const start = Math.round(at * beat * rate);
      const length = Math.min(data.length - start, Math.round(rate * (kind === 'hat' ? .035 : .115)));
      let past = 0;
      for (let i = 0; i < length; i++) {
        const t = i / rate;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const noise = seed / 2147483648 - 1;
        const tone = kind === 'kick' ? Math.sin(2 * Math.PI * (52 * t + 1.3 * (1 - Math.exp(-43 * t))))
          : kind === 'hat' ? (noise - past) * .65 : noise * .76 + .24 * Math.sin(t * 1140);
        past = noise;
        const fade = Math.min(1, t / .003) * Math.exp(-t * (kind === 'hat' ? 79 : 40));
        data[start + i] += tone * volume * fade;
      }
    }

    for (const [bar, [root, low, middle, high]] of chords.entries()) {
      const at = bar * 4;
      note(at, root, .69, .2);
      note(at + .81, root + 12, .22, .09);
      note(at + 1.51, root + 7, .36, .14);
      note(at + 2.01, root, .59, .16);
      note(at + 3.11, root + (bar % 4 === 3 ? 12 : 7), .38, .13);
      for (const off of [.51, 1.58, 2.52, 3.53]) {
        note(at + off, low, .26, .049);
        note(at + off + .02, middle, .29, .048, true);
        note(at + off + .04, high, .25, .035);
      }
      const phrase = melody[bar].split(' ');
      for (const [index, pitch] of phrase.entries()) {
        if (pitch === '.' || pitch === '-') continue;
        let beats = .43;
        for (let next = index + 1; phrase[next] === '-'; next++) beats += .5;
        note(at + index * .5, Number(pitch), beats, index % 2 ? .085 : .12, true);
        note(at + index * .5 + .25, Number(pitch) - 12, .24, .022);
      }
      drum(at, 'kick', .11);
      drum(at + 1, 'snare', .083);
      drum(at + 2.02, 'kick', .094);
      drum(at + 3, 'snare', .09);
      for (const off of [.5, 1.5, 2.5, 3.5, 3.76]) drum(at + off, 'hat', off === 3.76 ? .024 : .043);
    }
    return arcade;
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
    const key = scene === 'room' ? 'office' : scene;
    const volume = scene === 'cabin' ? .22 : scene === 'arcade' ? .31 : .19;
    if (music) {
      music.volume = volume;
      music.gain?.gain.setTargetAtTime(volume, context.currentTime, .07);
      return;
    }
    const request = {key, volume};
    music = request;
    const track = {office: officeTrack, arcade: arcadeTrack, cabin: cabinTrack};
    Promise.resolve(track[key]()).then(buffer => {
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
    stopMusic();
    scene = next;
    sync();
  }

  document.addEventListener('click', activate, true);
  document.addEventListener('keydown', activate, true);
  document.addEventListener('balik:elevator-audio', ({detail}) => stage(detail));
  balikSound.bindSpeaker(document.querySelector('#sound-toggle'));

  return {cue, stage};
})();
