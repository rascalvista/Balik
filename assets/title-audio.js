(() => {
  'use strict';

  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const base = document.currentScript.src;
  const menuBar = 4 * 60 / 195;
  const tracks = {
    menu: {file: '../audio/menu-bici-kytara.mp3?v=5', loopStart: 4 * menuBar, loopEnd: 16 * menuBar, volume: .7},
    intro: {file: '../audio/title-rocknroll.mp3?v=2', volume: .75}
  };
  const buffers = new Map();
  let context;
  let mixer;
  let source;
  let scene = 'menu';
  let offset = 0;
  let startedAt;

  function stop() {
    if (!source) return;
    offset += Math.max(0, context.currentTime - startedAt);
    if (source.loop && offset >= source.loopEnd) {
      offset = source.loopStart + (offset - source.loopStart) % (source.loopEnd - source.loopStart);
    }
    source.stop();
    source.disconnect();
    source = undefined;
  }

  function loadTrack(name) {
    if (!buffers.has(name)) {
      buffers.set(name, fetch(new URL(tracks[name].file, base))
        .then(response => {
          if (!response.ok) throw new Error('Music failed to load');
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes))
        .catch(error => {
          buffers.delete(name);
          throw error;
        }));
    }
    return buffers.get(name);
  }

  function canPlay() {
    return balikSound.isPageActive() && scene !== 'silent' && !source;
  }

  function play() {
    if (!AudioEngine || !canPlay()) return;
    if (!context) {
      context = new AudioEngine();
      mixer = balikSound.createMixer(context, stop, play);
    }

    const name = scene;
    const track = tracks[name];
    const ready = context.state === 'running' ? Promise.resolve() : context.resume();
    Promise.all([ready, loadTrack(name)]).then(([, buffer]) => {
      if (!canPlay() || scene !== name || context.state !== 'running' || offset >= buffer.duration) return;
      source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = track.loopStart !== undefined;
      if (source.loop) {
        source.loopStart = track.loopStart;
        source.loopEnd = Math.min(track.loopEnd, buffer.duration);
      }
      const gain = context.createGain();
      gain.gain.value = track.volume;
      source.connect(gain).connect(mixer.music);
      source.onended = () => gain.disconnect();
      startedAt = context.currentTime;
      source.start(startedAt, offset);
    }).catch(() => {});
  }

  function changeScene(name) {
    if (scene === name) return;
    stop();
    scene = name;
    offset = 0;
    play();
  }

  document.addEventListener('balik:intro-audio', ({detail}) => changeScene(detail));
  window.addEventListener('pageshow', () => {
    if (scene === 'silent') changeScene('menu');
  });
  document.addEventListener('click', play, true);
  document.addEventListener('touchend', play, {passive: true});
})();
