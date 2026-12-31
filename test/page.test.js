// The page and the code that fills it must fit together. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const text = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8'),
  page = text('index.html'),
  views = fs.readdirSync(new URL('../src/', import.meta.url)).filter((name) => name.endsWith('.js'));

test('the page has every element that the code looks up by name', () => {
  const asked = new Set(['add-J', 'add-Z']);
  for (const name of views)
    for (const [, id] of text('src/' + name).matchAll(/(?:\$|rows)\(\s*'([^']+)'/g)) asked.add(id);
  assert.ok(asked.size > 60);
  for (const id of asked) assert.equal(page.split(`id="${id}"`).length, 2, `id "${id}" should be in index.html once`);
  for (const kind of ['letter', 'word']) assert.ok(page.includes(`name="ask" value="${kind}"`), kind);
  // Each view has its part of the page, and a link in the menu.
  const [, list] = page.match(/data-views="([^"]+)"/);
  for (const view of list.split(' ')) {
    assert.ok(page.includes(`data-view="${view}"`), view);
    assert.ok(page.includes(`data-for="${view}"`), view);
  }
});
test('"Use a recorded hand" starts with a hand that exists, and reaches every recorded hand', () => {
  const examples = JSON.parse(text('model/examples.json')),
    code = text('src/photo-view.js'),
    [, person, letter] = code.match(/h\.person === (\d+) && h\.letter === '(\w)' && h\.read === '\2'/),
    [, step] = code.match(/list\[\(from \+ (\d+) \* examples\+\+\) % list\.length\]/),
    from = examples.findIndex((h) => h.person === Number(person) && h.letter === letter && h.read === letter);
  assert.ok(from >= 0, `no hand of volunteer ${person} that shows ${letter} and is read as ${letter}`);
  const reached = new Set(examples.map((_, press) => (from + step * press) % examples.length));
  assert.equal(reached.size, examples.length);
});
