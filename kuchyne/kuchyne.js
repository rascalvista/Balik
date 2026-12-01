(() => {
  'use strict';

  const find = selector => document.querySelector(selector);
  const asset = name => `art/${name}.png`;
  const game = find('.game');
  const board = find('.kitchen');
  const actor = find('.actor');
  const sprite = find('.player-sprite');
  const heldStack = actor.querySelector('.carry-stack');
  const stationLabel = find('.station');
  const burnerControls = find('.burner-controls');
  const burnerFocus = find('.burner-focus');
  const plateFocus = find('.plate-focus');
  const guideTarget = find('.guide-target');
  const cook = find('.cook');
  const cookCarry = find('.cook-carry');
  const preview = find('.recipe-preview');
  const kitchenFloor = find('.kitchen-floor-cover');
  const kitchenLift = find('.kitchen-lift');
  const liftReturn = find('.lift-return');
  const handoff = find('.handoff');
  const action = find('.action');
  const actionLabel = find('.action-label');
  const actionGlyph = find('.action-glyph');
  const tickets = find('.tickets');
  const served = find('.served');
  const panel = find('#kitchen-panel');
  const panelTitle = find('#panel-title');
  const panelBody = find('.panel-body');
  const panelClose = find('.panel-close');
  const stick = find('.stick');
  const menuToggle = find('#balik-menu-toggle');
  const statusName = find('.status-name');
  const statusMessage = find('.status-message');

  const ingredients = {
    egg: [balikT("Vejce"), 'raw-egg'], pasta: [balikT("Těstoviny"), 'pasta'], sauce: [balikT("Omáčka"), 'sauce'],
    water: [balikT("Voda"), 'water'], veg: [balikT("Zelenina"), 'tomato'], choppedVeg: [balikT("Nakrájená zelenina"), 'chopped-veg'],
    beef: [balikT("Hovězí"), 'beef'], spice: [balikT("Koření"), 'spice'], ham: [balikT("Šunka"), 'ham'], choppedHam: [balikT("Nakrájená šunka"), 'chopped-ham'],
    cheese: [balikT("Sýr"), 'cheese'], choppedCheese: [balikT("Nakrájený sýr"), 'chopped-cheese'],
    rice: [balikT("Rýže"), 'rice'], chicken: [balikT("Kuřecí"), 'chicken'], choppedChicken: [balikT("Nakrájené kuřecí"), 'chopped-chicken']
  };
  const chopped = {veg: 'choppedVeg', ham: 'choppedHam', chicken: 'choppedChicken', cheese: 'choppedCheese'};
  const prepNames = {choppedVeg: balikT('zeleninu'), choppedHam: balikT("šunku"), choppedChicken: balikT("kuřecí"), choppedCheese: balikT("sýr")};
  const recipes = {
    egg: {name: balikT("Smažené vejce"), art: 'fried-egg', base: ['egg'], seconds: 5, finish: []},
    pasta: {name: balikT("Špagety"), art: 'spaghetti', base: ['pasta'], seconds: 12, finish: ['sauce'], limit: 150, pot: true},
    soup: {name: balikT("Zeleninová polévka"), art: 'soup', base: ['water', 'choppedVeg'], seconds: 15, finish: [], limit: 175, pot: true},
    steak: {name: balikT("Steak"), art: 'steak', base: ['beef'], seconds: 10, finish: ['spice'], limit: 150},
    omelet: {name: balikT("Omeleta"), art: 'omelet', base: ['egg', 'choppedHam', 'choppedCheese'], seconds: 8, finish: [], limit: 185},
    risotto: {name: balikT("Kuřecí rizoto"), art: 'risotto', base: ['rice', 'choppedChicken', 'veg'], substitutes: {choppedVeg: 'veg'}, seconds: 18, finish: [], limit: 210, pot: true}
  };
  const queue = ['egg', 'pasta', 'steak', 'soup', 'omelet', 'risotto'];
  const readyGrace = 45;
  const pantry = ['pasta', 'sauce', 'water', 'spice', 'rice'];
  const fridge = ['egg', 'veg', 'beef', 'ham', 'cheese', 'chicken'];
  const burnerRows = [41.2, 45.5, 49.7, 54];
  const stove = {type: 'stove', name: balikT("Sporák"), x: 20.3, label: [10, 31]};
  const counters = [39.4, 46.1, 52.5].map((y, index) => ({type: 'plate', index, name: balikT("Talíř {0}", index + 1), x: 76.6, y, label: [84, 58.7]}));
  const cuttingSides = [[48, 38.7, 4, 34], [48, 64.5, 0, 34], [32, 52.5, 2, 22], [65, 52.5, 6, 22]];
  const coachHome = [34, 77.2];
  const stations = [
    {type: 'stock', name: balikT("Špajz"), items: pantry, x: 25, y: 32.9, label: [25, 27]},
    {type: 'stock', name: balikT("Lednice"), items: fridge, x: 49.2, y: 33.4, label: [49.5, 12.4]},
    {type: 'serve', name: balikT("Výdej"), x: 77.5, y: 32.7, label: [77.4, 24.6]},
    ...cuttingSides.map(([x, y, facing, reach]) => ({type: 'chop', name: balikT("Prkénko"), x, y, facing, reach, label: [48, 57.8]})),
    {type: 'trash', name: balikT("Koš"), x: 16, y: 75.5, label: [10, 69.4]},
    stove, ...counters
  ];
  const obstacles = [[2, 15.5, 29, 66.6], [34.4, 62, 40.2, 61.8], [80.2, 96.7, 32, 67.5], [4, 14.1, 71.3, 80.2], [29.8, 70, 77.1, 90]];
  const directionNames = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
  const walkRows = [4, 3, 2, 1, 0, 7, 6, 5];
  const actionRows = [2, 1, 1, 1, 0, 3, 3, 3];
  const turn = Math.PI / 4;
  const marks = directionNames.map((_, index) => {
    const mark = document.createElement('span');
    mark.className = 'stick-mark';
    mark.style.setProperty('--angle', `${index * 45}deg`);
    find('.stick-marks').append(mark);
    return mark;
  });

  function place(element, x, y) {
    element.style.left = `${x}%`;
    element.style.top = `${y}%`;
  }

  function effect(x, y) {
    const element = document.createElement('div');
    element.className = 'work-item';
    place(element, x, y);
    const image = document.createElement('img');
    image.alt = '';
    const time = document.createElement('span');
    element.append(image, time);
    find('.kitchen-effects').append(element);
    return {element, image, time};
  }

  const stoveViews = burnerRows.map(y => {
    const pan = document.createElement('img');
    pan.className = 'burner-pan';
    pan.src = asset('pan');
    pan.alt = '';
    place(pan, 9.35, y);
    find('.kitchen-effects').append(pan);
    const view = effect(9.35, y);
    view.element.classList.add('stove-item');
    return {...view, vessel: pan};
  });
  const burnerButtons = burnerRows.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', balikT("Plotýnka {0}", index + 1));
    const itemId = `burner-item-${index + 1}`;
    const statusId = `burner-status-${index + 1}`;
    button.setAttribute('aria-describedby', `${itemId} ${statusId}`);
    button.innerHTML = `<span class="burner-number">${index + 1}</span><span class="burner-item" id="${itemId}"></span><span class="burner-status" id="${statusId}"></span>`;
    button.addEventListener('click', () => selectBurner(index));
    burnerControls.append(button);
    return {button, item: button.querySelector('.burner-item'), status: button.lastElementChild};
  });
  const plateViews = counters.map(station => {
    const view = effect(87.3, station.y);
    view.element.classList.add('plate-item');
    return view;
  });
  const boardView = effect(46, 45.3);
  const keys = new Set();
  let state;
  let nearby;
  let pointer;
  let touchDirection = -1;
  let lastTime;
  let lastAction;
  let guideStep;

  for (const surface of [game, panel]) {
    const taps = new Map();
    surface.addEventListener('touchstart', event => {
      for (const touch of event.changedTouches) {
        const button = touch.target.closest?.('button');
        taps.set(touch.identifier, {button, x: touch.clientX, y: touch.clientY});
      }
    }, {passive: true});
    surface.addEventListener('touchmove', event => {
      for (const touch of event.changedTouches) {
        const tap = taps.get(touch.identifier);
        if (tap && Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > 12) taps.delete(touch.identifier);
      }
    }, {passive: true});
    surface.addEventListener('touchend', event => {
      for (const touch of event.changedTouches) {
        const tap = taps.get(touch.identifier);
        taps.delete(touch.identifier);
        if (!tap || !event.cancelable) continue;
        // Handle the tap once while suppressing Safari's synthesized tap and double-tap zoom.
        event.preventDefault();
        if (tap.button && !tap.button.disabled && tap.button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) {
          tap.button.click();
        }
      }
    }, {passive: false});
    surface.addEventListener('touchcancel', event => {
      for (const touch of event.changedTouches) taps.delete(touch.identifier);
    }, {passive: true});
    surface.addEventListener('contextmenu', event => event.preventDefault());
  }

  function item(kind) { return {kind}; }
  function dish(key, count = 0) { return {key, count}; }
  function picture(food, plated = food.plated) {
    if (food.burned) return 'burned';
    if (!food.key) return ingredients[food.kind][1];
    const art = recipes[food.key].art;
    return plated ? art : `${art}-cooking`;
  }
  function nameOf(food) { return food.burned ? balikT("Připálené jídlo") : food.key ? recipes[food.key].name : ingredients[food.kind][0]; }
  function timeText(seconds) {
    const whole = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  }

  function say(name, message) {
    statusName.textContent = name;
    statusMessage.textContent = message;
    if (name === balikT("Kurýr")) balikSound.speak(message, 'courier');
    if (name === balikT("Kuchtík")) balikSound.speak(message, 'cook');
  }

  const sound = kitchenAudio.cue;

  function openPanel(title, closeLabel = balikT("Zavřít")) {
    panelTitle.textContent = title;
    panelClose.textContent = closeLabel;
    panelClose.classList.remove('balik-forward');
    panelBody.replaceChildren();
    if (!panel.open) panel.showModal();
  }
  function panelButton(label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', onClick);
    panelBody.append(button);
    return button;
  }

  function openCoach() {
    if (state.scene || state.reward) return;
    const canDemonstrate = !state.started;
    openPanel(balikT("Kuchtík"), canDemonstrate ? balikT("Přeskočit ukázku") : balikT("Jdeme vařit"));
    panelClose.classList.add('balik-forward');
    const text = document.createElement('p');
    text.className = 'cook-intro';
    const portrait = document.createElement('img');
    portrait.src = `${asset('cook')}?v=2`;
    portrait.alt = '';
    const line = canDemonstrate ? balikT("Ukážu ti, jak usmažit a vydat první vejce.") : balikT("Palcem táhni po levém ovladači. Šipka ti ukáže, kam jít.");
    text.append(portrait, line);
    balikSound.speak(line, 'cook');
    const steps = document.createElement('ol');
    steps.className = 'cook-steps';
    for (const [icon, label] of [['raw-egg', balikT("Vezmi vejce")], ['pan', balikT("Usmaž ho")], ['fried-egg', balikT("Dej na talíř")], ['cloche', balikT("Odnes do výdeje")]]) {
      const step = document.createElement('li');
      const image = document.createElement('img');
      image.src = asset(icon);
      image.alt = '';
      step.append(image, label);
      steps.append(step);
    }
    panelBody.append(text, steps);
    if (canDemonstrate) {
      const demo = panelButton(balikT("Předveď mi to"), runDemo);
      demo.classList.add('balik-forward');
      demo.focus();
    }
  }
  cook.addEventListener('click', openCoach);

  function viewRecipe(key) {
    if (state.scene || state.reward) return;
    const recipe = recipes[key];
    setPreview(key);
    openPanel(recipe.name);
    const list = document.createElement('ol');
    const prep = recipe.base.filter(kind => prepNames[kind]);
    for (const step of [
      ...prep.map(kind => balikT("Na prkénku nakrájej {0} a pak surovinu zvedni.", prepNames[kind])),
      balikT("Do {0} na volné plotýnce patří {1}.", recipe.pot ? balikT('hrnce') : balikT("pánve"), recipe.base.map(kind => ingredients[kind][0].toLowerCase()).join(' + ')),
      balikT("Po vložení poslední suroviny se spustí vaření. Po {0} s jídlo zvedni.", recipe.seconds),
      balikT("Polož jídlo na prázdný talíř na pultu vpravo."),
      ...recipe.finish.map(kind => balikT("K jídlu na talíři přidej {0}.", kind === 'sauce' ? balikT("omáčku") : balikT("koření"))),
      balikT("Zvedni talíř a polož ho do výdejního okénka.")
    ]) {
      const li = document.createElement('li');
      li.textContent = step;
      list.append(li);
    }
    panelBody.append(list);
  }

  function setPreview(key) {
    if (!key || preview.dataset.recipe === key) return;
    const recipe = recipes[key];
    preview.dataset.recipe = key;
    preview.setAttribute('aria-label', balikT("Obrázkový recept – {0}", recipe.name));
    const ingredientsRow = [...recipe.base, ...recipe.finish].map(kind => {
      const [name, image] = ingredients[kind];
      return `<img src="${asset(image)}" alt="${name}">`;
    });
    const stages = [recipe.pot ? ['pot', balikT("Hrnec")] : ['pan', balikT("Pánev")], [recipe.art, balikT("Talíř")], ['cloche', balikT("Výdej")]];
    preview.innerHTML = `<strong>${recipe.name}</strong><span class="recipe-preview-row">${ingredientsRow.join('')}</span>` +
      `<span class="recipe-preview-row">${stages.map(([image, name]) => `<img src="${asset(image)}" alt="${name}">`).join('<span class="recipe-arrow" aria-hidden="true">›</span>')}</span>`;
  }
  preview.addEventListener('click', () => {
    if (preview.dataset.recipe) viewRecipe(preview.dataset.recipe);
  });

  function openTicket(key) {
    const recipe = recipes[key];
    const wrapper = document.createElement('li');
    wrapper.className = 'ticket';
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', balikT('{0} – recept', recipe.name));
    button.innerHTML = `<img src="${asset(recipe.art)}" alt=""><span class="ticket-copy"><strong class="dish">${recipe.name}</strong><span class="order-time"></span></span><span class="progress"><span></span></span>`;
    button.addEventListener('click', () => viewRecipe(key));
    wrapper.append(button);
    tickets.append(wrapper);
    const duration = key === 'egg' ? 0 : recipe.limit * 1.5;
    return {key, duration, until: state.time + duration, wrapper, time: button.querySelector('.order-time'), fill: button.querySelector('.progress span')};
  }
  function refill() {
    const count = state.completed === 0 ? 1 : 2;
    while (state.orders.length < count && state.next < queue.length) {
      state.orders.push(openTicket(queue[state.next++]));
    }
    state.orders.forEach((order, index) => order.wrapper.classList.toggle('is-current', index === 0));
    if (!state.orders.some(order => order.key === preview.dataset.recipe)) setPreview(state.orders[0]?.key);
    served.innerHTML = balikT("Vydáno <strong>{0} / {1}</strong>", state.completed, queue.length);
  }

  function moveItem(food, gesture, cue) {
    state.held = food;
    renderCarry();
    if (food?.key) setPreview(food.key);
    else if (food?.kind) {
      const possible = state.orders.filter(({key}) => {
        const recipe = recipes[key];
        const kind = recipe.substitutes?.[food.kind] ?? food.kind;
        return recipe.base.includes(kind) || recipe.base.includes(chopped[kind]) || recipe.finish.includes(kind);
      });
      setPreview((possible.find(({key}) => key === preview.dataset.recipe) ?? possible[0])?.key);
    }
    state.gesture = {time: state.time, gesture};
    sound(cue);
  }
  function invalid(message) {
    say(balikT("Kuchyně"), message);
    sound('error');
  }
  function completeDish(food) { return food.plated && !food.burned && food.count === recipes[food.key].finish.length; }
  function matchingRecipes(parts) {
    const matches = [];
    for (const {key} of state.orders) {
      const recipe = recipes[key];
      const missing = new Set(recipe.base);
      if (parts.every(kind => missing.delete(recipe.substitutes?.[kind] ?? kind))) {
        matches.push({key, recipe, missing: [...missing]});
      }
    }
    return matches;
  }

  function stockAction(station) {
    if (state.held) {
      if (!station.items.includes(state.held.kind)) return [balikT("Odlož"), 'cloche'];
      return [balikT("Vrátit"), picture(state.held), () => {
        say(station.name, balikT("Vráceno. {0} je zase na místě.", nameOf(state.held)));
        moveItem(null, 'put', 'put');
      }];
    }
    return [balikT("Zvednout"), station.items === fridge ? 'raw-egg' : 'pasta', () => {
      openPanel(station.name);
      for (const kind of station.items) {
        const [name, art] = ingredients[kind];
        const option = panelButton(name, () => {
          panel.close();
          moveItem(item(kind), 'take', 'pickup');
          const recipe = recipes[preview.dataset.recipe];
          const advice = kind === 'veg' && preview.dataset.recipe === 'risotto'
            ? balikT("Zeleninu můžeš dát rovnou k rýži do hrnce.")
            : recipe?.base.includes(chopped[kind]) ? balikT("Prkénko je uprostřed kuchyně.") : balikT("Postup najdeš klepnutím na objednávku.");
          say(name, advice);
          refresh();
        });
        const image = document.createElement('img');
        image.src = asset(art);
        image.alt = '';
        option.prepend(image);
      }
    }];
  }

  function chopAction() {
    if (state.chopping) {
      if (state.time < state.chopping.until) return [balikT("Krájení…"), 'knife'];
      if (state.held) return [balikT("Odlož"), 'knife'];
      return [balikT("Zvednout"), picture(state.chopping.food), () => {
        const food = state.chopping.food;
        state.chopping = null;
        moveItem(food, 'take', 'pickup');
        say(balikT('V ruce'), nameOf(food));
      }];
    }
    if (!state.held || !chopped[state.held.kind]) return [balikT("Krájet"), 'knife'];
    return [balikT("Krájet"), 'knife', () => {
      state.chopping = {raw: state.held, food: item(chopped[state.held.kind]), until: state.time + 1.4};
      moveItem(null, 'chop', 'chop');
      say(balikT("Prkénko"), balikT("Jakmile je zelený ukazatel plný, surovinu můžeš zvednout."));
    }];
  }

  function burnerAction(index) {
    const burner = state.burners[index];
    if (burner.key) {
      const food = {...dish(burner.key), burned: state.completed > 0 && state.time >= burner.until + readyGrace};
      if (burner.until > state.time) return [balikT("Vaří se…"), picture(food)];
      if (state.held) return [balikT("Odlož"), picture(food)];
      return [balikT("Zvednout"), picture(food), () => {
        state.burners[index] = {parts: []};
        moveItem(food, 'take', 'pickup');
        say(balikT('V ruce'), food.burned ? balikT("Připálené jídlo. Vyhoď ho do koše.") : balikT("{0} polož na prázdný talíř na pultu vpravo.", nameOf(food)));
      }];
    }
    if (state.held) {
      const part = state.held.kind;
      return [balikT("Položit"), picture(state.held), () => {
        const parts = [...burner.parts, part];
        const matches = matchingRecipes(parts);
        if (!matches.length) return invalid(balikT("Tahle surovina se sem nehodí. Klepnutím na objednávku otevřeš recept."));
        moveItem(null, 'put', 'put');
        const ready = matches.find(match => !match.missing.length);
        setPreview((ready ?? matches[0]).key);
        if (ready) {
          const {key, recipe} = ready;
          state.burners[index] = {key, until: state.time + recipe.seconds, notified: false};
          say(balikT("Plotýnka {0}", index + 1), balikT("{0} se vaří. Mezitím můžeš připravit další objednávku.", recipe.name));
        } else {
          burner.parts = parts;
          burner.pot = matches.every(({recipe}) => recipe.pot);
          const {missing} = matches[0];
          say(balikT("Plotýnka {0}", index + 1), balikT("Ještě chybí {0}.", missing.map(kind => ingredients[kind][0].toLowerCase()).join(' + ')));
        }
      }];
    }
    if (!burner.parts.length) return [balikT("Položit"), 'pan'];
    return [balikT("Zvednout"), picture(item(burner.parts[burner.parts.length - 1])), () => {
      const food = item(burner.parts.pop());
      moveItem(food, 'take', 'pickup');
      say(balikT('V ruce'), nameOf(food));
    }];
  }

  function plateAction(index) {
    const plate = state.plates[index];
    if (!plate && state.held?.key && !state.held.burned) return [state.held.plated ? balikT("Odložit") : balikT("Na talíř"), recipes[state.held.key].art, () => {
      const food = state.held;
      state.plates[index] = {...food, plated: true};
      moveItem(null, 'put', 'put');
      const next = recipes[food.key].finish[food.count];
      say(balikT("Talíř"), next ? balikT("Ještě chybí {0}.", ingredients[next][0].toLowerCase()) : balikT("Zvedni talíř a odnes ho do výdeje."));
    }];
    if (plate && !state.held) return [balikT("Zvednout talíř"), picture(plate), () => {
      state.plates[index] = null;
      moveItem(plate, 'take', 'pickup');
      say(balikT('V ruce'), balikT("Talíř s jídlem · {0}.", nameOf(plate)));
    }];
    const finish = plate && recipes[plate.key].finish[plate.count];
    if (finish && state.held?.kind === finish) return [balikT("Přidat"), picture(state.held), () => {
      plate.count++;
      moveItem(null, 'put', 'put');
      say(balikT("Kompletace"), balikT("Jídlo je hotové. Zvedni ho a odnes do výdeje."));
    }];
    return [balikT("Na talíř"), 'cloche'];
  }

  function serve() {
    const food = state.held;
    if (food.key && !food.burned && !food.plated) return invalid(balikT("Nejdřív polož jídlo na talíř na pultu vpravo."));
    if (!completeDish(food)) return invalid(balikT("Tohle ještě není hotové jídlo."));
    const index = state.orders.findIndex(order => order.key === food.key);
    if (index < 0) return invalid(balikT("Tohle jídlo teď nemá žádnou objednávku."));
    state.orders[index].wrapper.remove();
    state.orders.splice(index, 1);
    state.completed++;
    moveItem(null, 'put', 'serve');
    say(balikT("Výdej"), state.completed === 1 ? balikT("První jídlo je venku! Klepnutím na objednávku otevřeš další recept.") : balikT("{0} vydáno.", nameOf(food)));
    refill();
    if (state.completed === queue.length) {
      balikProgress.collect('1');
      runFinale();
    }
  }

  function details(station) {
    if (!station) return [balikT("Akce"), 'cloche'];
    if (station.type === 'stock') return stockAction(station);
    if (station.type === 'chop') return chopAction();
    if (station === stove) return burnerAction(state.selectedBurner);
    if (station.type === 'plate') return plateAction(station.index);
    if (station.type === 'serve') return [balikT("Položit"), state.held ? picture(state.held) : 'cloche', state.held && serve];
    if (station.type === 'trash') return [balikT("Vyhodit"), 'burned', state.held && (() => {
      moveItem(null, 'put', 'put');
      say(balikT("Koš"), balikT("Prázdné ruce. Můžeš pokračovat."));
    })];
    return [balikT("Akce"), 'cloche'];
  }

  function nearest() {
    let best = null;
    let shortest = Infinity;
    for (const station of stations) {
      const y = station === stove ? Math.min(58, Math.max(38, state.y)) : station.y;
      // The actor's position is at their feet. Align plate interactions with their hands.
      const dy = (state.y - y) * board.clientHeight / 100 - (station.type === 'plate' ? 24 : 0);
      const distance = Math.hypot((state.x - station.x) * board.clientWidth / 100, dy);
      const reach = station.reach ?? (station === stove ? 46 : station.type === 'plate' ? 25 : 34);
      if (distance < shortest && distance < reach) {
        shortest = distance;
        best = station;
      }
    }
    return best;
  }

  function markBurner() {
    burnerButtons.forEach(({button}, index) => button.setAttribute('aria-pressed', String(index === state.selectedBurner)));
    place(burnerFocus, 9.35, burnerRows[state.selectedBurner]);
  }

  function selectBurner(index) {
    if (nearest() !== stove) return;
    state.selectedBurner = index;
    const burner = state.burners[index];
    if (burner.key) setPreview(burner.key);
    else if (burner.parts.length) setPreview(matchingRecipes(burner.parts)[0]?.key);
    markBurner();
    refresh();
  }

  function updateGuide() {
    guideTarget.hidden = state.completed > 0;
    if (state.completed > 0) return;
    const held = state.held;
    const plated = state.plates.findIndex(food => food?.key === 'egg');
    const inPan = state.burners.findIndex(burner => burner.key === 'egg');
    let step, hint, x, y;
    if (held?.key === 'egg') {
      if (held.plated) [step, hint, x, y] = ['serve', balikT("Odnes talíř k výdeji nahoře vpravo."), 77.4, 23.5];
      else [step, hint, x, y] = ['plate', balikT("Polož vejce na volný talíř vpravo."), 87.3, counters[0].y - 3.6];
    } else if (plated >= 0) {
      [step, hint, x, y] = ['pickup', balikT("Zvedni talíř s vejcem."), 87.3, counters[plated].y - 3.6];
    } else if (inPan >= 0) {
      const ready = state.burners[inPan].until <= state.time;
      [step, hint, x, y] = [ready ? 'ready' : 'cooking', ready ? balikT("Vejce je hotové. Zvedni ho z pánve.") : balikT("Vejce se smaží. Počkej, až se ukáže Hotovo."), 5, burnerRows[inPan]];
    } else if (held?.kind === 'egg') {
      [step, hint, x, y] = ['stove', balikT("Dojdi ke sporáku vlevo a polož vejce na pánev."), 9.3, 38.2];
    } else {
      [step, hint, x, y] = ['fridge', balikT("Dojdi k lednici nahoře a zvedni vejce."), 49.5, 30.7];
    }
    if (step === guideStep) return;
    guideStep = step;
    place(guideTarget, x, y);
    say(balikT("Kuchtík"), hint);
  }

  function refresh() {
    const station = nearest();
    if (station !== nearby) {
      nearby = station;
      if (station === stove && state.held?.kind) {
        const accepts = burner => !burner.key && burner.parts.length &&
          matchingRecipes([...burner.parts, state.held.kind]).length;
        if (!accepts(state.burners[state.selectedBurner])) {
          const compatible = state.burners.map((burner, index) => accepts(burner) ? index : -1).filter(index => index >= 0);
          if (compatible.length === 1) {
            state.selectedBurner = compatible[0];
            markBurner();
          }
        }
      }
      stationLabel.hidden = !station;
      burnerControls.hidden = burnerFocus.hidden = station !== stove;
      plateFocus.hidden = station?.type !== 'plate';
      if (station?.type === 'plate') place(plateFocus, 87.3, station.y);
      if (station) {
        place(stationLabel, ...station.label);
        stationLabel.textContent = station.name;
      }
    }
    const [label, icon, callback] = details(station);
    const signature = `${label}/${icon}/${!!callback}`;
    if (signature !== lastAction) {
      actionLabel.textContent = label;
      actionGlyph.style.backgroundImage = `url('${asset(icon)}')`;
      action.disabled = !callback;
      lastAction = signature;
    }
    updateGuide();
  }

  function showWork(view, food, text, mode = '') {
    const icon = view.element.classList.contains('has-pot') && food?.kind === 'water' ? 'water-in-pot' : food && picture(food, false);
    const source = icon ? asset(icon) : '';
    if (food && view.image.getAttribute('src') !== source) view.image.src = source;
    view.image.hidden = !food;
    if (view.time.textContent !== text) view.time.textContent = text;
    view.time.hidden = !text;
    view.element.hidden = !food && !text;
    if (view.element.dataset.mode !== mode) view.element.dataset.mode = mode;
  }
  function showBurnerStatus(index, name, text = '', mode = '') {
    const {button, item, status} = burnerButtons[index];
    if (item.textContent !== name) item.textContent = name;
    if (status.textContent !== text) status.textContent = text;
    if (button.dataset.mode !== mode) button.dataset.mode = mode;
  }
  function tickTimers() {
    for (const order of state.orders) {
      if (!order.duration) {
        if (order.time.textContent !== balikT("Zaučení")) order.time.textContent = balikT("Zaučení");
        order.fill.style.width = '100%';
        continue;
      }
      if (state.time >= order.until) {
        order.until = state.time + order.duration;
        say(balikT("Objednávka"), balikT("Čas vypršel. Objednávka se obnovila."));
      }
      const seconds = order.until - state.time;
      const percent = seconds / order.duration;
      const timer = timeText(seconds);
      if (order.time.textContent !== timer) order.time.textContent = timer;
      order.fill.style.width = `${percent * 100}%`;
      order.wrapper.classList.toggle('is-urgent', percent < .35);
    }
    let boiling = false;
    let frying = false;
    state.burners.forEach((burner, index) => {
      const view = stoveViews[index];
      const pot = burner.key ? recipes[burner.key].pot : burner.parts.length && burner.pot;
      const vessel = asset(pot ? 'pot' : 'pan');
      if (view.vessel.getAttribute('src') !== vessel) view.vessel.src = vessel;
      view.vessel.classList.toggle('is-pot', Boolean(pot));
      view.element.classList.toggle('has-pot', Boolean(pot));
      if (!burner.key) {
        const latest = burner.parts[burner.parts.length - 1];
        showWork(view, latest ? item(latest) : null, '');
        showBurnerStatus(index, latest ? ingredients[latest][0] : balikT("Volná"), latest ? balikT("Čeká") : '');
        return;
      }
      const remaining = burner.until - state.time;
      if (remaining > 0) {
        if (pot) boiling = true;
        else frying = true;
        const time = timeText(remaining);
        showWork(view, dish(burner.key), time, 'cooking');
        showBurnerStatus(index, recipes[burner.key].name, time, 'cooking');
      } else if (state.completed > 0 && remaining <= -readyGrace) {
        showWork(view, {...dish(burner.key), burned: true}, '', 'burned');
        showBurnerStatus(index, recipes[burner.key].name, balikT("Připáleno"), 'burned');
      } else {
        showWork(view, dish(burner.key), balikT("Hotovo"), 'ready');
        showBurnerStatus(index, recipes[burner.key].name, balikT("Hotovo"), 'ready');
        if (!burner.notified) {
          burner.notified = true;
          sound('ready');
        }
      }
    });
    kitchenAudio.setHeat(boiling, frying);
    state.plates.forEach((food, index) => showWork(plateViews[index], food, ''));
    const work = state.chopping;
    const cut = work ? Math.min(100, Math.round((1 - (work.until - state.time) / 1.4) * 100)) : 0;
    showWork(boardView, work && (state.time < work.until ? work.raw : work.food), work ? `${cut} %` : '', work ? 'ready' : '');
  }

  function useAction() {
    if (state.scene || state.reward || panel.open || find('#balik-menu')?.open) return;
    const station = nearest();
    const [, , callback] = details(station);
    if (!callback) return;
    state.started = true;
    state.facing = closestDirection(station);
    callback();
    if (state.scene) return;
    refresh();
    tickTimers();
  }
  action.addEventListener('click', useAction);

  function nearestAngle(dx, dy) { return (Math.round(Math.atan2(dx, -dy) / turn) + 8) % 8; }
  function closestDirection(station) {
    if (station === stove) return 6;
    if (station.type === 'plate') return 2;
    if (station.type === 'chop') return station.facing;
    if (station.type === 'trash') return 6;
    return 0;
  }
  function sticks(index, x = 0, y = 0) {
    stick.style.setProperty('--stick-x', `${x}px`);
    stick.style.setProperty('--stick-y', `${y}px`);
    if (index < 0) delete stick.dataset.direction;
    else stick.dataset.direction = directionNames[index];
    marks.forEach((mark, step) => mark.classList.toggle('is-active', step === index));
  }
  function slide(event) {
    if (event.pointerId !== pointer) return;
    const bounds = stick.getBoundingClientRect();
    const dx = event.clientX - bounds.left - bounds.width / 2;
    const dy = event.clientY - bounds.top - bounds.height / 2;
    const distance = Math.hypot(dx, dy);
    if (distance < 9) {
      touchDirection = -1;
      sticks(-1);
      return;
    }
    touchDirection = nearestAngle(dx, dy);
    const fraction = Math.min(1, bounds.width * .235 / distance);
    sticks(touchDirection, dx * fraction, dy * fraction);
  }
  function stopInput() {
    const captured = pointer;
    pointer = undefined;
    touchDirection = -1;
    keys.clear();
    sticks(-1);
    if (captured !== undefined && stick.hasPointerCapture(captured)) stick.releasePointerCapture(captured);
  }
  stick.addEventListener('pointerdown', event => {
    if (state.scene || state.reward || pointer !== undefined || event.button !== 0) return;
    pointer = event.pointerId;
    stick.setPointerCapture(pointer);
    slide(event);
  });
  stick.addEventListener('pointermove', slide);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(type, event => { if (event.pointerId === pointer) stopInput(); });
  }
  const walkKeys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'w', 'd', 's', 'a'];
  document.addEventListener('keydown', event => {
    if (state.scene || state.reward || panel.open || find('#balik-menu')?.open || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (walkKeys.includes(key)) {
      event.preventDefault();
      keys.add(key);
    } else if (/^[1-4]$/.test(key) && !event.repeat) {
      selectBurner(Number(key) - 1);
    } else if (key === 'e' && !event.repeat) {
      useAction();
    }
  });
  document.addEventListener('keyup', event => keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key));
  window.addEventListener('blur', stopInput);
  window.addEventListener('pagehide', stopInput);
  menuToggle.addEventListener('click', stopInput);

  function directionFromInput() {
    if (touchDirection >= 0) return touchDirection;
    const [north, east, south, west] = walkKeys.slice(0, 4).map((key, index) => keys.has(key) || keys.has(walkKeys[index + 4]));
    const dx = Number(east) - Number(west);
    const dy = Number(south) - Number(north);
    return dx || dy ? nearestAngle(dx, dy) : -1;
  }
  function walkable(x, y) {
    return x >= 4 && x <= 96 && y >= 30.7 && y <= 88 &&
      !obstacles.some(([left, right, top, bottom]) => x > left && x < right && y > top && y < bottom);
  }
  function drawCourier(direction, delta) {
    if (direction >= 0) {
      state.started = true;
      state.facing = direction;
      const speed = Math.min(board.clientWidth * .43, 172) * delta;
      const nextX = state.x + Math.sin(direction * turn) * speed * 100 / board.clientWidth;
      const nextY = state.y - Math.cos(direction * turn) * speed * 100 / board.clientHeight;
      if (walkable(nextX, state.y)) state.x = nextX;
      if (walkable(state.x, nextY)) state.y = nextY;
    }
    const active = state.gesture;
    const elapsed = active ? state.time - active.time : 0;
    const animateGesture = active && direction < 0 && elapsed < (active.gesture === 'chop' ? 1.4 : .43);
    const diagonal = state.facing % 2 === 1;
    let row, frame, atlas;
    if (direction >= 0 || (!animateGesture && diagonal)) {
      atlas = 'walk';
      row = walkRows[state.facing];
      frame = direction >= 0 ? Math.floor(state.time * 13) % 8 : 0;
    } else {
      atlas = 'action';
      row = actionRows[state.facing];
      if (animateGesture && active.gesture === 'put') row += 4;
      frame = !animateGesture ? (state.held ? 7 : 0) : active.gesture === 'chop' ? 1 + Math.floor(elapsed * 16) % 4 : Math.min(7, Math.floor(elapsed * 19));
    }
    if (sprite.dataset.atlas !== atlas) sprite.dataset.atlas = atlas;
    sprite.style.backgroundPosition = `${frame * 100 / 7}% ${row * 100 / 7}%`;
    actor.dataset.facing = directionNames[state.facing];
    place(actor, state.x, state.y);
  }

  const elevator = createElevatorPanel({
    floor: '1',
    destination: '2',
    onPress: () => sound('put')
  });
  liftReturn.addEventListener('click', () => elevator.open());

  function setScene(name) {
    state.scene = name;
    stopInput();
    game.classList.toggle('is-sequence', Boolean(name));
    menuToggle.disabled = Boolean(name);
    if (name) {
      kitchenAudio.setHeat(false, false);
      stationLabel.hidden = plateFocus.hidden = burnerControls.hidden = burnerFocus.hidden = guideTarget.hidden = true;
    }
    nearby = undefined;
  }

  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

  function animatePosition(element, x, y, duration, easing = 'linear') {
    const animation = element.animate([
      {left: element.style.left, top: element.style.top},
      {left: `${x}%`, top: `${y}%`}
    ], {duration, easing});
    place(element, x, y);
    return animation.finished;
  }

  async function runPath(element, path, speed) {
    element.classList.add('is-running');
    for (const [x, y] of path) {
      const dx = (x - parseFloat(element.style.left)) * board.clientWidth / 100;
      const dy = (y - parseFloat(element.style.top)) * board.clientHeight / 100;
      if (Math.hypot(dx, dy) < 1) continue;
      if (element === actor) {
        const direction = nearestAngle(dx, dy);
        actor.dataset.facing = directionNames[direction];
        sprite.dataset.atlas = 'walk';
        sprite.style.backgroundPosition = `0% ${walkRows[direction] * 100 / 7}%`;
        state.x = x;
        state.y = y;
      }
      await animatePosition(element, x, y, Math.hypot(dx, dy) / speed * 1000);
    }
    element.classList.remove('is-running');
  }

  function showCarry(stack, name, plated = false) {
    stack.hidden = !name;
    if (!name) return;
    const [plate, food] = stack.children;
    stack.classList.toggle('is-plated', plated);
    plate.hidden = !plated;
    const source = asset(name);
    if (food.getAttribute('src') !== source) food.src = source;
  }

  function renderCarry() {
    const food = state.held;
    showCarry(heldStack, food && picture(food, false), food?.plated);
    const label = !food ? balikT("Kurýr s volnýma rukama")
      : food.plated ? balikT("Kurýr nese talíř s jídlem · {0}", nameOf(food)) : balikT("Kurýr drží · {0}", nameOf(food));
    actor.setAttribute('aria-label', label);
  }

  function holdForDemo(name, plated = false) {
    showCarry(cookCarry, name, plated);
  }

  async function runDemo() {
    if (state.scene || state.started) return;
    panel.close();
    setScene('demo');
    const speed = 370;
    say(balikT("Kuchtík"), '1. V lednici vezmu vejce.');
    await runPath(cook, [[27, 68], [27, 35], [49, 34]], speed);
    holdForDemo('raw-egg');
    sound('pickup');
    await pause(330);
    say(balikT("Kuchtík"), '2. Na pánvi ho usmažím.');
    await runPath(cook, [[27, 35], [22, 43]], speed);
    holdForDemo();
    showWork(stoveViews[0], dish('egg'), balikT("Smaží se"), 'cooking');
    kitchenAudio.setHeat(false, true);
    sound('put');
    await pause(620);
    kitchenAudio.setHeat(false, false);
    showWork(stoveViews[0], dish('egg'), balikT("Hotovo"), 'ready');
    sound('ready');
    await pause(320);
    showWork(stoveViews[0], null, '');
    holdForDemo('fried-egg-cooking');
    say(balikT("Kuchtík"), '3. Hotové vejce dám na talíř.');
    await runPath(cook, [[25, 35], [76.6, 35], [76.6, counters[0].y + 2400 / board.clientHeight]], speed);
    holdForDemo();
    showWork(plateViews[0], {...dish('egg'), plated: true}, '');
    sound('put');
    await pause(440);
    showWork(plateViews[0], null, '');
    holdForDemo('fried-egg-cooking', true);
    say(balikT("Kuchtík"), '4. Talíř odnesu do výdeje.');
    await runPath(cook, [[77.5, 32.7]], speed);
    holdForDemo();
    sound('serve');
    await pause(380);
    say(balikT("Kuchtík"), balikT("Pomoz mi se šesti jídly a dám ti tlačítko 2."));
    await runPath(cook, [[70, 35], [70, 69], [34, 69], coachHome], speed);
    setScene(null);
    guideStep = null;
    tickTimers();
    refresh();
    say(balikT("Kuchtík"), balikT("Za šest jídel dostaneš tlačítko 2. Začni vejcem z lednice."));
  }

  async function runFinale() {
    setScene('finale');
    state.gesture = null;
    drawCourier(-1, 0);
    say(balikT("Kuchtík"), balikT("Všech šest jídel je venku. Nesu ti tlačítko 2!"));
    await runPath(cook, [[27, 68], [27, 35], [Math.min(73, state.x - 7), state.y + 5]], 350);

    say(balikT("Kuchtík"), balikT("Díky za pomoc. Tady máš tlačítko 2."));
    place(handoff, parseFloat(cook.style.left) + 3, parseFloat(cook.style.top) - 24 * 100 / board.clientHeight);
    handoff.hidden = false;
    await animatePosition(handoff, state.x, state.y - 28 * 100 / board.clientHeight, 570, 'ease-in-out');
    sound('ready');
    await pause(430);
    handoff.hidden = true;

    preview.hidden = true;
    kitchenFloor.hidden = true;
    kitchenLift.hidden = false;
    await pause(160);
    kitchenLift.classList.add('is-open');
    sound('put');
    say(balikT("Kurýr"), balikT("Výtah je otevřený. Zacvaknu tlačítko 2 do panelu."));
    await pause(360);
    const walkingSpeed = Math.min(board.clientWidth * .4, 165);
    await runPath(actor, [[71.5, 35], [71.5, 69], [50, 69], [50, 94]], walkingSpeed);
    actor.hidden = true;
    state.reward = true;
    setScene(null);
    game.classList.add('is-finished');
    liftReturn.hidden = false;
    elevator.open();
  }

  function update(timestamp) {
    const delta = lastTime === undefined ? 0 : Math.min(.05, (timestamp - lastTime) / 1000);
    lastTime = timestamp;
    const paused = document.hidden || panel.open || find('#balik-menu')?.open;
    if (paused && !state.scene) kitchenAudio.setHeat(false, false);
    if (!state.scene && !state.reward && !paused) {
      const direction = directionFromInput();
      if (state.started) state.time += delta;
      drawCourier(direction, delta);
      tickTimers();
      refresh();
    }
    requestAnimationFrame(update);
  }

  function reset(resume = false) {
    if (state?.scene) return;
    stopInput();
    elevator.reset();
    guideStep = null;
    tickets.replaceChildren();
    state = {x: 50, y: 73.4, facing: 0, held: null, gesture: null, chopping: null, time: 0, started: false,
      completed: 0, next: 0, orders: [], selectedBurner: 0, burners: burnerRows.map(() => ({parts: []})), plates: counters.map(() => null), reward: false};
    renderCarry();
    game.classList.remove('is-finished');
    kitchenLift.classList.remove('is-open');
    kitchenLift.hidden = liftReturn.hidden = handoff.hidden = true;
    preview.hidden = actor.hidden = kitchenFloor.hidden = false;
    place(cook, ...coachHome);
    markBurner();
    const checkpoint = resume ? balikProgress.checkpoint('1') : 'playing';
    if (checkpoint === 'carrying' || checkpoint === 'installed') {
      state.completed = queue.length;
      state.reward = true;
      game.classList.add('is-finished');
      preview.hidden = kitchenFloor.hidden = actor.hidden = true;
      kitchenLift.hidden = liftReturn.hidden = false;
      kitchenLift.classList.add('is-open');
      say(balikT("Kurýr"), checkpoint === 'carrying' ? balikT("Mám tlačítko 2. Zacvaknu ho ve výtahu.") : balikT("Kuchyně je hotová. Výtahem můžu do restaurace."));
      refresh();
      return;
    }
    refill();
    drawCourier(-1, 0);
    tickTimers();
    refresh();
    openCoach();
  }
  find('#reset').addEventListener('click', () => reset());
  reset(true);
  requestAnimationFrame(update);
})();
