'use strict';

const balikLanguage = (() => {
  const key = 'balik.language';
  const address = new URL(location.href);
  const preferred = address.searchParams.get('lang');
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  const code = preferred === 'en' || preferred === 'cs' ? preferred : saved === 'en' ? 'en' : 'cs';
  const english = code === 'en';
  document.documentElement.lang = code;

  function store(language) {
    try { localStorage.setItem(key, language); } catch {}
  }
  if (preferred === code) store(code);

  function translate(source, ...values) {
    if (english && typeof source === 'string') {
      const phrase = source.trim().replace(/\s+/g, ' ');
      if (Object.hasOwn(balikEnglish, phrase)) {
        source = source.replace(/\S[\s\S]*\S|\S/, () => balikEnglish[phrase]);
      }
    }
    return values.length ? source.replace(/\{(\d+)\}/g, (match, slot) => (
      Number(slot) < values.length ? String(values[slot]) : match
    )) : source;
  }

  const attributes = ['aria-label', 'aria-valuetext', 'alt', 'title', 'placeholder'];
  function localize(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.parentElement?.closest('style, script, textarea')) return;
      const after = translate(node.data);
      if (after !== node.data) node.data = after;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script, style')) return;
    for (const attr of node.matches('meta[name="description"], meta[name="apple-mobile-web-app-title"]')
      ? [...attributes, 'content'] : attributes) {
      if (!node.hasAttribute(attr)) continue;
      const before = node.getAttribute(attr);
      const after = translate(before);
      if (after !== before) node.setAttribute(attr, after);
    }
    for (const child of node.childNodes) localize(child);
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (english) {
      for (const image of document.querySelectorAll('img[data-src-en]')) image.src = image.dataset.srcEn;
      localize(document.documentElement);
      new MutationObserver(records => {
        for (const record of records) {
          if (record.type === 'childList') for (const node of record.addedNodes) localize(node);
          else if (record.type === 'characterData') localize(record.target);
          else {
            const before = record.target.getAttribute(record.attributeName);
            const after = translate(before);
            if (after !== before) record.target.setAttribute(record.attributeName, after);
          }
        }
      }).observe(document.documentElement, {
        subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes
      });
    }

    const button = document.querySelector('#language-switch');
    if (!button) return;
    const other = english ? 'cs' : 'en';
    const name = english ? 'Čeština' : 'English';
    button.textContent = english ? 'CZ' : 'EN';
    button.setAttribute('aria-label', name);
    button.title = name;
    button.addEventListener('click', () => {
      store(other);
      address.searchParams.set('lang', other);
      location.replace(address.href);
    });
  });

  return {code, english, locale: english ? 'en-US' : 'cs-CZ', translate};
})();

const balikT = balikLanguage.translate;
