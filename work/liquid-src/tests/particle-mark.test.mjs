// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';

import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('../src/decorations/haavk-mark.ts', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent',
});
const { mountParticleMark } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const decorationBundle = await build({
  entryPoints: [fileURLToPath(new URL('../src/decorations/index.ts', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent',
});
const { mountDecorations } = await import(`data:text/javascript;base64,${Buffer.from(decorationBundle.outputFiles[0].text).toString('base64')}`);

function createEnvironment(t, { reduced = false, noContext = false, hidden = false } = {}) {
  const keys = ['document', 'window', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'ResizeObserver', 'Image', 'fetch', 'getComputedStyle', 'performance'];
  const saved = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const cleanups = [];
  t.after(() => {
    for (const cleanup of cleanups) cleanup();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const frames = new Map();
  const idleCallbacks = new Map();
  const observers = [];
  const windowListeners = new Map();
  const documentListeners = new Map();
  let nextId = 0;
  let clock = 0;
  let drawCount = 0;
  let fillCount = 0;
  const canvases = [];
  const makeContext = () => ({
    dots: [], width: 0, height: 0,
    setTransform() {},
    clearRect(x, y, width, height) { this.dots = []; this.width = width; this.height = height; drawCount++; },
    fillRect(x, y, width, height) {
      fillCount++;
      assert.ok([x, y, width, height].every(Number.isFinite), 'drawing coordinates remain finite');
      this.dots.push({ x: x + width / 2, y: y + height / 2, width, color: this.fillStyle, alpha: this.globalAlpha });
    },
    drawImage(source) { this.dots = source.context.dots.map(dot => ({ ...dot })); },
  });
  const ctx = makeContext();
  const bounds = rect => ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height });
  const makeAnchor = rect => ({ rect, style: { native: 'unchanged' }, getBoundingClientRect() { return bounds(this.rect); } });
  const main = makeAnchor({ left: 240, top: 40, width: 1000, height: 760 });
  const host = {
    children: [], style: { native: 'unchanged' },
    getBoundingClientRect() { return bounds({ left: 20, top: 10, width: 1260, height: 900 }); },
    appendChild(node) { this.children.push(node); node.parent = this; },
  };
  const makeNode = tag => {
    const node = {
    tag, children: [], attributes: {}, style: {}, parent: null,
    setAttribute(name, value) { this.attributes[name] = value; },
    appendChild(node) { this.children.push(node); node.parent = this; },
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(node => node !== this); this.parent = null; },
    getBoundingClientRect() {
      if (!this.style.width) return host.getBoundingClientRect();
      const width = parseFloat(this.style.width) || 1;
      const height = parseFloat(this.style.height) || 1;
      const hostRect = host.getBoundingClientRect();
      return bounds({ left: hostRect.left + parseFloat(this.style.left) - width / 2, top: hostRect.top + parseFloat(this.style.top) - height / 2, width, height });
    },
    listeners: new Map(),
    addEventListener(name, callback) { this.listeners.set(name, callback); },
    removeEventListener(name, callback) { if (this.listeners.get(name) === callback) this.listeners.delete(name); },
    getContext(kind) {

      assert.equal(kind, '2d');
      return noContext ? null : this.context;
    },
    };
    if (tag === 'canvas') { node.context = canvases.length ? makeContext() : ctx; canvases.push(node); }
    return node;
  };
  const listen = (map, name, callback) => { if (!map.has(name)) map.set(name, new Set()); map.get(name).add(callback); };
  const fakeDocument = {
    hidden, createElement: makeNode,
    addEventListener: (name, callback) => listen(documentListeners, name, callback),
    removeEventListener: (name, callback) => documentListeners.get(name)?.delete(callback),
  };
  const fakeWindow = {
    innerWidth: 1280, innerHeight: 900, devicePixelRatio: 2,
    matchMedia: query => ({ matches: reduced && query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }),
    addEventListener: (name, callback) => listen(windowListeners, name, callback),
    removeEventListener: (name, callback) => windowListeners.get(name)?.delete(callback),
  };
  Object.assign(globalThis, {
    window: fakeWindow, document: fakeDocument,
    matchMedia: fakeWindow.matchMedia, performance: { now: () => clock },
    requestAnimationFrame(callback) { const id = ++nextId; frames.set(id, callback); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    requestIdleCallback(callback) { const id = ++nextId; idleCallbacks.set(id, callback); return id; },
    cancelIdleCallback(id) { idleCallbacks.delete(id); },
    ResizeObserver: class {
      constructor(callback) { this.callback = callback; this.disconnected = false; this.targets = new Set(); observers.push(this); }
      observe(target) { this.targets.add(target); }
      unobserve(target) { this.targets.delete(target); }
      disconnect() { this.disconnected = true; this.targets.clear(); }
    },
    Image: class { constructor() { throw new Error('No image decoding or external asset load is permitted.'); } },
    fetch() { throw new Error('The particle renderer must not request network data.'); },
    getComputedStyle() { throw new Error('Assembly replay must not force style resolution during a chat layout.'); },
  });
  const dispatch = (map, name, event = {}) => { for (const callback of map.get(name) || []) callback(event); };
  function runFrames(count, interval = 1000 / 30) {
    for (let i = 0; i < count; i++) {
      clock += interval;
      const pending = [...frames.values()]; frames.clear();
      for (const callback of pending) callback(clock);
    }
  }
  function resize(width, height) {
    main.rect.width = width;
    main.rect.height = height;
    fakeWindow.innerHeight = height;
    for (const observer of observers) if (!observer.disconnected) observer.callback([]);
  }
  return { main, host, ctx, frames, idleCallbacks, observers, canvases, cleanups, document: fakeDocument, window: fakeWindow, windowListeners, documentListeners,
    makeAnchor, runFrames, resize, drawCount: () => drawCount, fillCount: () => fillCount,
    runIdle() { const pending = [...idleCallbacks.values()]; idleCallbacks.clear(); for (const callback of pending) callback({ timeRemaining: () => 50 }); },
    windowEvent: (name, event) => dispatch(windowListeners, name, event),
    documentEvent: (name, event) => dispatch(documentListeners, name, event),
  };
}

function mount(t, options) {
  const env = createEnvironment(t, options);
  const handle = mountParticleMark(env.host, env.main, true);
  env.cleanups.push(() => handle.dispose());
  const holder = env.host.children[0];
  const move = () => {
    const rect = holder.getBoundingClientRect();
    env.windowEvent('pointermove', { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height * .4 });
  };
  return { ...env, handle, holder, move };
}

test('静止时绘制一次完整徽记和字标，重复布局和聊天切换不会重绘', t => {
  const env = mount(t);
  assert.equal(env.holder.attributes['data-codex-particle-mark'], 'haavk');
  assert.equal(env.holder.attributes['aria-hidden'], 'true');
  assert.match(env.holder.style.cssText, /pointer-events:none;opacity:.55/);
  assert.equal(env.ctx.dots.length, 3606);
  assert.ok(env.ctx.dots.every(d => Math.abs(d.width - 3.9) < 1e-9 && d.x >= 0 && d.x <= 702 && d.y >= 0 && d.y <= 720));
  assert.ok(env.ctx.dots.some(d => d.y < 100));
  assert.ok(env.ctx.dots.some(d => d.y > 600));
  env.windowEvent('pointermove', { clientX: 0, clientY: 0 });
  env.handle.replayAssembly();
  env.handle.setAnchor(env.main);
  env.windowEvent('resize');
  env.observers[0].callback([]);
  env.runFrames(120);
  assert.equal(env.frames.size, 0);
  assert.equal(env.fillCount(), 3606);
  assert.equal(env.drawCount(), 1);
  assert.deepEqual(env.main.style, { native: 'unchanged' });
  assert.deepEqual(env.host.style, { native: 'unchanged' });
});

test('局部拨散后回归原位，关闭交互及失焦立即停止模拟', t => {
  const env = mount(t);
  const stable = env.ctx.dots;
  env.move(); env.runFrames(4, 1000 / 60);
  assert.ok(env.ctx.dots.some((d, i) => Math.hypot(d.x - stable[i].x, d.y - stable[i].y) > 20));
  assert.ok(env.ctx.dots.some((d, i) => d.x === stable[i].x && d.y === stable[i].y));
  env.runFrames(120);
  assert.deepEqual(env.ctx.dots, stable);
  assert.equal(env.frames.size, 0);
  env.move(); env.runFrames(2);
  env.handle.setPointerEnabled(false);
  env.move();
  assert.equal(env.frames.size, 0);
  assert.deepEqual(env.ctx.dots, stable);
  env.handle.setPointerEnabled(true);
  env.move(); env.runFrames(2);
  assert.equal(env.frames.size, 1);
  env.windowEvent('blur');
  assert.equal(env.frames.size, 0);
  assert.deepEqual(env.ctx.dots, stable);
});

test('减少动态效果时保留静态标志并支持明暗、尺寸和透明度设置', t => {
  const env = mount(t, { reduced: true });
  env.move();
  assert.equal(env.frames.size, 0);
  const dark = env.ctx.dots;
  env.handle.setDark(false);
  assert.ok(env.ctx.dots.every(d => d.color.startsWith('rgb(15,')));
  env.handle.setDark(true);
  assert.deepEqual(env.ctx.dots, dark);
  env.handle.setOpacity(200);
  assert.equal(env.holder.style.opacity, '1');
  env.handle.setOpacity(0);
  assert.equal(env.holder.style.opacity, '0.05');
  const width = parseFloat(env.holder.style.width);
  env.handle.setSize(25);
  assert.equal(parseFloat(env.holder.style.width), width / 2);
  env.handle.setSize(100);
  env.resize(360, 400);
  const rect = env.holder.getBoundingClientRect();
  assert.ok(rect.width <= 360 && rect.height <= 400);
  assert.equal(env.holder.style.left, '400px');
  assert.equal(env.holder.style.top, '230px');
  assert.equal(env.frames.size, 0);
});

test('路由空隙暂停交互后复用装饰层，最新锚点恢复完整图形', t => {
  const env = createEnvironment(t);
  const handle = mountDecorations(env.host, env.main, { whale: true, critters: false });
  env.cleanups.push(() => handle.dispose());
  const layer = env.host.children[0];
  const holder = layer.children.find(node => node.attributes['data-codex-particle-mark']);
  const canvas = holder.children[0];
  const rect = holder.getBoundingClientRect();
  const stable = env.ctx.dots;
  assert.equal(holder.attributes['data-codex-particle-mark'], 'haavk');
  assert.ok(stable.length > 3000);
  env.windowEvent('pointermove', { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height * .4 });
  env.runFrames(5);
  assert.equal(env.frames.size, 1);
  assert.ok(env.ctx.dots.some((dot, i) => Math.hypot(dot.x - stable[i].x, dot.y - stable[i].y) > 20));
  handle.setAnchor(null);
  assert.equal(layer.style.display, 'none');
  assert.equal(env.frames.size, 0, 'transient route removal stops an active spring loop');
  const drawCount = env.drawCount();
  handle.setAnchor(env.makeAnchor({ left: 400, top: 100, width: 1000, height: 760 }));
  assert.equal(layer.style.display, '');
  assert.equal(holder.children[0], canvas);
  assert.equal(env.drawCount(), drawCount);
  assert.deepEqual(env.ctx.dots, stable);
});

test('装饰层切换锚点复用哈夫克节点，关闭再开启仍使用最新锚点', t => {
  const env = createEnvironment(t);
  const handle = mountDecorations(env.host, env.main, { whale: true, critters: false });
  env.cleanups.push(() => handle.dispose());
  const layer = env.host.children[0];
  const holder = layer.children.find(node => node.attributes['data-codex-particle-mark']);
  const canvas = holder.children[0];
  const next = env.makeAnchor({ left: 400, top: 100, width: 1000, height: 760 });
  const stable = env.ctx.dots;
  handle.setAnchor(next);
  assert.equal(holder.children[0], canvas);
  assert.equal(env.canvases.length, 1);
  assert.equal(holder.style.left, '820px', 'center on the visible intersection with the host');
  handle.update({ whale: false });
  handle.setAnchor(env.main);
  handle.update({ whale: true });
  const replacement = layer.children.find(node => node.attributes['data-codex-particle-mark']);
  assert.equal(replacement.style.left, '720px');
  assert.equal(replacement.attributes['data-codex-particle-mark'], 'haavk');
  assert.deepEqual(replacement.children[0].context.dots, stable);
});

test('隐藏停止RAF，恢复只启一个循环，销毁释放观察器和所有已登记事件', t => {
  const env = createEnvironment(t);
  const handle = mountParticleMark(env.host, env.main, false);
  env.cleanups.push(() => handle.dispose());
  const rect = env.host.children[0].getBoundingClientRect();
  const move = () => env.windowEvent('pointermove', { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height * .4 });
  move();
  assert.equal(env.frames.size, 1);
  env.runFrames(5);
  env.document.hidden = true;
  env.documentEvent('visibilitychange');
  assert.equal(env.frames.size, 0);
  assert.equal(env.host.children[0].style.display, 'none');
  const drawCount = env.drawCount();
  env.runFrames(10);
  assert.equal(env.drawCount(), drawCount);
  env.document.hidden = false;
  env.documentEvent('visibilitychange');
  env.documentEvent('visibilitychange');
  assert.equal(env.frames.size, 0);
  move(); move();
  assert.equal(env.frames.size, 1);
  const queuedFrame = [...env.frames.values()][0];
  handle.dispose();
  handle.dispose();
  assert.equal(env.frames.size, 0);
  assert.equal(env.host.children.length, 0);
  assert.ok(env.observers.every(observer => observer.disconnected));
  assert.ok([...env.windowListeners.values(), ...env.documentListeners.values()].every(listeners => listeners.size === 0));
  const disposedDrawCount = env.drawCount();
  queuedFrame(99999);
  for (const observer of env.observers) observer.callback([]);
  handle.setDark(true);
  handle.setPointerEnabled(true);
  handle.setAnchor(env.main);
  assert.equal(env.drawCount(), disposedDrawCount);
  assert.equal(env.frames.size, 0);
});

test('不支持canvas的环境释放占位节点并返回可安全销毁的句柄', t => {
  const env = createEnvironment(t, { noContext: true });
  const handle = mountParticleMark(env.host, env.main, true);
  assert.equal(env.host.children.length, 0);
  assert.equal(env.frames.size, 0);
  assert.equal(env.observers.length, 0);
  assert.doesNotThrow(() => { handle.setAnchor(env.main); handle.setDark(false); handle.setPointerEnabled(false); handle.dispose(); });
});

test('哈夫克装饰层等到首次可见再绘制，不跟随开场或设置更新重播', t => {
  const env = createEnvironment(t, { hidden: true });
  const handle = mountDecorations(env.host, env.main, { whale: true, critters: false, replayOnMount: true });
  env.cleanups.push(() => handle.dispose());
  const layer = env.host.children[0];
  const holder = layer.children.find(node => node.attributes['data-codex-particle-mark']);
  assert.equal(holder.style.display, 'none');
  env.runIdle();
  assert.equal(env.frames.size, 0);
  assert.equal(env.drawCount(), 0);
  env.document.hidden = false;
  env.documentEvent('visibilitychange');
  env.runFrames(40);
  assert.equal(holder.style.display, '');
  assert.equal(env.drawCount(), 1);
  assert.ok(env.ctx.dots.length > 3000);
  handle.update({ dark: false, pointer: true });
  handle.replayAssembly();
  env.runFrames(40);
  assert.equal(env.drawCount(), 1);
  assert.equal(env.canvases.length, 1);
  assert.equal(env.frames.size, 0);
});
