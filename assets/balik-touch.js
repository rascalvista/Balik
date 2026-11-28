'use strict';

(() => {
  function cancel(event) {
    if (event.cancelable) event.preventDefault();
  }

  // iOS Safari can honor browser zoom even with a fixed viewport.
  const beforeDefault = {capture: true, passive: false};
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, cancel, beforeDefault);
  }
  document.addEventListener('touchmove', event => {
    if (event.touches.length > 1) cancel(event);
  }, beforeDefault);

  document.addEventListener('selectstart', cancel);
})();
