'use strict';

const officeCabinet = (() => {
  const palette = {
    A: {name: balikT("červená"), shades: ['#561834', '#a72042', '#ed3954', '#ff7470', '#ffcec0'], glyph: ['010', '111', '010']},
    B: {name: balikT("zelená"), shades: ['#124630', '#167c44', '#36bb54', '#8fe874', '#e5ffb3'], glyph: ['010', '110', '011']},
    C: {name: balikT("modrá"), shades: ['#1c2f74', '#2453b7', '#4185f9', '#78bcff', '#d3f3ff'], glyph: ['111', '100', '111']},
    D: {name: balikT("žlutá"), shades: ['#693619', '#a66617', '#e3ab30', '#ffe055', '#fff7b6'], glyph: ['100', '111', '001']},
    E: {name: balikT("fialová"), shades: ['#401f71', '#6d3c9c', '#a363d6', '#d898ff', '#f8d7ff'], glyph: ['101', '010', '101']},
    F: {name: balikT("oranžová"), shades: ['#6b2b20', '#b34e25', '#f07b37', '#ffac5f', '#ffe1af'], glyph: ['110', '011', '000']},
    G: {name: balikT("tyrkysová"), shades: ['#174851', '#197d80', '#36baba', '#74e3dd', '#d6fff5'], glyph: ['101', '111', '000']},
  };

  function layer(width, height = width) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  }

  function orb({shades, glyph}) {
    const pen = layer(32);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const r = Math.hypot(x - 15.5, y - 15.5);
        if (r > 15.25) continue;
        const light = x + y < 30;
        let tone = 2;
        if (r > 14.2) tone = light ? 3 : 0;
        else if (r > 12.6) tone = light ? 4 : 2;
        else if (r > 11) tone = light ? 3 : 1;
        else if (r > 8.5) tone = light ? 2 : 0;
        else if (x + y > 30) tone = 1;
        pen.fillStyle = shades[tone];
        pen.fillRect(x, y, 1, 1);
      }
    }
    pen.fillStyle = shades[4];
    pen.fillRect(6, 10, 3, 3);
    pen.fillRect(8, 7, 4, 4);
    pen.fillRect(12, 6, 3, 2);
    pen.fillStyle = '#fffbdc';
    pen.fillRect(8, 8, 2, 2);
    pen.fillStyle = shades[3];
    pen.fillRect(20, 24, 4, 2);
    pen.fillRect(24, 22, 2, 2);
    pen.fillStyle = shades[4] + 'a8';
    for (const [y, row] of glyph.entries()) {
      for (const [x, bit] of [...row].entries()) {
        if (bit === '1') pen.fillRect(13 + x * 2, 13 + y * 2, 2, 2);
      }
    }
    return pen.canvas;
  }

  const sprites = Object.fromEntries(Object.entries(palette).map(([color, tones]) => [color, orb(tones)]));

  function bubble(pen, color, x, y, size = 44) {
    pen.drawImage(sprites[color], Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }

  function field(pen, width, height, danger) {
    pen.imageSmoothingEnabled = false;
    pen.fillStyle = '#090c22a8';
    pen.fillRect(9, 0, width - 18, 14);
    pen.fillStyle = '#dda96f';
    pen.fillRect(12, 10, width - 24, 2);
    pen.fillStyle = '#6e4650';
    pen.fillRect(12, 12, width - 24, 2);
    for (let x = 24; x < width - 18; x += 24) {
      pen.fillStyle = '#a97d69';
      pen.fillRect(x, 4, 4, 4);
      pen.fillStyle = '#ffe3ad';
      pen.fillRect(x, 4, 2, 2);
    }

    pen.fillStyle = '#0b1424ab';
    pen.fillRect(10, danger + 19, width - 20, 4);
    for (let x = 14; x < width - 16; x += 15) {
      pen.fillStyle = '#d2a577';
      pen.fillRect(x, danger + 20, 8, 2);
    }
    const deck = pen.createLinearGradient(0, height - 65, 0, height);
    deck.addColorStop(0, '#15223500');
    deck.addColorStop(.8, '#171a2dda');
    deck.addColorStop(1, '#0d0e20');
    pen.fillStyle = deck;
    pen.fillRect(12, height - 65, width - 24, 65);
    pen.fillStyle = '#47364b';
    pen.fillRect(12, height - 8, width - 24, 8);
    pen.fillStyle = '#d49a5a';
    pen.fillRect(12, height - 8, width - 24, 2);
  }

  const mechanism = (() => {
    const pen = layer(78, 42);
    const bands = [
      [1, 33, 76, 8, '#1e1529'], [4, 31, 70, 8, '#51253e'], [5, 31, 68, 2, '#e5a26d'],
      [10, 26, 58, 9, '#a25855'], [12, 25, 54, 3, '#ffd794'],
      [15, 17, 48, 11, '#3b2235'], [17, 18, 44, 6, '#ca7959'],
      [21, 12, 36, 12, '#efaf71'], [24, 11, 30, 3, '#ffde9b'],
      [24, 13, 30, 9, '#734658'], [28, 6, 22, 11, '#432a3a'],
      [31, 3, 16, 12, '#a56b64'], [32, 4, 14, 2, '#ffdda4'],
    ];
    for (const [x, y, w, h, color] of bands) {
      pen.fillStyle = color;
      pen.fillRect(x, y, w, h);
    }
    pen.fillStyle = '#ffda9c';
    for (const x of [13, 26, 37, 49, 62]) {
      pen.fillRect(x, 29, 3, 1);
      pen.fillRect(x, 35, 2, 1);
    }
    return pen.canvas;
  })();

  function launcher(pen, x, y, angle) {
    pen.drawImage(mechanism, x - 76, y - 17, 152, 82);
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.fillStyle = '#130d24';
    pen.fillRect(-17, -55, 34, 63);
    pen.fillStyle = '#dc9268';
    pen.fillRect(-14, -55, 28, 49);
    pen.fillStyle = '#ffcf86';
    pen.fillRect(-10, -55, 4, 49);
    pen.fillStyle = '#8f4e60';
    pen.fillRect(6, -55, 8, 49);
    pen.fillStyle = '#eeb077';
    pen.fillRect(-19, -55, 38, 9);
    pen.fillStyle = '#ffe1a3';
    pen.fillRect(-18, -55, 36, 2);
    pen.fillStyle = '#35253f';
    pen.fillRect(-18, -47, 36, 2);
    pen.fillRect(-14, -39, 28, 3);
    pen.fillStyle = '#3a2851';
    pen.fillRect(-3, -63, 6, 8);
    pen.fillStyle = '#bff5ed';
    pen.fillRect(-2, -64, 4, 7);
    pen.restore();

    pen.fillStyle = '#2d1d38';
    pen.beginPath();
    pen.arc(x, y, 26, 0, 2 * Math.PI);
    pen.fill();
    pen.lineWidth = 3;
    pen.strokeStyle = '#f0b475';
    pen.stroke();
  }

  const dragonArt = new Image();
  dragonArt.src = 'art/arcade-drakes.webp?v=2';

  function dragons(pen, y, cheer, recoil, width) {
    if (!dragonArt.complete || !dragonArt.naturalWidth) return;
    const w = dragonArt.naturalWidth / 2;
    const h = dragonArt.naturalHeight;
    pen.drawImage(dragonArt, 0, 0, w, h, 17, Math.round(y - 29 - 12 * cheer + 4 * recoil), 114, 91);
    pen.drawImage(dragonArt, w, 0, w, h, width - 129, Math.round(y - 24 - 8 * recoil - 9 * cheer), 108, 86);
  }

  function nextBubble(pen, color, x, y) {
    pen.fillStyle = '#09172ae8';
    pen.fillRect(x - 45, y - 15, 83, 27);
    pen.strokeStyle = '#7d947f';
    pen.lineWidth = 1;
    pen.strokeRect(x - 45, y - 15, 83, 27);
    pen.font = 'bold 13px monospace';
    pen.textAlign = 'left';
    pen.fillStyle = '#d1f6d9';
    pen.fillText(balikT("DALŠÍ"), x - 39, y + 3);
    bubble(pen, color, x + 23, y - 1, 24);
  }

  function standby(canvas) {
    const pen = canvas.getContext('2d');
    pen.imageSmoothingEnabled = false;
    pen.fillStyle = '#0f2227';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y += 4) {
      pen.fillStyle = y % 8 ? '#1a3334' : '#162d30';
      pen.fillRect(0, y, canvas.width, 2);
    }
    const pattern = ['CCDEBA', 'CDDBA', 'EDGGAA', '.GGG.', '..F'];
    for (const [row, line] of pattern.entries()) {
      for (const [col, color] of [...line].entries()) {
        if (color !== '.') bubble(pen, color, 32 + col * 10 - row * 1.7 + row % 2 * 5, 18 + row * 8 + col * .7, 10);
      }
    }
    pen.fillStyle = '#e3ac74';
    pen.fillRect(38, 84, 5, 15);
    pen.fillRect(30, 97, 22, 5);
    bubble(pen, 'F', 39, 80, 10);
  }

  return {palette, field, bubble, launcher, nextBubble, dragons, dragonArt, standby};
})();
