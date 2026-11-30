'use strict';

const officeCabinet = (() => {
  const palette = {
    A: {name: 'červená', shades: ['#561834', '#a72042', '#ed3954', '#ff7470', '#ffcec0'], glyph: ['010', '111', '010']},
    B: {name: 'zelená', shades: ['#124630', '#167c44', '#36bb54', '#8fe874', '#e5ffb3'], glyph: ['010', '110', '011']},
    C: {name: 'modrá', shades: ['#1c2f74', '#2453b7', '#4185f9', '#78bcff', '#d3f3ff'], glyph: ['111', '100', '111']},
    D: {name: 'žlutá', shades: ['#693619', '#a66617', '#e3ab30', '#ffe055', '#fff7b6'], glyph: ['100', '111', '001']},
    E: {name: 'fialová', shades: ['#401f71', '#6d3c9c', '#a363d6', '#d898ff', '#f8d7ff'], glyph: ['101', '010', '101']},
    F: {name: 'oranžová', shades: ['#6b2b20', '#b34e25', '#f07b37', '#ffac5f', '#ffe1af'], glyph: ['110', '011', '000']},
    G: {name: 'tyrkysová', shades: ['#174851', '#197d80', '#36baba', '#74e3dd', '#d6fff5'], glyph: ['101', '111', '000']},
  };

  function layer(width, height = width) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  }

  function orb({shades, glyph}) {
    const pen = layer(24);
    for (let y = 1; y < 23; y++) {
      for (let x = 1; x < 23; x++) {
        const r = Math.hypot(x - 11.5, y - 11.5);
        if (r > 11.25) continue;
        const upperLeft = x + y < 22;
        let tone = 2;
        if (r >= 10.2) tone = upperLeft ? 3 : 0;
        else if (r >= 8.5) tone = upperLeft ? 4 : 1;
        else if (r >= 6.8) tone = upperLeft ? 3 : 2;
        else if (x + y > 23) tone = 1;
        pen.fillStyle = shades[tone];
        pen.fillRect(x, y, 1, 1);
      }
    }
    pen.fillStyle = shades[4];
    pen.fillRect(5, 6, 3, 2);
    pen.fillRect(7, 4, 4, 2);
    pen.fillStyle = shades[3];
    pen.fillRect(15, 18, 3, 1);
    pen.fillStyle = shades[0];
    glyph.forEach((row, y) => Array.from(row).forEach((bit, x) => {
      if (bit === '1') pen.fillRect(8 + x * 2, 9 + y * 2, 2, 2);
    }));
    return pen.canvas;
  }

  const sprites = Object.fromEntries(Object.entries(palette).map(([color, tones]) => [color, orb(tones)]));

  function bubble(pen, color, x, y, size = 44) {
    pen.drawImage(sprites[color], Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }

  const enamel = (() => {
    const pen = layer(48);
    pen.fillStyle = '#10343a';
    pen.fillRect(0, 0, 48, 48);
    for (let y = 0; y < 48; y += 4) {
      for (let x = 0; x < 48; x += 4) {
        const stripe = (x + y) % 24 < 12;
        pen.fillStyle = stripe ? '#19444a' : '#123b42';
        pen.fillRect(x + (y % 8 ? 2 : 0), y, 2, 2);
      }
    }
    pen.fillStyle = '#09282d';
    pen.fillRect(0, 0, 48, 1);
    pen.fillStyle = '#1b484b';
    pen.fillRect(0, 1, 48, 1);
    return pen.canvas;
  })();

  function field(pen, width, height, danger) {
    pen.imageSmoothingEnabled = false;
    pen.fillStyle = pen.createPattern(enamel, 'repeat');
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = '#061b25';
    pen.fillRect(0, 0, 9, height);
    pen.fillRect(width - 9, 0, 9, height);
    pen.fillStyle = '#3f7570';
    pen.fillRect(9, 0, 2, height);
    pen.fillRect(width - 11, 0, 2, height);
    pen.fillStyle = '#17242c';
    pen.fillRect(11, danger + 19, width - 22, 6);
    for (let x = 13; x < width - 18; x += 18) {
      pen.fillStyle = '#bf7f52';
      pen.fillRect(x, danger + 20, 10, 2);
    }
    pen.fillStyle = '#64404a';
    pen.fillRect(9, 0, width - 18, 13);
    pen.fillStyle = '#e5aa71';
    pen.fillRect(9, 9, width - 18, 3);
    for (let x = 20; x < width - 14; x += 24) {
      pen.fillStyle = '#f4c193';
      pen.fillRect(x, 3, 4, 4);
      pen.fillStyle = '#332737';
      pen.fillRect(x + 2, 5, 3, 3);
    }
  }

  function launcher(pen, x, y, angle, width) {
    pen.fillStyle = '#132630';
    pen.fillRect(12, y + 48, width - 24, 23);
    pen.fillStyle = '#a36954';
    pen.fillRect(12, y + 47, width - 24, 4);
    pen.fillStyle = '#302636';
    pen.fillRect(x - 63, y + 27, 126, 35);
    pen.fillStyle = '#a66552';
    pen.fillRect(x - 58, y + 22, 116, 12);
    pen.fillStyle = '#da955c';
    pen.fillRect(x - 51, y + 23, 102, 3);
    pen.fillStyle = '#c7885b';
    for (let i = -48; i <= 48; i += 16) pen.fillRect(x + i - 2, y + 41, 4, 9);
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.fillStyle = '#18232a';
    pen.fillRect(-17, -54, 34, 69);
    pen.fillStyle = '#6e7975';
    pen.fillRect(-13, -48, 26, 58);
    pen.fillStyle = '#9fcac0';
    pen.fillRect(-13, -48, 6, 54);
    pen.fillStyle = '#b67856';
    pen.fillRect(-19, -54, 38, 10);
    pen.fillStyle = '#ffc481';
    pen.fillRect(-19, -54, 38, 3);
    pen.fillStyle = '#ead4a6';
    pen.fillRect(-2, -64, 4, 6);
    pen.restore();
    pen.fillStyle = '#583748';
    pen.fillRect(x - 24, y - 15, 48, 41);
    pen.fillStyle = '#df975e';
    pen.fillRect(x - 20, y - 17, 40, 40);
    pen.fillStyle = '#2c333d';
    pen.fillRect(x - 16, y - 13, 32, 32);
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

  return {palette, field, bubble, launcher, standby};
})();
