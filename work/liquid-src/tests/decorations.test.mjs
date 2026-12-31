// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

async function importSource(relativePath) {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(relativePath, import.meta.url))],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const [{ createCritters }, { DECORATION_STYLES }] = await Promise.all([
  importSource('../src/decorations/critters.ts'),
  importSource('../src/decorations/styles.ts'),
]);

test('环境装饰移除 DeepSeek 小鱼并保留气泡、浮游与点击穿透', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else delete globalThis.document;
  });
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'div');
      return { attributes: {}, style: {}, setAttribute(name, value) { this.attributes[name] = value; } };
    },
  };
  const decoration = createCritters();
  assert.doesNotMatch(decoration.innerHTML, /fish|deepseek|<path\b/i);
  assert.equal((decoration.innerHTML.match(/data-codex-critter="bubble"/g) || []).length, 5);
  assert.equal((decoration.innerHTML.match(/data-codex-critter="plankton"/g) || []).length, 4);
  assert.equal(decoration.attributes['aria-hidden'], 'true');
  assert.match(decoration.style.cssText, /pointer-events:none/);
  assert.doesNotMatch(DECORATION_STYLES, /fish|swim/i);
  assert.match(DECORATION_STYLES, /codex-decoration-bubble-rise/);
  assert.match(DECORATION_STYLES, /codex-decoration-plankton/);
  assert.match(DECORATION_STYLES, /prefers-reduced-motion/);
});

test('哈夫克徽记和字标的轮廓、渐变与视口保持一致', async () => {
  const { pieces, ink } = await importSource('../src/decorations/haavk-shape.ts');
  assert.equal(pieces.length, 9);
  assert.equal(createHash('sha256').update(JSON.stringify(pieces)).digest('hex'),
    '20726671eef2c21ff647a30558fac02779be1dd38791b8b6c5d97f6894c01853');
  for (const face of pieces) {
    assert.ok(face.length >= 6 && face.length % 2 === 0);
    for (let i = 0; i < face.length; i += 2) {
      const x = face[i], y = face[i + 1];
      assert.ok(x >= 0 && x <= 702 && y >= 0 && y <= 720);
      assert.ok(ink(x, y).every(value => Number.isInteger(value) && value >= 0 && value <= 255));
    }
  }
  assert.deepEqual(ink(312, 0), [247, 250, 251]);
  assert.ok(ink(352, 482)[0] < 90);
  assert.ok(ink(640, 650)[2] > ink(640, 650)[0] + 200);
  const raw = await readFile(new URL('../src/decorations/haavk-shape.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(raw, /[A-Za-z]:\\|https?:\/\/|sourcePath|fileName|private/i);
});
