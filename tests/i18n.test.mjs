import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ptBR } = require('../.test-dist/i18n/locales/pt-BR.js');
const { enUS } = require('../.test-dist/i18n/locales/en-US.js');

function collectKeys(obj, prefix = '') {
  const keys = [];
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys.push(...collectKeys(value, path));
    } else {
      keys.push([path, value]);
    }
  }
  return keys;
}

test('pt-BR and en-US locales have identical translation keys and non-empty strings', () => {
  const ptEntries = collectKeys(ptBR);
  const enEntries = collectKeys(enUS);

  const ptMap = new Map(ptEntries);
  const enMap = new Map(enEntries);

  assert.deepEqual([...ptMap.keys()].sort(), [...enMap.keys()].sort());

  for (const [key, val] of ptEntries) {
    assert.equal(typeof val, 'string', `pt-BR key "${key}" must be a string`);
    assert.ok(val.trim().length > 0, `pt-BR key "${key}" must not be empty`);
  }

  for (const [key, val] of enEntries) {
    assert.equal(typeof val, 'string', `en-US key "${key}" must be a string`);
    assert.ok(val.trim().length > 0, `en-US key "${key}" must not be empty`);
  }
});
