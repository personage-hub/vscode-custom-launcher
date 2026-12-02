import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colorCustomizations, hexToHsl, hslToHex, MANAGED_KEYS, tintColor } from '../src/shared/colors';
import { updateSettingsText } from '../src/workspaceColors';

const settings = { colorWindowChrome: true, tintBackgrounds: true, tintStrength: 0.22 };

test('hsl round trip', () => {
  for (const hex of ['#3a5664', '#454545', '#59643a', '#000000', '#ffffff']) {
    assert.equal(hslToHex(hexToHsl(hex)), hex);
  }
});

test('tint keeps theme lightness and matches the old script', () => {
  assert.equal(tintColor('#1f1f1f', '#3a5664', 0.22), '#182126');
  assert.equal(tintColor('#181818', '#3a5664', 0.22), '#131a1d');
  assert.equal(tintColor('#1f1f1f', '#454545', 0.22), '#1f1f1f');
});

test('every generated key is managed', () => {
  for (const key of Object.keys(colorCustomizations('#3a5664', settings))) {
    assert.ok(MANAGED_KEYS.has(key), key);
  }
});

test('settings update keeps foreign keys and comments, drops peacock', () => {
  const before = `{
    // spelling
    "cSpell.words": ["acme"],
    "peacock.color": "#123456",
    "workbench.colorCustomizations": {
        "editorError.foreground": "#ff0000",
        "titleBar.activeBackground": "#123456"
    }
}
`;
  const after = updateSettingsText(before, colorCustomizations('#3a5664', settings));
  assert.match(after, /\/\/ spelling/);
  assert.match(after, /"cSpell.words"/);
  assert.match(after, /"editorError.foreground": "#ff0000"/);
  assert.match(after, /"titleBar.activeBackground": "#3a5664"/);
  assert.match(after, /"editor.background": "#182126"/);
  assert.doesNotMatch(after, /peacock/);
  assert.doesNotMatch(after, /#123456/);
});

test('clearing colors removes the block but keeps the rest', () => {
  const before = '{\n    "a": 1,\n    "workbench.colorCustomizations": {\n        "statusBar.background": "#000000"\n    }\n}\n';
  const after = updateSettingsText(before, {});
  assert.equal(JSON.parse(after).a, 1);
  assert.equal(JSON.parse(after)['workbench.colorCustomizations'], undefined);
});

test('works on empty file', () => {
  const after = JSON.parse(updateSettingsText('', colorCustomizations('#3a5664', { ...settings, tintBackgrounds: false })));
  assert.equal(after['workbench.colorCustomizations']['statusBar.background'], '#3a5664');
  assert.equal(after['workbench.colorCustomizations']['editor.background'], undefined);
});

test('idempotent', () => {
  const once = updateSettingsText('{}', colorCustomizations('#3a5664', settings));
  assert.equal(updateSettingsText(once, colorCustomizations('#3a5664', settings)), once);
});
