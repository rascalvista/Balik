(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const story = byId('office-story');
  const arcade = byId('office-arcade');
  const canvas = byId('arcade-board');
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const result = byId('arcade-result');
  const retry = byId('arcade-retry');
  const claim = byId('arcade-claim');
  const launch = byId('office-start');
  const collect = byId('office-collect');
  const lift = byId('office-lift');
  const line = byId('office-line');
  const status = byId('arcade-status');
  const scoreValue = byId('arcade-score');
  const bestValue = byId('arcade-best');
  const pressure = byId('arcade-pressure');
  const remainingValue = byId('arcade-remaining');
  const shootButton = byId('arcade-shoot');
  const leftButton = byId('arcade-left');
  const rightButton = byId('arcade-right');
  const wheel = byId('arcade-wheel');
  const targetScore = 1000;
  const shotLimit = 5;
  const saveKey = 'balik.office.v3';
  const playerRun = balikProgress.load()?.run ?? 'preview';
  const geometry = officeBubbles;
  const {palette, bubble, field, launcher, nextBubble, dragons, dragonArt} = officeCabinet;
  const center = geometry.width / 2;
  const maxAngle = 1.21;
  const aimStep = .055;
  const elevator = createElevatorPanel({
    floor: '8',
    destination: '9',
    onPress: () => officeAudio.cue('click'),
    onTravel: () => byId('security-preview').showModal()
  });
  const previousBest = readBest('balik.office.v2');
  const firstBest = readBest('balik.office.v1');
  let best = Math.max(readBest(saveKey), previousBest);
  const earnedScore = Math.max(previousBest > 720 ? previousBest : 0, firstBest > 240 ? firstBest : 0);
  let rewardClaimed = ['carrying', 'installed'].includes(balikProgress.checkpoint('8'));
  let round;
  let frame;
  let aim = 0;
  let held;
  let turning;
  let repeatFrame;
  let floor;
  let launcherY;

  function readBest(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.run === playerRun && Number.isInteger(saved.best) && saved.best >= 0) return saved.best;
    } catch {}
    return 0;
  }

  function rememberBest(score) {
    if (score <= best) return;
    best = score;
    if ((balikProgress.load()?.run ?? 'preview') !== playerRun) return;
    try { localStorage.setItem(saveKey, JSON.stringify({run: playerRun, best})); } catch {}
  }

  function qualifyingScore() {
    return Math.max(best > targetScore ? best : 0, earnedScore);
  }

  function showOffice(focus = false) {
    stopHolding();
    stopTurning();
    cancelAnimationFrame(frame);
    round = undefined;
    arcade.hidden = true;
    document.body.classList.remove('office-playing');
    story.hidden = false;
    officeAudio.stage('room');
    const score = qualifyingScore();
    const canCollect = score > 0 && !rewardClaimed;
    collect.hidden = !canCollect;
    launch.hidden = canCollect;
    lift.hidden = !rewardClaimed;
    launch.textContent = rewardClaimed ? 'Zahrát si znovu' : 'Zahrát si';
    line.textContent = canCollect
      ? '„' + score + ' bodů? Tak to klobouk dolů. Tady máš devítku, jak jsem slíbil.“'
      : rewardClaimed
        ? '„Rekord je tvůj. Kdybys to chtěl ještě zkusit, automat je volný. Výtah tě vezme dál.“'
        : '„Práce počká. Mám rekord ' + targetScore + ' bodů. Překonej ho a tlačítko 9 je tvoje.“';
    if (focus) (canCollect ? collect : rewardClaimed ? lift : launch).focus({preventScroll: true});
  }

  function sizeField() {
    if (!round || !canvas.clientWidth) return;
    const height = Math.round(canvas.clientHeight * geometry.width / canvas.clientWidth);
    if (backdrop.height !== height || backdrop.width !== geometry.width) {
      canvas.height = backdrop.height = height;
      backdrop.width = geometry.width;
      floor = height - 123;
      launcherY = height - 68;
      ctx.imageSmoothingEnabled = false;
      field(backdrop.getContext('2d'), geometry.width, height, floor);
    }
    draw();
  }

  function draw(now = performance.now()) {
    if (!round) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(backdrop, 0, 0);
    if (round.shots === shotLimit - 1) {
      ctx.fillStyle = '#ff796e';
      ctx.fillRect(10, 10, geometry.width - 20, 2);
    }

    if (!round.flight && !round.finished) {
      for (let i = 0; i < 5; i++) {
        const reach = 70 + i * 12;
        ctx.fillStyle = i % 2 ? '#ffd28d' : '#e7fff2';
        ctx.fillRect(Math.round(center + Math.sin(aim) * reach) - 2,
          Math.round(launcherY - Math.cos(aim) * reach) - 2, 4, 4);
      }
    }
    for (const cell of round.board.values()) {
      const {x, y} = geometry.point(cell, round.phase);
      bubble(ctx, cell.color, x, y);
    }

    launcher(ctx, center, launcherY, aim);
    const spark = round.effects[0];
    const cheer = spark ? Math.max(0, Math.sin(Math.min(1, (now - spark.started) / 350) * Math.PI)) : 0;
    const recoil = round.flight ? Math.max(0, 1 - (now - round.flight.started) / 180) : 0;
    dragons(ctx, launcherY, cheer, recoil, geometry.width);
    if (round.next) nextBubble(ctx, round.next, geometry.width - 62, launcherY - 21);
    if (round.flight) {
      const spot = round.flight.path[round.flight.index];
      bubble(ctx, round.color, spot.x, spot.y);
    } else if (round.color) {
      bubble(ctx, round.color, center, launcherY);
    }
    for (const spark of round.effects) {
      const elapsed = (now - spark.started) / spark.duration;
      if (elapsed >= 1) continue;
      ctx.globalAlpha = 1 - elapsed;
      if (spark.drop) {
        bubble(ctx, spark.color, spark.x, spark.y + 155 * elapsed ** 2, 44 - 9 * elapsed);
      } else {
        const {shades} = palette[spark.color];
        if (elapsed < .55) {
          ctx.strokeStyle = shades[3];
          ctx.lineWidth = 3;
          for (const side of [0, Math.PI]) {
            ctx.beginPath();
            const opening = elapsed * Math.PI * .7;
            ctx.arc(spark.x, spark.y, 16 + 21 * elapsed, side + opening, side + Math.PI - opening);
            ctx.stroke();
          }
        }
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4;
          const distance = 14 + 37 * elapsed;
          const size = i % 2 ? 3 : 5;
          ctx.fillStyle = shades[i % 2 ? 3 : 4];
          ctx.fillRect(Math.round(spark.x + Math.sin(angle) * distance), Math.round(spark.y + Math.cos(angle) * distance), size, size);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function setAim(angle) {
    aim = Math.max(-maxAngle, Math.min(maxAngle, angle));
    const degrees = Math.round(aim * 180 / Math.PI);
    wheel.style.setProperty('--rotation', aim + 'rad');
    wheel.setAttribute('aria-valuenow', degrees);
    wheel.setAttribute('aria-valuetext', degrees ? Math.abs(degrees) + '° ' + (degrees < 0 ? 'doleva' : 'doprava') : 'Rovně');
    if (!round.flight) draw();
  }

  function takeColor(available) {
    round.bag = round.bag.filter(color => available.has(color));
    if (!round.bag.length) {
      round.bag = [...available];
      for (let i = round.bag.length - 1; i > 0; i--) {
        const choice = Math.floor(Math.random() * (i + 1));
        [round.bag[i], round.bag[choice]] = [round.bag[choice], round.bag[i]];
      }
    }
    return round.bag.pop();
  }

  function queueColors() {
    const available = new Set(Array.from(round.board.values(), ({color}) => color));
    round.color = available.has(round.next) ? round.next : takeColor(available);
    round.next = takeColor(available);
  }

  function syncHud() {
    scoreValue.textContent = round.score;
    bestValue.textContent = Math.max(best, round.score);
    const remaining = shotLimit - round.shots;
    pressure.value = remaining;
    pressure.toggleAttribute('data-urgent', remaining === 1);
    remainingValue.textContent = remaining;
    shootButton.disabled = Boolean(round.flight || round.finished);
    leftButton.disabled = rightButton.disabled = round.finished;
    wheel.setAttribute('aria-disabled', String(round.finished));
    wheel.tabIndex = round.finished ? -1 : 0;
    const label = round.color && round.next ? 'Připravená bublina ' + palette[round.color].name +
      '. Další bublina ' + palette[round.next].name + '.' : 'Hrací plocha bublin';
    canvas.setAttribute('aria-label', label);
  }

  function startRound() {
    stopHolding();
    stopTurning();
    cancelAnimationFrame(frame);
    round = {board: geometry.start(), phase: 0, score: 0, shots: 0, effects: [], bag: [], finished: false};
    queueColors();
    story.hidden = true;
    arcade.hidden = false;
    document.body.classList.add('office-playing');
    status.textContent = '';
    result.hidden = true;
    officeAudio.stage('arcade');
    syncHud();
    sizeField();
    setAim(0);
    canvas.focus({preventScroll: true});
  }

  function finish(won) {
    stopHolding();
    stopTurning();
    round.finished = true;
    rememberBest(round.score);
    syncHud();
    byId('arcade-result-text').textContent = won ? 'Nový rekord! ' + round.score + ' bodů.' : 'Strop je dole. Skóre ' + round.score + '.';
    retry.hidden = won;
    claim.hidden = !won;
    result.hidden = false;
    officeAudio.cue(won ? 'win' : 'lose');
    if (!document.querySelector('dialog[open]')) (won ? claim : retry).focus({preventScroll: true});
  }

  function arrive(now) {
    const {slot} = round.flight;
    round.flight = undefined;
    if (!slot) {
      finish(false);
      return;
    }
    const {popped, dropped} = geometry.settle(round.board, round.phase, slot, round.color);
    round.shots++;
    if (popped.length) {
      const points = 10 * popped.length + 15 * dropped.length + (round.board.size ? 0 : 500);
      round.score += points;
      round.effects.push(...popped.map(cell => ({...geometry.point(cell, round.phase), color: cell.color, started: now, duration: 280})),
        ...dropped.map(cell => ({...geometry.point(cell, round.phase), color: cell.color, drop: true, started: now, duration: 490})));
      status.textContent = 'Plus ' + points + ' bodů.';
      officeAudio.cue('pop');
      if (round.score > targetScore) {
        finish(true);
        return;
      }
      if (!round.board.size) {
        round.board = geometry.start();
        round.phase = 0;
        round.shots = 0;
        round.bag = [];
        status.textContent = 'Plocha vyčištěna. Plus ' + points + ' bodů. Další várka bublin.';
      }
    } else {
      status.textContent = 'Bublina přichycená.';
      officeAudio.cue('land');
    }
    if (round.shots === shotLimit) {
      round.phase = geometry.lower(round.board, round.phase);
      round.shots = 0;
      status.textContent = 'Strop klesl.';
      officeAudio.cue('drop');
    }
    if ([...round.board.values()].some(cell => geometry.point(cell, round.phase).y >= floor)) {
      finish(false);
      return;
    }
    queueColors();
    syncHud();
  }

  function tick(now) {
    if (!round) return;
    if (round.flight) {
      const flight = round.flight;
      flight.index = Math.min(flight.path.length - 1, Math.floor((now - flight.started) * flight.speed));
      if (flight.index === flight.path.length - 1) arrive(now);
    }
    round.effects = round.effects.filter(spark => now - spark.started < spark.duration);
    draw(now);
    if (round.flight || round.effects.length) frame = requestAnimationFrame(tick);
  }

  function active() {
    return round && !round.finished && !document.querySelector('dialog[open]');
  }

  function shoot() {
    if (!active() || round.flight) return;
    cancelAnimationFrame(frame);
    const path = geometry.trace(round.board, round.phase, aim, launcherY);
    round.flight = {...path, index: 0, started: performance.now(), speed: Math.max(.26, (path.path.length - 1) / 630)};
    syncHud();
    officeAudio.cue('shoot');
    frame = requestAnimationFrame(tick);
  }

  function stopHolding() {
    if (!held) return;
    held.button.classList.remove('is-held');
    held = undefined;
    cancelAnimationFrame(repeatFrame);
  }

  function repeatAim(now) {
    if (!active() || !held) {
      stopHolding();
      return;
    }
    if (now > held.at) {
      setAim(aim + held.direction * Math.min(now - held.at, 50) * .00165);
      held.at = now;
    }
    repeatFrame = requestAnimationFrame(repeatAim);
  }

  function holdAim(button, direction, trigger) {
    if (!active()) return;
    stopHolding();
    stopTurning();
    setAim(aim + direction * aimStep);
    held = {button, direction, trigger, at: performance.now() + 160};
    button.classList.add('is-held');
    repeatFrame = requestAnimationFrame(repeatAim);
  }

  for (const [button, direction] of [[leftButton, -1], [rightButton, 1]]) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !active()) return;
      button.setPointerCapture(event.pointerId);
      holdAim(button, direction, event.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(name, event => {
        if (held?.trigger === event.pointerId) stopHolding();
      });
    }
    button.addEventListener('click', event => {
      if (!event.detail && active()) setAim(aim + direction * aimStep);
    });
  }

  function wheelAngle(event) {
    const bounds = wheel.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    return Math.hypot(x, y) < bounds.width * .15 ? undefined : Math.atan2(y, x);
  }

  function stopTurning(pointerId = turning?.id) {
    if (!turning || turning.id !== pointerId) return;
    turning = undefined;
    wheel.classList.remove('is-turning');
    if (wheel.hasPointerCapture(pointerId)) wheel.releasePointerCapture(pointerId);
  }

  wheel.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !active() || turning) return;
    stopHolding();
    turning = {id: event.pointerId, angle: wheelAngle(event)};
    wheel.setPointerCapture(event.pointerId);
    wheel.classList.add('is-turning');
  });
  wheel.addEventListener('pointermove', event => {
    if (!active() || turning?.id !== event.pointerId) return;
    const angle = wheelAngle(event);
    if (angle !== undefined && turning.angle !== undefined) {
      const delta = angle - turning.angle;
      setAim(aim + Math.atan2(Math.sin(delta), Math.cos(delta)));
    }
    turning.angle = angle;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    wheel.addEventListener(type, event => stopTurning(event.pointerId));
  }

  arcade.addEventListener('keydown', event => {
    if (!active()) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (!event.repeat) holdAim(event.key === 'ArrowLeft' ? leftButton : rightButton, event.key === 'ArrowLeft' ? -1 : 1, event.key);
    } else if (event.target === wheel && (event.key === 'Home' || event.key === 'End')) {
      setAim(event.key === 'Home' ? -maxAngle : maxAngle);
    } else if ((event.key === ' ' || event.key === 'Enter') && event.target === canvas) {
      if (!event.repeat) shoot();
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', event => { if (held?.trigger === event.key) stopHolding(); });
  function releaseAim() {
    stopHolding();
    stopTurning();
  }
  window.addEventListener('blur', releaseAim);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAim(); });
  dragonArt.addEventListener('load', () => draw());
  new ResizeObserver(sizeField).observe(canvas);

  shootButton.addEventListener('click', shoot);
  launch.addEventListener('click', startRound);
  retry.addEventListener('click', startRound);
  for (const button of [byId('arcade-back'), claim]) button.addEventListener('click', () => showOffice(true));
  collect.addEventListener('click', () => {
    if (rewardClaimed || !qualifyingScore()) return;
    balikProgress.collect('8');
    rewardClaimed = true;
    officeAudio.cue('click');
    showOffice(true);
  });
  lift.addEventListener('click', () => elevator.open());
  byId('reset').addEventListener('click', () => {
    elevator.reset();
    showOffice(true);
  });
  pressure.max = shotLimit;
  byId('arcade-record').textContent = targetScore;
  balikSound.bindSpeaker(byId('arcade-sound'));
  officeCabinet.standby(byId('office-monitor'));
  showOffice();
})();
