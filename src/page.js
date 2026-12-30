// Small helpers that all views share. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { Reader } from './letters.js';
export const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
export const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const viewing = (name) => document.documentElement.dataset.view === name;
export const percent = (part, all = 1) => `${((part / all) * 100).toFixed(1)}%`;
export function download(name, text, type = 'text/plain') {
  const link = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
const kept = new Map();
/** A JSON file of this site, fetched once. */
export function data(name) {
  if (!kept.has(name))
    kept.set(
      name,
      fetch(new URL(`../model/${name}.json`, import.meta.url)).then((r) => {
        if (!r.ok) throw new Error(`${name}.json could not be loaded`);
        return r.json();
      }),
    );
  return kept.get(name);
}
export const theReader = async () => {
  if (!kept.has('reader')) kept.set('reader', new Reader(await data('letters')));
  return kept.get('reader');
};
/** Values that stay in this browser. A browser without storage simply forgets them. */
export const memory = {
  get(name, otherwise) {
    try {
      return JSON.parse(localStorage.getItem(name)) ?? otherwise;
    } catch {
      return otherwise;
    }
  },
  set(name, value) {
    try {
      localStorage.setItem(name, JSON.stringify(value));
    } catch {
      /* nothing is kept */
    }
  },
  drop(name) {
    try {
      localStorage.removeItem(name);
    } catch {
      /* there was nothing */
    }
  },
};
/** Hold time in milliseconds and lowest score, the same for spelling and practice. */
export const DEFAULTS = { hold: 900, sure: 0.6 };
export function settings() {
  const saved = memory.get('spelling', {}),
    within = (v, low, high, otherwise) => (v >= low && v <= high ? v : otherwise);
  return { hold: within(saved.hold, 300, 2500, DEFAULTS.hold), sure: within(saved.sure, 0.3, 0.95, DEFAULTS.sure) };
}
/** The highest scores as bars, best first. */
export const bars = (node, list) =>
  node.replaceChildren(
    ...list.map(([letter, score]) => {
      const fill = el('i');
      fill.style.width = `${score * 100}%`;
      return el(
        'li',
        {},
        el('b', { textContent: letter }),
        el('span', {}, fill),
        el('em', { textContent: percent(score) }),
      );
    }),
  );
/** Learn and Accuracy can ask the practice view for one letter. */
export const practise = (letter) => {
  dispatchEvent(new CustomEvent('practise', { detail: letter }));
  location.hash = 'practice';
};
