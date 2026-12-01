(() => {
  'use strict';

  const find = selector => document.querySelector(selector);
  const pads = [...document.querySelectorAll('.gym-pad')];
  const lanes = [...document.querySelectorAll('.gym-lane')];
  const tracks = lanes.map(lane => lane.querySelector('.gym-track'));
  const strikeButtons = pads.map((pad, side) => [pad, lanes[side]]);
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
  // Each pair is the beat within the phrase and the bag (0 for left, 1 for right).
  const warmup = [[0, 0], [1, 1], [2, 0], [2.5, 1]];
  const combinations = [
    [[0, 0], [1, 1], [2, 0], [2.5, 1]],
    [[0, 1], [.5, 1], [1.5, 0], [3, 1]],
    [[0, 0], [1, 0], [2.5, 1], [3, 0]],
    [[0, 1], [1.5, 0], [2, 1], [3.5, 0]],
  ];
  const practice = {name: balikT("Rozcvička"), bpm: 84, tolerance: 315, count: warmup.length, goal: 0};
  const training = {name: balikT("Série na rytmus"), bpm: 100, tolerance: 260, count: 16, goal: 11};
  const help = balikT("Až puntík dojede k příčné čáře, stiskni tlačítko na stejné straně.");
  let chart;
  let round;
  let phase;
  let frame;
  let result;
  let nextSeries = Math.floor(Math.random() * combinations.length);

  const elevator = createElevatorPanel({
    floor: '6',
    destination: '7',
    onPress: () => gymAudio.cue('click')
  });

  function speak(message) { line.textContent = message; }
  function blocked() { return document.hidden || Boolean(find('dialog[open]')); }
  function canStrike() { return phase === 'ready' || phase === 'active'; }

  function showScore() {
    const done = phase === 'complete' && !round;
    modeLabel.textContent = done ? balikT("Trénink hotový") : chart.name;
    tally.textContent = done ? balikT("Tlačítko 7 získáno") : balikT("Zásahy {0} / {1}", round?.hits ?? 0, chart.count);
    progress.max = chart.count;
    progress.value = done ? chart.count : round?.index ?? 0;
  }

  function showControls() {
    const active = phase === 'active';
    start.hidden = active || phase === 'prize' || phase === 'complete';
    start.textContent = phase === 'paused' ? balikT("Pokračovat v tréninku")
      : chart === practice ? balikT("Zkusit rytmus") : round?.hits < chart.goal ? balikT("Zkusit sérii znovu") : balikT("Spustit sérii");
    pauseButton.hidden = !active;
    reward.hidden = phase !== 'prize';
    liftButton.hidden = phase !== 'complete';
    for (const button of strikeButtons.flat()) button.disabled = !canStrike();
  }

  function showFeedback(now) {
    const current = result && now < result.until ? result : undefined;
    feedback.hidden = !current;
    for (const [index, lane] of lanes.entries()) {
      lane.classList.toggle('is-hit', current?.lane === index && current.hit);
      lane.classList.toggle('is-missed', current?.lane === index && !current.hit);
    }
    if (!current) return;
    feedback.dataset.result = current.hit ? 'hit' : 'miss';
    feedback.textContent = current.label;
  }

  function clearTracks() {
    for (const track of tracks) track.replaceChildren();
  }

  function makePunches() {
    if (chart === practice) return warmup.map(([beat, lane]) => ({beat, lane}));
    const rotation = nextSeries % combinations.length;
    const mirror = Math.floor(nextSeries / combinations.length) % 2;
    nextSeries = (nextSeries + 1) % (combinations.length * 2);
    return combinations.flatMap((_, bar) => {
      const phrase = combinations[(bar + rotation) % combinations.length];
      return phrase.map(([beat, lane]) => ({beat: bar * 4 + beat, lane: mirror ? 1 - lane : lane}));
    });
  }

  function makeNotes(punches) {
    clearTracks();
    return punches.map(({lane}) => {
      const note = document.createElement('span');
      note.className = 'gym-note';
      note.hidden = true;
      tracks[lane].append(note);
      return note;
    });
  }

  function showNotes(position) {
    const leadTime = 3 * round.beat;
    for (let index = round.index; index < round.notes.length; index++) {
      const remaining = due(index) - position;
      if (remaining > leadTime) break;
      const note = round.notes[index];
      note.style.setProperty('--travel', `${100 * (1 - remaining / leadTime)}%`);
      note.classList.toggle('is-beat', index === round.index && Math.abs(remaining) < 80);
      if (note.hidden) note.hidden = false;
    }
  }

  function due(index = round.index) {
    return round.punches[index].beat * round.beat;
  }

  function timingWindow(direction) {
    const adjacent = round.index + direction;
    if (!round.punches[adjacent]) return chart.tolerance;
    return Math.min(chart.tolerance, Math.abs(due(adjacent) - due()) / 2);
  }

  function finish() {
    gymAudio.stop();
    countdown.hidden = true;
    clearTracks();
    result = undefined;
    showFeedback(performance.now());
    const hits = round.hits;
    if (chart === practice) {
      chart = training;
      round = undefined;
      phase = 'ready';
      showScore();
      speak(balikT("Rozcvička hotová. Na tlačítko 7 potřebuješ trefit alespoň 11 ze 16 úderů."));
    } else if (hits >= chart.goal) {
      phase = 'prize';
      gymAudio.cue('win');
      speak(balikT("Trenér přikývl. {0} ze 16 zásahů! Podává mi tlačítko 7.", hits));
    } else {
      phase = 'ready';
      speak(balikT("Trefil ses {0}× ze 16. Zkus sérii znovu. Stačí 11 zásahů.", hits));
    }
    showControls();
  }

  function grade(now, hit, label, lane = round.punches[round.index].lane) {
    if (hit) round.hits++;
    gymAudio.cue(hit ? 'hit' : 'miss');
    result = {hit, label, lane, until: now + 320};
    round.notes[round.index].hidden = true;
    round.index++;
    showScore();
    if (round.index === round.punches.length) finish();
  }

  function expire(position, now) {
    while (phase === 'active' && position > due() + timingWindow(1)) grade(now, false, balikT("Pozdě"));
  }

  function update() {
    if (phase !== 'active') return;
    if (blocked()) {
      pauseRound();
      return;
    }
    const now = performance.now();
    const position = gymAudio.position(now);
    const untilStart = -position;
    countdown.hidden = untilStart <= 0;
    if (untilStart > 0) {
      const count = Math.ceil(untilStart / round.beat);
      if (countdown.textContent !== String(count)) {
        countdown.textContent = count;
        gymAudio.cue('count');
      }
    }
    expire(position, now);
    if (phase !== 'active') return;
    showNotes(position);
    showFeedback(now);
    frame = requestAnimationFrame(update);
  }

  function strike(lane) {
    if (!canStrike() || blocked()) return;
    const now = performance.now();
    courier.classList.remove('is-left', 'is-right');
    void courier.offsetWidth;
    courier.classList.add(lane === 0 ? 'is-left' : 'is-right');
    if (phase !== 'active') return;
    const position = gymAudio.position(now);
    expire(position, now);
    if (phase !== 'active') return;
    const early = due() - position;
    if (early > timingWindow(-1)) return;
    const hit = lane === round.punches[round.index].lane;
    grade(now, hit, hit ? (Math.abs(early) < 82 ? balikT("Přesně!") : balikT("Zásah")) : balikT("Vedle"), lane);
  }

  function pauseRound() {
    if (phase !== 'active') return;
    round.pausedAt = gymAudio.position();
    showNotes(round.pausedAt);
    phase = 'paused';
    cancelAnimationFrame(frame);
    gymAudio.stop();
    countdown.hidden = true;
    result = undefined;
    showFeedback(performance.now());
    speak(balikT("Trénink je pozastavený."));
    showControls();
  }

  function startRound() {
    if (blocked() || (phase !== 'ready' && phase !== 'paused')) return;
    const resuming = phase === 'paused';
    if (!resuming) {
      const beat = 60000 / chart.bpm;
      const punches = makePunches();
      round = {beat, punches, index: 0, hits: 0, notes: makeNotes(punches)};
    }
    countdown.textContent = '';
    result = undefined;
    phase = 'active';
    speak(chart === practice ? help : balikT("Klepni, jakmile puntík dorazí k čáře. Stačí 11 ze 16 zásahů."));
    showScore();
    showControls();
    gymAudio.play(chart.bpm, resuming ? round.pausedAt : -round.beat * 3, round.punches);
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
    clearTracks();
    countdown.hidden = true;
    showFeedback(performance.now());
    const resumeLine = checkpoint === 'carrying' ? balikT("Mám tlačítko 7. Zacvaknu ho ve výtahu.") : balikT("Trénink je hotový. Výtahem můžu zpátky.");
    speak(phase === 'complete' ? resumeLine : help);
    showScore();
    showControls();
  }

  for (const [side, buttons] of strikeButtons.entries()) {
    for (const button of buttons) {
      button.addEventListener('pointerdown', event => {
        if (event.button === 0) strike(side);
      });
      button.addEventListener('click', event => {
        if (event.detail === 0) strike(side);
      });
    }
  }
  start.addEventListener('click', startRound);
  pauseButton.addEventListener('click', pauseRound);
  find('#balik-menu-toggle').addEventListener('click', pauseRound);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseRound(); });
  window.addEventListener('pagehide', pauseRound);
  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || !canStrike() || blocked()) return;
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
    speak(balikT("Tohle v popisu práce rozhodně nebylo. Mám tlačítko 7!"));
    showControls();
    liftButton.focus({preventScroll: true});
  });
  liftButton.addEventListener('click', () => elevator.open());
  find('#reset').addEventListener('click', () => setup());
  setup(true);
})();
