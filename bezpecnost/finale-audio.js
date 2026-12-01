'use strict';

const roofAudio = (() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const audioSources = JSON.parse(document.getElementById('roof-audio-sources')?.textContent ?? '{}');
  const files = {
    score: 'finale-score.mp3',
    resolve: 'finale-resolve.mp3',
    effects: 'finale-foley.mp3'
  };
  const cues = {
    step: [0, .37, .68],
    tape: [1, .50, .59],
    peck: [2, .18, .67],
    drop: [3, .70, .69],
    splat: [4, .29, .59],
    wing: [5, .32, .43]
  };
  const buffers = new Map();
  const sounding = new Set();
  let context;
  let mixer;
  let section;
  let score;
  let offset = 0;
  let scoreRequest = 0;
  let loadingScore = false;
  let effectRequest = 0;
  let ducked = false;

  function load(name) {
    if (!buffers.has(name)) {
      const file = files[name];
      const url = audioSources[file] ?? new URL('../audio/' + file, document.baseURI);
      const buffer = fetch(url).then(response => {
        if (!response.ok) throw new Error('Could not load ' + file);
        return response.arrayBuffer();
      }).then(bytes => context.decodeAudioData(bytes)).catch(error => {
        buffers.delete(name);
        throw error;
      });
      buffers.set(name, buffer);
    }
    return buffers.get(name);
  }

  function canPlay() {
    return mixer && context.state === 'running' && balikSound.isPageActive();
  }

  function level() {
    if (section === 'resolve') return .72;
    return ducked ? .29 : .51;
  }

  function playScore() {
    if (!canPlay() || !section || score || loadingScore) return;
    const name = section;
    const request = ++scoreRequest;
    loadingScore = true;
    load(name).then(buffer => {
      if (request !== scoreRequest) return;
      loadingScore = false;
      if (!canPlay() || offset >= buffer.duration) return;

      const source = context.createBufferSource();
      const gain = context.createGain();
      const now = context.currentTime;
      source.buffer = buffer;
      source.loop = name === 'score';
      const track = {source, gain, started: now};
      score = track;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(level(), now + .19);
      source.connect(gain).connect(mixer.music);
      source.onended = () => {
        if (score === track) {
          score = undefined;
          offset = buffer.duration;
        }
        source.disconnect();
        gain.disconnect();
      };
      source.start(now, offset);
    }).catch(() => {
      if (request === scoreRequest) loadingScore = false;
    });
  }

  function stopScore(remember = false, fade = 0) {
    scoreRequest += 1;
    loadingScore = false;
    if (!score) return;
    const {source, gain, started} = score;
    score = undefined;
    const now = context.currentTime;
    if (remember) {
      offset += now - started;
      if (source.loop) offset %= source.buffer.duration;
    }
    if (fade) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, fade / 5);
    }
    source.stop(now + fade);
  }

  function stopCues() {
    balikSound.stopSpeaking();
    effectRequest += 1;
    for (const source of sounding) source.stop();
    sounding.clear();
  }

  function pause() {
    stopScore(true);
    stopCues();
  }

  function resume() {
    if (context.state === 'running') playScore();
    else context.resume().then(playScore).catch(() => {});
  }

  function enable() {
    if (!AudioEngine) return;
    try {
      if (!context) {
        context = new AudioEngine();
        mixer = balikSound.createMixer(context, pause, () => {
          if (section) resume();
        });
        load('effects').catch(() => {});
      }
      resume();
    } catch {}
  }

  function music(name) {
    stopScore(false, .23);
    offset = 0;
    section = name;
    playScore();
  }

  function dialogue(active) {
    ducked = active;
    if (score) score.gain.gain.setTargetAtTime(level(), context.currentTime, .14);
  }

  function effect(name, take) {
    if (!canPlay()) return;
    const request = effectRequest;
    load('effects').then(buffer => {
      if (!canPlay() || request !== effectRequest) return;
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

  return {
    enable, music, dialogue, effect, stopCues,
    prepareEnding() {
      if (context) load('resolve').catch(() => {});
    },
    close() {
      section = undefined;
      offset = 0;
      stopScore();
      stopCues();
    }
  };
})();
