(() => {
  'use strict';

  const find = selector => document.querySelector(selector);
  const pads = [...document.querySelectorAll('.gym-pad')];
  const courier = find('.gym-courier');
  const modeLabel = find('#gym-mode');
  const tally = find('#gym-tally');
  const progress = find('#gym-progress');
  const line = find('#gym-line');
  const countdown = find('#gym-countdown');
  const feedback = find('#gym-feedback');
  const start = find('#gym-start');
  const pauseButton = find('#gym-pause');
  const reward = find('#take-seven');
  const liftButton = find('#gym-elevator');
  const input = new Map([['a', 0], ['ArrowLeft', 0], ['d', 1], ['ArrowRight', 1]]);
  const practice = {name: 'Rozcvička', bpm: 84, tolerance: 290, targets: [0, 1, 0, 1], goal: 0};
  const training = {
    name: 'Série na rytmus', bpm: 100, tolerance: 235,
    targets: [0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1], goal: 11
  };
  const help = 'Klepni na terč, až se kruh dotkne jeho okraje.';
  let chart;
  let round;
  let phase;
  let frame;
  let result;

  const elevator = createElevatorPanel({
    floor: '6',
    destination: '7',
    onPress: () => gymAudio.cue('click'),
    onTravel: () => find('#shop-preview').showModal()
  });

  function speak(message) { line.textContent = message; }
  function blocked() { return document.hidden || Boolean(find('dialog[open]')); }

  function showScore() {
    const done = phase === 'complete' && !round;
    modeLabel.textContent = done ? 'Trénink hotový' : chart.name;
    tally.textContent = done ? 'Tlačítko 7 získáno' : `Zásahy ${round?.hits ?? 0} / ${chart.targets.length}`;
    progress.max = chart.targets.length;
    progress.value = done ? chart.targets.length : round?.index ?? 0;
  }

  function showControls() {
    const active = phase === 'active';
    start.hidden = active || phase === 'prize' || phase === 'complete';
    start.textContent = phase === 'paused' ? 'Pokračovat v tréninku'
      : chart === practice ? 'Zkusit rytmus' : round?.hits < chart.goal ? 'Zkusit sérii znovu' : 'Spustit sérii';
    pauseButton.hidden = !active;
    reward.hidden = phase !== 'prize';
    liftButton.hidden = phase !== 'complete';
    for (const pad of pads) pad.disabled = !active;
  }

  function showFeedback(now) {
    const current = result && now < result.until ? result : undefined;
    feedback.hidden = !current;
    for (const [index, pad] of pads.entries()) {
      pad.classList.toggle('is-hit', current?.lane === index && current.hit);
      pad.classList.toggle('is-missed', current?.lane === index && !current.hit);
    }
    if (!current) return;
    feedback.dataset.result = current.hit ? 'hit' : 'miss';
    feedback.textContent = current.label;
  }

  function showCue(lane, distance) {
    for (const [index, pad] of pads.entries()) {
      const selected = lane === index;
      pad.classList.toggle('is-cue', selected);
      pad.classList.toggle('is-beat', selected && Math.abs(distance) < 80);
      if (selected) {
        const scale = 1 + .7 * Math.min(1, Math.max(0, distance / (round.beat * .9)));
        pad.style.setProperty('--ring-scale', scale);
      }
    }
  }

  function due() {
    return round.startAt + (round.index + Math.floor(round.index / 4)) * round.beat;
  }

  function finish() {
    gymAudio.stop();
    countdown.hidden = true;
    showCue();
    result = undefined;
    showFeedback(performance.now());
    const hits = round.hits;
    if (chart === practice) {
      chart = training;
      round = undefined;
      phase = 'ready';
      showScore();
      speak('Rozcvička hotová. Na tlačítko 7 potřebuješ trefit alespoň 11 ze 16 úderů.');
    } else if (hits >= chart.goal) {
      phase = 'prize';
      gymAudio.cue('win');
      speak(`Trenér přikývl. ${hits} ze 16 zásahů! Podává mi tlačítko 7.`);
    } else {
      phase = 'ready';
      speak(`Trefil ses ${hits}× ze 16. Zkus sérii znovu. Stačí 11 zásahů.`);
    }
    showControls();
  }

  function grade(now, hit, label, lane = chart.targets[round.index]) {
    if (hit) {
      round.hits++;
      courier.classList.remove('is-left', 'is-right');
      void courier.offsetWidth;
      courier.classList.add(lane === 0 ? 'is-left' : 'is-right');
    }
    gymAudio.cue(hit ? 'hit' : 'miss');
    result = {hit, label, lane, until: now + 320};
    round.index++;
    showScore();
    if (round.index === chart.targets.length) finish();
  }

  function expire(now) {
    while (phase === 'active' && now > due() + chart.tolerance) grade(now, false, 'Pozdě');
  }

  function update(now) {
    if (phase !== 'active') return;
    if (blocked()) {
      pauseRound();
      return;
    }
    const untilStart = round.startAt - now;
    countdown.hidden = untilStart <= 0;
    if (untilStart > 0) {
      const count = Math.ceil(untilStart / round.beat);
      if (countdown.textContent !== String(count)) {
        countdown.textContent = count;
        gymAudio.cue('count');
      }
    }
    expire(now);
    if (phase !== 'active') return;
    const distance = due() - now;
    showCue(untilStart <= round.beat && distance <= round.beat * .95 ? chart.targets[round.index] : undefined, distance);
    showFeedback(now);
    frame = requestAnimationFrame(update);
  }

  function strike(lane) {
    if (phase !== 'active' || blocked()) return;
    const now = performance.now();
    expire(now);
    if (phase !== 'active') return;
    const distance = Math.abs(due() - now);
    if (distance > chart.tolerance) return;
    const hit = lane === chart.targets[round.index];
    grade(now, hit, hit ? (distance < 82 ? 'Přesně!' : 'Zásah') : 'Vedle', lane);
  }

  function pauseRound() {
    if (phase !== 'active') return;
    round.pausedAt = performance.now();
    phase = 'paused';
    cancelAnimationFrame(frame);
    gymAudio.stop();
    showCue();
    countdown.hidden = true;
    result = undefined;
    showFeedback(round.pausedAt);
    speak('Trénink je pozastavený.');
    showControls();
  }

  function startRound() {
    if (blocked() || (phase !== 'ready' && phase !== 'paused')) return;
    const now = performance.now();
    if (phase === 'paused') {
      round.startAt += now - round.pausedAt;
    } else {
      const beat = 60000 / chart.bpm;
      round = {beat, startAt: now + beat * 3, index: 0, hits: 0};
    }
    countdown.textContent = '';
    result = undefined;
    phase = 'active';
    speak(chart === practice ? help : 'Tref alespoň 11 z 16 úderů.');
    showScore();
    showControls();
    gymAudio.play(chart.bpm, round.startAt);
    frame = requestAnimationFrame(update);
  }

  function setup(resume = false) {
    cancelAnimationFrame(frame);
    gymAudio.stop();
    elevator.reset();
    const checkpoint = resume ? balikProgress.checkpoint('6') : 'playing';
    phase = ['carrying', 'installed'].includes(checkpoint) ? 'complete' : 'ready';
    chart = phase === 'complete' ? training : practice;
    round = undefined;
    result = undefined;
    showCue();
    countdown.hidden = true;
    showFeedback(performance.now());
    const resumeLine = checkpoint === 'carrying' ? 'Mám tlačítko 7. Zacvaknu ho ve výtahu.' : 'Trénink je hotový. Výtahem můžu zpátky.';
    speak(phase === 'complete' ? resumeLine : help);
    showScore();
    showControls();
  }

  pads.forEach((pad, lane) => pad.addEventListener('click', () => strike(lane)));
  start.addEventListener('click', startRound);
  pauseButton.addEventListener('click', pauseRound);
  find('#balik-menu-toggle').addEventListener('click', pauseRound);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseRound(); });
  window.addEventListener('pagehide', pauseRound);
  document.addEventListener('keydown', event => {
    if (phase !== 'active' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || blocked()) return;
    const lane = input.get(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    if (lane === undefined) return;
    event.preventDefault();
    strike(lane);
  });
  reward.addEventListener('click', () => {
    if (phase !== 'prize') return;
    balikProgress.collect('6');
    phase = 'complete';
    gymAudio.cue('click');
    speak('Tohle v popisu práce rozhodně nebylo. Mám tlačítko 7!');
    showControls();
    liftButton.focus({preventScroll: true});
  });
  liftButton.addEventListener('click', () => elevator.open());
  find('#reset').addEventListener('click', () => setup());
  setup(true);
})();
