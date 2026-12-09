import { test } from 'node:test';
import assert from 'node:assert/strict';

// Minimal fake: h() may use only createElement, createTextNode, append, setAttribute and property assignment.
globalThis.document = {
  createTextNode: s => ({ nodeType: 3, nodeValue: s }),
  createElement: tagName => ({ tagName, childNodes: [], append(...n) { this.childNodes.push(...n); }, setAttribute(k, v) { this[k] = v; } }),
};
const { h } = await import('../app/views/dom.js');

test('h renders strings as text nodes, never markup', () => { // Review Focus 5
  const el = h('span', { className: 'x' }, '<img src=x onerror=alert(1)>', 'Júnior Almeida');
  assert.deepEqual(el.childNodes, [
    { nodeType: 3, nodeValue: '<img src=x onerror=alert(1)>' }, { nodeType: 3, nodeValue: 'Júnior Almeida' }]);
  assert.equal(el.className, 'x');
  assert.equal(el.innerHTML, undefined);
});

test('h sets aria and data attributes, skips null children, flattens arrays', () => {
  const child = h('b');
  const el = h('a', { 'aria-current': 'page', 'data-id': '7', href: '#/' }, null, [child, 'x'], false, 3);
  assert.equal(el['aria-current'], 'page'); assert.equal(el['data-id'], '7'); assert.equal(el.href, '#/');
  assert.deepEqual(el.childNodes, [child, { nodeType: 3, nodeValue: 'x' }, { nodeType: 3, nodeValue: '3' }]);
});

test('tab links replace the history entry instead of adding one', () => { // Review: Back walked through tabs
  const replaced = [];
  globalThis.location = { replace: u => replaced.push(u) };
  return import('../app/views/dom.js').then(({ tabs }) => {
    const nav = tabs([['a', 'A', '#/x'], ['b', 'B', '#/x/b']], 'a');
    let prevented = false;
    nav.childNodes[1].onclick({ preventDefault() { prevented = true; } });
    assert.deepEqual(replaced, ['#/x/b']); assert.equal(prevented, true);
  });
});
