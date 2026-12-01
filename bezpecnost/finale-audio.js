'use strict';

const roofAudio = (() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const audioSources = JSON.parse(document.getElementById('roof-audio-sources')?.textContent ?? '{}');
  const score = document.getElementById('roof-score');
  const files = {
    music: 'finale-music.mp3',
    effects: 'finale-foley.mp3'
  };
  const scoreEnd = 34.28;
  const endingStart = 36;
  const cues = {
    step: [0, .37, .68],
    tape: [1, .50, .59],
    peck: [2, .18, .67],
    drop: [3, .70, .69],
    splat: [4, .29, .59],
    wing: [5, .32, .43],
    coo: [6, 1.65, .77]
  };
  const sounding = new Set();
  let context;
  let mixer;
  let section;
  let position = null;
  let effects;
  let effectRequest = 0;
  let ducked = false;
  let settings;

  function url(name) {
    const file = files[name];
    return audioSources[file] ?? new URL('../audio/' + file + (name === 'effects' ? '?v=2' : ''), document.baseURI).href;
  }

  function loadEffects() {
    effects ??= fetch(url('effects')).then(response => {
      if (!response.ok) throw new Error('Could not load finale sound effects');
      return response.arrayBuffer();
    }).then(bytes => context.decodeAudioData(bytes)).catch(error => {
      effects = undefined;
      throw error;
    });
    return effects;
  }

  function playScore() {
    if (!section || !balikSound.isPageActive() || score.muted || score.ended) return;
    if (score.paused) score.play().catch(() => {});
  }

  function updateScore() {
    const level = section === 'resolve' ? 1 : ducked ? .62 : .9;
    try { score.volume = settings.music * level / 100; } catch {}
    score.muted = settings.muted || settings.music === 0;
    if (score.muted) score.pause();
    else playScore();
  }

  function stopCues() {
    balikSound.stopSpeaking();
    effectRequest += 1;
    for (const source of sounding) source.stop();
    sounding.clear();
  }

  function enable() {
    playScore();
    if (!AudioEngine) return;
    try {
      if (!context) {
        context = new AudioEngine();
        mixer = balikSound.createMixer(context, stopCues, () => {
          if (section) context.resume().catch(() => {});
        });
        loadEffects().catch(() => {});
      }
      context.resume().catch(() => {});
    } catch {}
  }

  function seekScore() {
    if (position === null || !score.readyState) return;
    if (Math.abs(score.currentTime - position) > .01) score.currentTime = position;
    position = null;
  }

  function music(name) {
    // Both cues are in one file, so the ending needs no second autoplay permission.
    section = name;
    position = name === 'resolve' ? endingStart : 0;
    if (!score.hasAttribute('src')) score.src = url('music');
    seekScore();
    updateScore();
  }

  function dialogue(active) {
    if (ducked === active) return;
    ducked = active;
    updateScore();
  }

  function canPlayEffect() {
    return mixer && context.state === 'running' && balikSound.isPageActive();
  }

  function effect(name, take) {
    if (!canPlayEffect()) return;
    const request = effectRequest;
    loadEffects().then(buffer => {
      if (!canPlayEffect() || request !== effectRequest) return;
      const [start, duration, volume] = cues[name];
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = .95 + (take % 3) * .047;
      gain.gain.value = volume;
      sounding.add(source);
      source.connect(gain).connect(mixer.effects);
      source.onended = () => {
        sounding.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      source.start(context.currentTime, start, duration);
    }).catch(() => {});
  }

  balikSound.subscribe(state => {
    settings = state;
    updateScore();
  });
  score.addEventListener('loadedmetadata', seekScore);
  score.addEventListener('timeupdate', () => {
    if (section === 'score' && score.currentTime >= scoreEnd) score.currentTime = 0;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) score.pause();
    else playScore();
  });
  window.addEventListener('pagehide', () => score.pause());
  window.addEventListener('pageshow', playScore);
  window.addEventListener('focus', playScore);

  return {
    enable, music, dialogue, effect, stopCues,
    retryMusic() {
      if (!section || score.muted || score.ended || !score.paused) return false;
      playScore();
      return true;
    },
    close() {
      section = undefined;
      position = null;
      score.pause();
      stopCues();
    }
  };
})();
