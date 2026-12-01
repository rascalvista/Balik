'use strict';

const gameName = balikT('BALÍČEK');

document.title = balikT(document.title);
for (const wordmark of document.querySelectorAll('[data-game-name]')) {
  wordmark.textContent = gameName;
}
