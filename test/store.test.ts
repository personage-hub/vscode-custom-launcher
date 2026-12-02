import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalize, spaceNameFromRoots } from '../src/store';

test('v1 config migrates into a single space', () => {
  const config = normalize({
    roots: ['~/Code/acme'],
    groups: [{ id: 'services', name: 'Services', icon: 'codicon:server' }],
    projects: [
      { path: '/x/orders', name: 'orders', group: 'services' },
      { path: '/x/loose', name: 'loose', group: '__ungrouped__' },
    ],
  } as never);
  assert.equal(config.version, 2);
  assert.deepEqual(config.spaces.map((s) => [s.id, s.name, s.roots]), [['main', 'ACME', ['~/Code/acme']]]);
  assert.ok(config.groups.every((g) => g.space === 'main'));
  assert.ok(config.projects.every((p) => p.space === 'main'));
  assert.equal(config.settings.hotkey, 'spotlight');
});

test('v2 config is kept as is', () => {
  const raw = {
    version: 2,
    spaces: [{ id: 'a', name: 'A', icon: 'codicon:rocket', roots: [] }, { id: 'b', name: 'B', icon: 'codicon:rocket', roots: [] }],
    groups: [{ id: 'g', space: 'b', name: 'G', icon: 'codicon:folder' }],
    projects: [{ path: '/p', name: 'p', space: 'b', group: 'g' }],
  };
  const config = normalize(raw as never);
  assert.equal(config.spaces.length, 2);
  assert.equal(config.projects[0].space, 'b');
});

test('empty config gets no space', () => {
  assert.equal(normalize({}).spaces.length, 0);
});

test('space names from roots', () => {
  assert.equal(spaceNameFromRoots(['~/Code/acme']), 'ACME');
  assert.equal(spaceNameFromRoots(['~/Dev/payments']), 'Payments');
});
