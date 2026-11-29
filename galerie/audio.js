'use strict';

const galleryAudio = (() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const tracks = {room: ['../audio/gallery-musette.mp3', .19], cabin: ['../audio/music.mp3', .22]};
  const buffers = new Map();
  const offsets = {room: 0, cabin: 0};
  const cues = {click: [340], find: [523, 659], win: [523, 659, 784]};
  let context;
  let mixer;
  let music;
  let scene = 'room';

  function stopMusic() {
    const previous = music;
    music = undefined;
    if (!previous?.source) return;
    const {scene, source, startedAt} = previous;
    offsets[scene] = (offsets[scene] + context.currentTime - startedAt) % source.buffer.duration;
    source.stop();
  }

  function load(url) {
    if (!buffers.has(url)) {
      buffers.set(url, fetch(url)
        .then(response => {
          if (!response.ok) throw Error('Music unavailable');
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes))
        .catch(() => {
          buffers.delete(url);
          return null;
        }));
    }
    return buffers.get(url);
  }

  function syncMusic() {
    if (!context || !balikSound.isPageActive() || music || !tracks[scene]) return;
    const request = {scene};
    music = request;
    const [url, volume] = tracks[scene];
    load(url).then(buffer => {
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
      gain.gain.linearRampToValueAtTime(volume, now + .3);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      request.source = source;
      request.startedAt = now;
      source.start(now, offsets[request.scene]);
    });
  }

  function activate() {
    if (!AudioEngine || !balikSound.isPageActive()) return;
    if (!context) {
      try { context = new AudioEngine(); } catch { return; }
      mixer = balikSound.createMixer(context, stopMusic, activate);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    syncMusic();
  }

  function cue(name) {
    activate();
    if (!context || !balikSound.isPageActive()) return;
    for (const [index, pitch] of cues[name].entries()) {
      const note = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime + index * .075;
      note.frequency.value = pitch;
      note.type = 'sine';
      note.connect(gain).connect(mixer.effects);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.115, now + .015);
      gain.gain.exponentialRampToValueAtTime(.001, now + .23);
      note.onended = () => { note.disconnect(); gain.disconnect(); };
      note.start(now);
      note.stop(now + .24);
    }
  }

  document.addEventListener('click', activate, true);
  document.addEventListener('keydown', activate, true);
  document.addEventListener('balik:elevator-audio', ({detail}) => {
    if (detail === scene) return;
    stopMusic();
    scene = detail;
    syncMusic();
  });
  balikSound.bindSpeaker(document.querySelector('#sound-toggle'));

  return {cue};
})();
