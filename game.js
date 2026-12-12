{
// ============================================================ setup
const W = 320, H = 240;
const cv = document.getElementById('screen');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
const FONT = '12px Galmuri11, monospace';
const C = { text: '#efe6ff', name: '#d9b8ff', dark: '#2a1e3d', name2: '#7a3cc8', lilac: '#d9b8ff', soft: '#a08cc8', bg: '#130e1b' };

// ---------------- assets
const IMG = {};
const charIds = ['hero', 'unk', 'ext', 'rio', 'yura', 'el', 'civ'];   // unk = '???', the prologue character (not the protagonist)
const dirs = ['down', 'up', 'left', 'right'];
const BUILD = '20261213y';   // bump on every publish so browsers never show stale art
const list = [];
for (const c of charIds) for (const d of dirs) for (let f = 0; f < 3; f++) list.push(`chars/${c}_${d}_${f}`);
list.push('chars/civ_lying', 'chars/civ_glitch_1', 'chars/civ_glitch_2', 'chars/civ_glitch_3', 'chars/anomaly_0', 'chars/anomaly_1');
for (const p of ['tiles', 'tiles_inv']) for (const t of ['floor_0', 'floor_1', 'floor_2', 'floor_3', 'wall_top', 'wall_face_0', 'wall_face_1', 'void']) list.push(`${p}/${t}`);
for (const p of ['obj', 'obj_inv']) for (const t of ['monitor', 'monitor_1', 'sign', 'rubble', 'puddle', 'trash', 'trash_open', 'blockade']) list.push(`${p}/${t}`);
list.push('battle/enemy_0', 'battle/enemy_1', 'battle/bullet_block', 'battle/bullet_window', 'battle/bullet_dot', 'battle/bg_grid');
for (const t of ['textbox', 'menu_file', 'file_click', 'file_load', 'aim', 'lid', 'lid_anim', 'spacebar_1', 'spacebar_2', 'spacebar_3', 'sel_panel', 'party_box', 'gear_click', 'gear_idle', 'bubble', 'dodgebar']) list.push('ui2/' + t);
for (const t of ['ui_box', 'dlg_box', 'ui_cursor', 'wasd_none', 'wasd_w', 'wasd_a', 'wasd_s', 'wasd_d', 'icon_fight', 'icon_act', 'icon_item', 'icon_exit']) list.push('ui/' + t);
function load() {
  let done = 0;
  return Promise.all(list.map(n => new Promise(res => {
    const im = new Image();
    im.onload = im.onerror = () => { done++; drawLoading(done / list.length); res(); };
    im.src = 'art/' + n + '.png?v=' + BUILD;
    IMG[n] = im;
  })));
}
function drawLoading(p) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#3b2a55'; ctx.fillRect(80, 118, 160, 4);
  ctx.fillStyle = C.lilac; ctx.fillRect(80, 118, 160 * p, 4);
}

// ---------------- input
const held = new Set(); let queued = new Set(); let pressed = new Set();
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'ok', Enter: 'ok', Space: 'ok', KeyX: 'no', ShiftLeft: 'no', ShiftRight: 'no', KeyC: 'menu' };
const LETTER = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowLeft: 'a', ArrowDown: 's', ArrowRight: 'd' };
const heldLetters = new Set();
// Normalise the key: some keyboards / IMEs / remote desktops report an empty or odd e.code for Space,
// so fall back to e.key and keyCode. Space must ALWAYS register (user rule).
let lastKey = '', spaceHeld = 0, spaceAnim = 0;
const isSpace = e => e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar' || e.keyCode === 32;
const codeOf = e => isSpace(e) ? 'Space' : e.code;
addEventListener('keydown', e => {
  lastKey = `code=${e.code || '(없음)'} key=${e.key === ' ' ? 'Space' : e.key}`;
  if (isSpace(e)) { held.add('space'); if (!e.repeat) { spaceAnim = 0.4; spaceHeld = 0; queued.add('space'); } }
  const c = codeOf(e), k = KEYMAP[c]; if (!k) return;
  e.preventDefault(); audioInit();
  if (!e.repeat) queued.add(k);
  held.add(k); if (LETTER[c]) heldLetters.add(LETTER[c]);
}, true);
// hold ESC 3 s = quit the game; countdown 3,2,1 shown top-left
let escT = -1, quitDone = false;
const isEsc = e => e.code === 'Escape' || e.key === 'Escape' || e.key === 'Esc' || e.keyCode === 27;   // some keyboards / remote desktops report odd codes
let escLast = 0;
const escDown = e => { if (!isEsc(e)) return; e.preventDefault(); escLast = performance.now(); if (escT < 0) escT = 0; };
addEventListener('keydown', escDown, true); document.addEventListener('keydown', escDown, true);
addEventListener('keyup', e => { if (isEsc(e)) escT = -1; }, true);
addEventListener('blur', () => { escT = -1; });
function quitGame() {
  quitDone = true; try { BGM.pause(); } catch (_) {}
  try { ambStop(0.2); } catch (_) {}
  setTimeout(() => { try { if (AC) AC.suspend(); } catch (_) {} }, 400);   // silence everything (prologue hum included)
  try { window.close(); } catch (_) {}
  // on the website the game runs in its own window opened by the start page, so close() really exits;
  // if it was opened directly, leave the game page for the start page instead
  if (/game\.html$/.test(location.pathname)) setTimeout(() => { if (!window.closed) location.replace('index.html'); }, 200);
  const again = e => { if (e.repeat || isEsc(e)) return; removeEventListener('keydown', again); location.reload(); };
  addEventListener('keydown', again);
}
addEventListener('keyup', e => { if (isSpace(e)) held.delete('space'); const c = codeOf(e), k = KEYMAP[c]; if (!k) return; held.delete(k); if (LETTER[c]) heldLetters.delete(LETTER[c]); }, true);
addEventListener('blur', () => { held.clear(); heldLetters.clear(); });
for (const b of document.querySelectorAll('[data-k]')) {
  const k = b.dataset.k, l = { up: 'w', left: 'a', down: 's', right: 'd' }[k];
  const on = e => { e.preventDefault(); audioInit(); queued.add(k); held.add(k); if (l) heldLetters.add(l); b.classList.add('on'); };
  const off = e => { e.preventDefault(); held.delete(k); if (l) heldLetters.delete(l); b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
}
const P = k => pressed.has(k), Hd = k => held.has(k);
const wasdKey = () => heldLetters.has('w') ? 'w' : heldLetters.has('a') ? 'a' : heldLetters.has('s') ? 's' : heldLetters.has('d') ? 'd' : 'none';
function moveVec() { let x = 0, y = 0; if (Hd('up')) y--; if (Hd('down')) y++; if (Hd('left')) x--; if (Hd('right')) x++; return [x, y]; }

// ---------------- audio (procedural chiptune blips)
let AC = null, SFXG = null;
// volume settings (0..10), kept between visits
const VOL = { bgm: 7, sfx: 7 };
try { const v = JSON.parse(localStorage.getItem('illusion_vol') || 'null'); if (v) { if (v.bgm >= 0 && v.bgm <= 10) VOL.bgm = v.bgm; if (v.sfx >= 0 && v.sfx <= 10) VOL.sfx = v.sfx; } } catch (e) { }
const LANGS = ['한국어', 'English', '日本語'], LANG = { i: 0, slide: 1, t: 1 };
try { const li = +localStorage.getItem('illusion_lang'); if (li >= 0 && li < LANGS.length) LANG.i = li; } catch (e) { }
function saveLang() { try { localStorage.setItem('illusion_lang', String(LANG.i)); } catch (e) { } }
function saveVol() { try { localStorage.setItem('illusion_vol', JSON.stringify(VOL)); } catch (e) { } if (SFXG) SFXG.gain.value = VOL.sfx / 7; applyBgmVol(); }
function audioInit() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); SFXG = AC.createGain(); SFXG.gain.value = VOL.sfx / 7; SFXG.connect(AC.destination); } catch (e) { } } else if (AC.state === 'suspended') AC.resume(); }
function tone(f0, f1, len, vol = 0.06, type = 'square') {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(0, t + len);
  o.connect(g); g.connect(SFXG || AC.destination); o.start(t); o.stop(t + len);
}
function noise(len, vol = 0.08) {
  if (!AC) return;
  const n = Math.floor(AC.sampleRate * len), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
  let v = 0; for (let i = 0; i < n; i++) { if (i % 6 === 0) v = Math.random() * 2 - 1; d[i] = v * (1 - i / n); }
  const s = AC.createBufferSource(), g = AC.createGain(); g.gain.value = vol; s.buffer = buf; s.connect(g); g.connect(SFXG || AC.destination); s.start();
}
const SFX = {
  test: () => { tone(784, 784, 0.09, 0.09); setTimeout(() => tone(1046, 1046, 0.14, 0.09), 90); },   // settings: effect-volume check
  blip: () => tone(880, 880, 0.03, 0.03), blipLow: () => tone(440, 440, 0.035, 0.03), move: () => tone(660, 660, 0.04, 0.03),
  select: () => tone(660, 990, 0.08), cancel: () => tone(500, 300, 0.08), hurt: () => noise(0.18, 0.12), hit: () => noise(0.1, 0.1),
  slash: () => tone(1200, 200, 0.15), glitch: () => noise(0.35, 0.06), heal: () => tone(500, 1000, 0.25),
  heart: () => { tone(70, 45, 0.12, 0.22, 'sine'); setTimeout(() => tone(65, 40, 0.14, 0.18, 'sine'), 170); },
  encounter: () => tone(200, 1400, 0.3), win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.09), i * 90)),
};
const sfx = n => SFX[n] && SFX[n]();

// ---------------- coroutine helpers
let waiters = [], dt = 0;
const frame = () => new Promise(r => waiters.push(r));
async function wait(s) { let t = 0; while (t < s) { await frame(); t += dt; } }
async function waitOk() { await frame(); while (!P('ok')) await frame(); }

// ---------------- text
function wrap(s, max) {
  ctx.font = FONT;
  const out = [];
  for (const para of s.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const cand = line ? line + ' ' + word : word;
      if (ctx.measureText(cand).width <= max) { line = cand; continue; }
      if (line) { out.push(line); line = ''; }
      for (const ch of word) { if (ctx.measureText(line + ch).width > max) { out.push(line); line = ''; } line += ch; }
    }
    out.push(line);
  }
  return out.join('\n');
}
// Canvas text is anti-aliased; scaled up with pixelated rendering, the half-transparent edge pixels
// look like a glow. Render each line once to a small canvas, snap alpha to 0/255, and cache it.
const textCache = new Map();
function lineImg(l, col, scale) {
  const key = l + '|' + col + '|' + scale;
  let c = textCache.get(key);
  if (c) return c;
  // Draw at 4x, then reduce each 4x4 block to one pixel by coverage. This gives the same crisp
  // glyphs on every OS (Windows can otherwise swap in odd hinted/bitmap shapes at 12px).
  const S = 4, f = `${12 * scale * S}px Galmuri11, monospace`;
  ctx.font = `${12 * scale}px Galmuri11, monospace`;
  const w = Math.max(1, Math.ceil(ctx.measureText(l).width) + 2), h = 14 * scale + 2;
  const big = document.createElement('canvas'); big.width = w * S; big.height = h * S;
  const bg = big.getContext('2d');
  bg.font = f; bg.fillStyle = '#fff'; bg.textBaseline = 'top'; bg.fillText(l, 0, S);
  const src = bg.getImageData(0, 0, w * S, h * S).data;
  c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), d = g.createImageData(w, h), p = d.data;
  const hx = col.length === 4 ? '#' + [...col.slice(1)].map(ch => ch + ch).join('') : col;
  const rgb = [1, 3, 5].map(i => parseInt(hx.slice(i, i + 2), 16));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) a += src[((y * S + yy) * w * S + x * S + xx) * 4 + 3];
    if (a / (S * S) > 120) { const o = (y * w + x) * 4; p[o] = rgb[0]; p[o + 1] = rgb[1]; p[o + 2] = rgb[2]; p[o + 3] = 255; }
  }
  g.putImageData(d, 0, 0);
  if (textCache.size > 600) textCache.clear();
  textCache.set(key, c);
  return c;
}
function text(s, x, y, col, align = 'left', scale = 1) {
  s.split('\n').forEach((l, i) => {
    if (!l) return;
    const c = lineImg(l, col, scale);
    const ox = align === 'center' ? c.width / 2 : align === 'right' ? c.width : 0;
    ctx.drawImage(c, Math.round(x - ox), Math.round(y + i * 14 * scale - 1));
  });
}
function slice9(img, x, y, w, h, L = 6, R = 6, T = 6, B = 6) {
  const iw = img.width, ih = img.height, mw = iw - L - R, mh = ih - T - B, dw = w - L - R, dh = h - T - B;
  const parts = [[0, L, 0, L], [L, mw, L, dw], [iw - R, R, w - R, R]];
  const rows = [[0, T, 0, T], [T, mh, T, dh], [ih - B, B, h - B, B]];
  for (const [sy, sh, oy, oh] of rows) for (const [sx, sw, ox, ow] of parts) ctx.drawImage(img, sx, sy, sw, sh, x + ox, y + oy, ow, oh);
}
const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const spr = (n, x, y, s = 1) => { const im = IMG[n]; if (im && im.width) ctx.drawImage(im, Math.round(x), Math.round(y), im.width * s, im.height * s); };
const sprFeet = (n, x, y, s = 1) => { const im = IMG[n]; if (im && im.width) spr(n, x - im.width * s / 2, y - im.height * s, s); };
const sprMid = (n, x, y, s = 1) => { const im = IMG[n]; if (im && im.width) spr(n, x - im.width * s / 2, y - im.height * s / 2, s); };

// ---------------- pixel masks and recolors
function maskCv(rows, pal) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  return c;
}
const MASK = {
  fight: ['..............', '......##......', '.....####.##..', '....########..', '....#######...', '.....#######..', '......#######.', '.....########.', '....###.####..', '...###...##...', '..###.........', '.###..........', '.##...........', '..............'],
  act: ['..............', '..............', '..##########..', '.############.', '.############.', '.###..##..###.', '.############.', '.############.', '..##########..', '....###.......', '...###........', '..##..........', '..............', '..............'],
  item: ['..............', '..............', '.....####.....', '....#....#....', '..##########..', '.#####..#####.', '.#####..#####.', '.###......###.', '.###......###.', '.#####..#####.', '.#####..#####.', '..##########..', '..............', '..............'],
  brk: ['##............', '#.............', '..............', '..............', '..............', '..............', '..............', '..............', '..............', '..............', '..............', '..............', '.............#', '............##'],
  doorC: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#..........#', '#.###......#', '#.#.#......#', '#.###......#', '#..........#', '#..........#', '#..........#', '#..........#', '#..........#', '#..........#', '############'],
  doorO: ['###########.....', '#.........###...', '#.........#.##..', '#.........#..#..', '#....#....#..#..', '#...###...#..#..', '#..#####..#..#..', '#.#######.#..#..', '#...###...#..#..', '#...###...#..#..', '#...###...#..#..', '#...###...#..#..', '#...###...#..#..', '#####.#####.##..', '...........##...', '................'],
  arrow: ['#..', '.#.', '..#', '.#.', '#..'],
  pin: ['.ab.', 'abbc', 'bbcc', '.cc.'],
  bang: ['##', '##', '##', '##', '##', '..', '##'],
};
const AXE_PULSE = ['#1c5c63', '#497d82', '#649095', '#9ab7ba', '#ccdbdc', '#f5f8f8', '#ffffff', '#ffffff', '#f5f8f8', '#ccdbdc', '#9ab7ba', '#649095', '#497d82', '#1c5c63'];
const iconCache = {};
function icon(name, col) { const k = name + col; return iconCache[k] || (iconCache[k] = maskCv(MASK[name], { '#': col, a: '#f4eaff', b: '#e2c8ff', c: '#c79cf5' })); }
// Recolor a sprite: every pixel of color `from` (rgb) becomes `to`.
const recCache = {};
function recolor(n, from, to) {
  const k = n + to; if (recCache[k]) return recCache[k];
  const im = IMG[n], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, t = [1, 3, 5].map(i => parseInt(to.slice(i, i + 2), 16));
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] && Math.abs(p[i] - from[0]) + Math.abs(p[i + 1] - from[1]) + Math.abs(p[i + 2] - from[2]) < 40) { p[i] = t[0]; p[i + 1] = t[1]; p[i + 2] = t[2]; }
  g.putImageData(d, 0, 0); return recCache[k] = c;
}
const drawC = (c, x, y, s = 1) => ctx.drawImage(c, Math.round(x), Math.round(y), c.width * s, c.height * s);
const drawCMid = (c, x, y, s = 1) => drawC(c, x - c.width * s / 2, y - c.height * s / 2, s);
function silhouette(n, col) {
  const k = 'sil' + n + col; if (recCache[k]) return recCache[k];
  const im = IMG[n], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return recCache[k] = c;
}
// SPACEBAR (user spec, do not change): not pressed -> user's images 1 and 2 alternate;
// pressed -> image 3 (white), then back to the 1/2 loop. Files: spacebar_1 / spacebar_2 / spacebar_3 (= user's images 1/2/3).
function spaceSprite(nowMs, pressed) {
  if (pressed) return 'ui2/spacebar_3';
  return Math.floor(nowMs / 350) % 2 ? 'ui2/spacebar_2' : 'ui2/spacebar_1';
}
// self-check so this never silently regresses
console.assert(spaceSprite(0, false) === 'ui2/spacebar_1' && spaceSprite(400, false) === 'ui2/spacebar_2' && spaceSprite(0, true) === 'ui2/spacebar_3' && spaceSprite(400, true) === 'ui2/spacebar_3', 'spacebar animation spec broken');
// keystroke sprite (user's WASD keys) in red (player attack) or purple (enemy attack)
const keys = (k, col) => recolor('ui/wasd_' + k, [111, 0, 65], col);
// strip frame helper: sheets laid out horizontally
function frameOf(n, i, fw) { const im = IMG[n]; return { im, sx: i * fw, w: fw, h: im.height }; }
function drawFrame(n, i, fw, x, y, s = 1) { const f = frameOf(n, i, fw); ctx.drawImage(f.im, f.sx, 0, f.w, f.h, Math.round(x), Math.round(y), f.w * s, f.h * s); }

// ============================================================ state
let fade = 1;
const overlays = [];       // texts drawn above the fade: {s,x,y,col,a,scale,align}
let hint = null;           // move hint
let scene = 'none';        // 'world' | 'battle' | 'none'
const flags = { rio: false, battleDone: false, coffee: 2, heroDiscard: false };
const HPS = { unk: { hp: 40, max: 40 }, rio: { hp: 44, max: 44 } };   // HP outside battle (status window)
const resetHP = () => { HPS.unk.hp = HPS.unk.max; HPS.rio.hp = HPS.rio.max; };

// ============================================================ dialogue
const dlg = { open: false, name: '', body: '', more: false, opts: null, sel: 0 };
async function say(name, s) {
  Object.assign(dlg, { open: true, name: name || '', body: '', more: false, opts: null });
  const full = wrap(s, 266);
  await frame();
  // Typewriter: one character at a time; punctuation adds a short pause (never rewinds).
  let last = 0, timer = 0;
  while (last < full.length) {
    if (P('ok') || P('no')) break;
    timer -= dt;
    while (timer <= 0 && last < full.length) {
      const c = full[last++];
      timer += 1 / 32;
      if ('.?!…'.includes(c) && full[last] !== c) timer += 0.2; else if (c === ',') timer += 0.1;
      if (c !== ' ' && c !== '\n' && last % 2 === 0) sfx(name ? 'blip' : 'blipLow');
    }
    dlg.body = full.slice(0, last);
    await frame();
  }
  dlg.body = full; dlg.more = true;
  await waitOk();
  dlg.more = false;
}
async function choose(opts, cancel = -1) {
  Object.assign(dlg, { open: true, opts, sel: 0, more: false });
  await frame();
  while (true) {
    if (P('left') || P('up')) { dlg.sel = (dlg.sel + opts.length - 1) % opts.length; sfx('move'); }
    if (P('right') || P('down')) { dlg.sel = (dlg.sel + 1) % opts.length; sfx('move'); }
    if (P('ok')) { sfx('select'); break; }
    if (cancel >= 0 && P('no')) { dlg.sel = cancel; sfx('cancel'); break; }
    await frame();
  }
  const s = dlg.sel; dlg.opts = null; return s;
}
const closeDlg = () => { dlg.open = false; dlg.opts = null; };
function drawDialogue() {
  if (!dlg.open) return;
  const x = 10, y = 156, w = 300, h = 72;
  slice9(IMG['ui2/textbox'], x, y, w, h, 3, 3, 3, 3);
  let ty = y + 9;
  if (dlg.name) { text(dlg.name, x + 12, ty, C.name2); ty += 14; }
  if (dlg.body) drawC(icon('arrow', '#111'), x + 20, ty + 4);
  text(dlg.body, x + 30, ty, C.dark);
  if (dlg.more && (performance.now() / 1000) % 0.8 < 0.5) drawC(icon('arrow', '#7a3cc8'), x + w - 14, y + h - 13);
  if (dlg.opts) {
    const slot = (w - 40) / dlg.opts.length, oy = y + h - 22;
    dlg.opts.forEach((o, i) => text(o, x + 32 + slot * i, oy, i === dlg.sel ? C.name2 : C.dark));
    spr('ui/ui_cursor', x + 32 + slot * dlg.sel - 11, oy);
  }
}

// ============================================================ overworld
const MAP = [
  '########################################################',
  '#WWWWWWWWWWW##WWWWWWWWWWWWWW##WWWWWWWWWWWWWW##WWWWWWWWW#',
  '......m.....WW.......s......WW..........r...WWBBB......#',
  '............................................r.BBB......#',
  '...S.....p.........r.......................XX.BBB..T...#',
  '....................................N.........BBB......#',
  '......r..........p..........r..........r....X.BBB......#',
  '..............................................BBB......#',
  '########################################################',
];
const MW = MAP[0].length, MH = MAP.length, MX = 16, MY = 9;
const world = { things: [], npcs: {}, player: null, followers: [], trail: [], canMove: false, busy: false, inv: false, mapCv: null, cam: [0, 0], triggers: [] };

function cell(x, y) { return (y < 0 || y >= MH || x < 0 || x >= MW) ? ' ' : MAP[y][x]; }
function actor(id, x, y) { return { id, x, y, dir: 'down', walking: false, t: 0, over: null }; }

function buildWorld(inv) {
  Object.assign(world, { things: [], npcs: {}, followers: [], trail: [], triggers: [], inv });
  const T = n => (inv ? 'tiles_inv/' : 'tiles/') + n, O = n => (inv ? 'obj_inv/' : 'obj/') + n;
  const mc = document.createElement('canvas'); mc.width = (MW + MX * 2) * 16; mc.height = (MH + MY * 2) * 16;
  const m = mc.getContext('2d');
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = -MY; y < MH + MY; y++) for (let x = -MX; x < MW + MX; x++) {
    let c = cell(x, y), t;
    if (x <= 0 && y >= 2 && y < MH - 1) c = '.';
    if (x >= 49) c = ' ';   // nothing visible behind the collapsed building   // the road looks like it keeps going to the left (still blocked)
    if (x < 0 && y === 1) c = 'W'; if (x < 0 && (y === 0 || y === MH - 1)) c = '#';
    if (c === '#') t = 'wall_top'; else if (c === 'W') t = 'wall_face_' + ((x * 7 + y) % 3 === 0 ? 1 : 0); else if (c === ' ') t = 'void';
    else { const r = rnd() * 10; t = 'floor_' + (r < 6 ? 0 : r < 8 ? 1 : r < 9 ? 2 : 3); }
    m.drawImage(IMG[T(t)], (x + MX) * 16, (y + MY) * 16);
  }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const c = MAP[y][x], cx = x * 16 + 8, by = y * 16 + 16;
    const add = (id, img, extra) => { const t = { id, img, x: cx, y: by, cells: [[x, y]] }; if (extra) extra(t); world.things.push(t); };
    if (c === 'm') add('monitor', O('monitor'));
    if (c === 's') add('sign', O('sign'));
    if (c === 'r') add('rubble', O('rubble'));
    if (c === 'X') add('bigrubble', O('rubble'));
    if (c === 'B') { const b = world.things.find(t => t.id === 'blockade'); if (b) b.cells.push([x, y]); else add('blockade', O('blockade'), t => { t.y = 150; t.x = 48 * 16 + 8 - 16; }); }
    if (c === 'p') m.drawImage(IMG[O('puddle')], (x + MX) * 16, (y + MY) * 16);
    if (c === 'T') world.trashX = cx;   // no trash sprite on the map: the trash lives in the status window
    if (c === 'S') world.player = actor('unk', cx, by - 6);
    if (c === 'N') { world.npcs.civ = actor('civ', cx, by - 6); world.npcs.civ.dir = 'left'; }
  }
  world.mapCv = mc;
}
function solidCell(cx, cy) {
  const c = cell(cx, cy);
  if (c === '#' || c === 'W' || c === ' ') return true;
  for (const t of world.things) if (t.cells.some(([a, b]) => a === cx && b === cy)) return true;
  for (const n of Object.values(world.npcs)) if (n && Math.floor(n.x / 16) === cx && Math.floor((n.y - 4) / 16) === cy) return true;
  return false;
}
function blocked(x, y) {
  for (const dx of [-4.5, 0, 4.5]) for (const dy of [-5, -2.5, 0]) if (solidCell(Math.floor((x + dx) / 16), Math.floor((y + dy) / 16))) return true;
  return false;
}
const dirVec = d => ({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[d]);
function face(a, vx, vy) { if (!vx && !vy) return; a.dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : (vy < 0 ? 'up' : 'down'); }

function updateWorld() {
  const p = world.player; if (!p) return;
  p.walking = false;
  if (world.canMove && !world.busy) {
    const [mx, my] = moveVec();
    if (mx || my) {
      face(p, mx, my);
      const len = Math.hypot(mx, my), sp = (Hd('no') ? 112 : 72) * dt;
      const dx = mx / len * sp, dy = my / len * sp;
      let moved = false;
      if (!blocked(p.x + dx, p.y)) { p.x += dx; moved = true; }
      if (!blocked(p.x, p.y + dy)) { p.y += dy; moved = true; }
      p.walking = moved;
      if (moved) {
        const last = world.trail[world.trail.length - 1];
        if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 1) world.trail.push({ x: p.x, y: p.y, dir: p.dir });
        const keep = 18 * (world.followers.length + 1) + 2; if (world.trail.length > keep) world.trail.splice(0, world.trail.length - keep);
      }
    }
    if (P('ok')) interact();
    else if (P('menu')) { runEvent(async () => { if (await settingsMenu() === 'enter') await enterTrash(); }); return; }
    for (const t of world.triggers) if (!t.fired && p.x >= t.x0 && p.x <= t.x1) { t.fired = true; runEvent(t.fn); break; }
  }
  world.followers.forEach((f, i) => {
    const s = world.trail[world.trail.length - 1 - 18 * (i + 1)];
    if (!s) { f.walking = false; return; }
    f.walking = Math.hypot(f.x - s.x, f.y - s.y) > 0.01; f.x = s.x; f.y = s.y; f.dir = s.dir;
  });
  const all = [p, ...world.followers, ...Object.values(world.npcs)];
  for (const a of all) if (a) a.t = a.walking ? a.t + dt * 8 : 0;
  if (scene === 'world') {
    world.cam[0] = Math.round(Math.max(0, Math.min(MW * 16 - W, p.x - W / 2)));
    world.cam[1] = Math.round((MH * 16 - H) / 2);
  }
}
async function runEvent(fn) { world.busy = true; await fn(); world.busy = false; }
function interact() {
  const p = world.player, [vx, vy] = dirVec(p.dir);
  const px = p.x + vx * 11, py = p.y - 3 + vy * 11, cx = Math.floor(px / 16), cy = Math.floor(py / 16);
  for (const t of world.things) if (t.cells.some(([a, b]) => a === cx && b === cy)) return runEvent(() => onInteract(t.id));
  for (const [k, n] of Object.entries(world.npcs)) if (n && Math.hypot(n.x - px, n.y - py) < 12) return runEvent(() => onInteract(k));
  for (const f of world.followers) if (Math.hypot(f.x - px, f.y - py) < 11) return runEvent(() => onInteract('party_' + f.id));
}
async function walk(a, tx, ty, speed = 48) {
  face(a, tx - a.x, ty - a.y); a.walking = true;
  while (Math.hypot(a.x - tx, a.y - ty) > 0.5) {
    const d = Math.hypot(tx - a.x, ty - a.y), s = Math.min(d, speed * dt);
    a.x += (tx - a.x) / d * s; a.y += (ty - a.y) / d * s; a.t += dt * 8;
    await frame();
  }
  a.x = tx; a.y = ty; a.walking = false;
}
const CYC = [1, 0, 2, 0];
function actorSprite(a) { return a.over ? 'chars/' + a.over : `chars/${a.id}_${a.dir}_${a.walking ? CYC[Math.floor(a.t) % 4] : 0}`; }
function drawWorld() {
  const [cx, cy] = world.cam;
  ctx.drawImage(world.mapCv, -cx - MX * 16, -cy - MY * 16);
  const items = [];
  for (const t of world.things) items.push({ y: t.y, n: t.img, x: t.x });
  for (const a of [world.player, ...world.followers, ...Object.values(world.npcs), ...(world.extra || [])]) if (a) items.push({ y: a.y, n: actorSprite(a), x: a.x });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) sprFeet(it.n, it.x - cx, it.y - cy + 3);
}

// ============================================================ battle
// Spec: entry like a classic RPG transition (party slides left into stance).
// Player attack: the enemy flashes afterimages where it might dodge; red keystroke + "!" -> press the
// direction (WASD) it really dodged to, as fast as you can.
// Enemy attack: crosshairs appear in turn around/on the hero (only the hero is shown); memorize them,
// then pick WASD on the beats of a rhythm bar (purple keystroke); attacks land on the aimed spots.
// Exit (door, top right): escape if you take no hit in the next enemy turn (1.5x speed, sometimes double).
const B = { on: false };
const BTN = ['fight', 'act', 'item'], BTNN = ['공격', '행동', '아이템'];
const DIRK = { up: 'w', left: 'a', down: 's', right: 'd' };
const pressedDir = () => { for (const k of ['up', 'left', 'right']) if (P(k)) return DIRK[k]; return null; };   // S/down is not a dodge
const HERO_C = [150, 102];                                          // hero feet in the enemy turn
const PANEL_Y = 170;   // top line of the bottom battle panel
const SPOT = { c: [0, 0], w: [0, -44], a: [-54, 0], d: [54, 0] };   // no dodging downward
const DODGE = { w: [0, -34], a: [-46, 0], d: [46, 0], s: [0, 26] };  // enemy dodge offsets (S = enemy ducks down, player attack only)
const pressedAtk = () => { for (const k of ['up', 'left', 'down', 'right']) if (P(k)) return DIRK[k]; return null; };   // player attack: S counts
function member(id) {
  return id === 'ext'
    ? { id, name: '행인', hp: 34, max: 34, atk: 8, col: '#c8b27a', bar: '#d9b25a', barLost: '#4a3a18', acts: ['소리치기', '응원하기'], fx: 40, fy: 150, flash: 0 }
    : { id: 'unk', name: '???', hp: 40, max: 40, atk: 10, col: '#7d93cc', bar: '#4fb3a9', barLost: '#1e4542', acts: ['살펴보기', '말 걸기'], fx: 70, fy: 126, flash: 0 };
}
// battle music (user's track), looped while a battle is on
const BGM = new Audio('art/bgm/first_battle.mp3?v=' + BUILD); BGM.loop = true; BGM.preload = 'auto';
const bgmVol = () => 0.7 * VOL.bgm / 10;
let bgmFading = false;
// prologue ambience (user): a quiet, slightly wrong low hum ("우우웅") until the anomaly appears. Synthesised, no file.
let AMB = null;
function ambStart() {
  if (!AC || AMB) return;
  const out = AC.createGain(); out.gain.value = 0; out.connect(AC.destination);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.7; lp.connect(out);
  const oscs = [];
  for (const [f, type, v] of [[55, 'sine', 0.5], [55.7, 'sine', 0.4], [82.4, 'triangle', 0.12], [110.9, 'sine', 0.06]]) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(lp); o.start(); oscs.push(o);
  }
  // slow swell: the hum breathes in and out
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 140; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(); oscs.push(lfo);
  // faint airy noise underneath
  const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = AC.createBufferSource(), nf = AC.createBiquadFilter(), ng = AC.createGain();
  n.buffer = buf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 600; nf.Q.value = 0.6; ng.gain.value = 0.025;
  n.connect(nf); nf.connect(ng); ng.connect(out); n.start(); oscs.push(n);
  // every so often the pitch sags a little — something is off
  const wob = setInterval(() => { if (!AMB) return; const t = AC.currentTime; oscs[1].frequency.setTargetAtTime(54.2 + Math.random() * 2.4, t, 1.5); }, 4000);
  AMB = { out, oscs, wob };
  out.gain.setTargetAtTime(0.32 * VOL.bgm / 10, AC.currentTime, 1.2);
}
function ambStop(sec = 1.5) {
  if (!AMB) return; const a = AMB; AMB = null; clearInterval(a.wob);
  a.out.gain.setTargetAtTime(0, AC.currentTime, sec / 4);
  setTimeout(() => { a.oscs.forEach(o => { try { o.stop(); } catch (e) { } }); a.out.disconnect(); }, sec * 1000 + 200);
}
function applyBgmVol() { if (!bgmFading) BGM.volume = bgmVol(); if (AMB) AMB.out.gain.setTargetAtTime(0.32 * VOL.bgm / 10, AC.currentTime, 0.1); }
BGM.volume = bgmVol();
function bgmStop(time = 0.6) {
  const v0 = BGM.volume, t0 = performance.now(); bgmFading = true;
  const step = () => { const k = (performance.now() - t0) / (time * 1000); if (k >= 1) { BGM.pause(); BGM.currentTime = 0; bgmFading = false; BGM.volume = bgmVol(); return; } BGM.volume = v0 * (1 - k); requestAnimationFrame(step); };
  step();
}
async function battle(setup) {
  BGM.currentTime = 0; bgmFading = false; BGM.volume = bgmVol(); BGM.play().catch(() => {});
  while (true) {
    Object.assign(B, { on: true, setup, party: ['unk', 'ext'].map(member), enemyHp: setup.hp, enemyMax: setup.hp, turn: 0, slow: 1, weak: false, buff: 1,
      text: '', buttons: null, list: null, pops: [], shake: 0, enemyAlpha: 1, enemyFlash: 0, enemyOff: [0, 0],
      phase: 'menu', entry: 0, ghosts: [], keyUI: null, aims: null, hero: null, bar: null, dodgeUI: false, booms: [], escaping: false, hits: 0, saidLow: false, say: null });
    scene = 'battle';
    fade = 0;
    for (let t = 0; t < 0.55; t += dt) { B.entry = t / 0.55; await frame(); }   // slide in
    B.entry = 1;
    const out = await battleLoop();
    if (out === 'lose') {
      await fadeTo(1, 0.6);
      overlays.push({ s: '…아직 끝낼 수 없어.', x: 160, y: 104, col: '#fff', align: 'center' }, { s: 'Z: 다시 시도', x: 160, y: 136, col: '#c8b4f0', align: 'center' });
      await waitOk(); sfx('select'); overlays.length = 0; flags.coffee = Math.max(flags.coffee, 1);
      continue;
    }
    await fadeTo(1, 0.4);
    HPS.unk.hp = Math.max(1, Math.min(HPS.unk.max, B.party[0].hp));   // carry the hero's HP out of the battle
    B.on = false; scene = 'world'; bgmStop();
    return out;
  }
}
// the anomaly talks in a small speech bubble beside it: typed out, with a stuttering glitch on the newest letter
async function enemySay(line) {
  B.say = { s: line, n: 0 }; sfx('glitch');
  const chars = [...line];
  let acc = 0;
  while (B.say.n < chars.length) {
    acc += dt; await frame();
    const ch = chars[B.say.n] || '';
    const delay = ch === '…' || ch === '.' || ch === ',' ? 0.22 : 0.06;
    if (acc >= delay) { acc = 0; B.say.n++; if (ch.trim() && ch !== '…') sfx('blip'); }
    if (P('ok')) B.say.n = chars.length;
  }
  for (let t = 0; t < 1.6 && !(t > 0.15 && P('ok')); t += dt) await frame();
  B.say = null;
}
const NOISE = '▓▒░#%@';
function drawEnemySay() {
  if (!B.say) return;
  const chars = [...B.say.s], shown = chars.slice(0, B.say.n);
  let line = shown.join('');
  if (B.say.n < chars.length && Math.random() < 0.7) line += NOISE[Math.floor(Math.random() * NOISE.length)];
  else if (Math.random() < 0.025 && shown.length > 1) { const i = Math.floor(Math.random() * shown.length); shown[i] = NOISE[Math.floor(Math.random() * NOISE.length)]; line = shown.join(''); }
  ctx.font = FONT;
  const full = Math.ceil(ctx.measureText(B.say.s).width);
  const w = full + 14, h = 22, x = Math.max(4, 238 - w), y = 44;   // user's bubble art, tail bottom-right toward the anomaly
  const jx = Math.random() < 0.04 ? (Math.random() < 0.5 ? -1 : 1) : 0;
  slice9(IMG['ui2/bubble'], x + jx, y, w, h, 3, 4, 2, 5);
  text(line, x + 7 + jx, y + 3, '#2a1840');
}
// battle text: re-wrap every line to the panel width so nothing runs off the screen edge
const fitCache = new Map();
function fitText(t) { let v = fitCache.get(t); if (v === undefined) { v = t.split('\n').map(l => wrap(l, 284)).join('\n'); if (fitCache.size > 200) fitCache.clear(); fitCache.set(t, v); } return v; }
async function bsay(who, s) { B.text = wrap((who ? who + ': ' : '') + s, 268); await frame(); sfx('blip'); await waitOk(); }
async function battleLoop() {
  const s = B.setup;
  sfx('encounter');
  if (s.tutorial) {
    await bsay('행인', '일단 저걸 멈춰야 해! 「공격」을 고르면 저게 이리저리 피하는 잔상이 보일 거야. 흐린 건 가짜야.');
    await bsay('행인', '잔상 사이에 진하게, 다른 소리로 섞인 게 진짜야. 그 방향을 외워 뒀다가 「!」가 뜨면 W·A·S·D로 눌러!');
  }
  while (true) {
    B.phase = 'menu';
    const flavor = s.flavor[Math.min(B.turn, s.flavor.length - 1)];
    const ch = [], sub = [], tgt = [];
    let i = 0;
    while (i < B.party.length) {
      if (B.party[i].hp <= 0) { ch[i] = -1; i++; continue; }
      const r = await chooseAction(i, flavor);
      if (r.back) { let j = i - 1; while (j >= 0 && B.party[j].hp <= 0) j--; if (j >= 0) i = j; continue; }
      ch[i] = r.c; sub[i] = r.sub; tgt[i] = r.target; i++;
      if (r.c === 3) break;   // exit chosen: the whole party tries to run
    }
    B.buttons = null;
    if (ch.includes(3)) {
      if (!s.canExit) { await bsay('행인', '지금은 못 도망가! 저걸 멈춰야 해.'); continue; }
      B.escaping = true;
      await bsay(null, '나갈 틈을 노린다… 다음 공격을 전부 피하면 탈출할 수 있다!');
    } else {
      for (let k = 0; k < B.party.length; k++) { if (ch[k] === 2) await useItem(B.party[k], tgt[k]); if (ch[k] === 1) await doAct(B.party[k], sub[k]); }
      for (let k = 0; k < B.party.length; k++) if (ch[k] === 0 && B.enemyHp > 0) await attackQTE(B.party[k]);
      B.buff = 1;
      if (B.enemyHp <= 0) {
        if (s.lastLine) { B.text = ''; await enemySay(s.lastLine); }
        sfx('glitch');
        for (let t = 0; t < 1.2; t += dt) { B.enemyAlpha = 1 - t / 1.2; await frame(); }
        B.enemyAlpha = 0;
        await bsay(null, `${s.name}의 움직임이 멈췄다.`);
        return 'win';
      }
    }
    // enemy turn
    B.phase = 'menu';
    const low = s.lowLine && B.enemyHp < B.enemyMax * 0.35 && !B.saidLow;
    if (low) B.saidLow = true;
    B.text = '';
    if (low) await enemySay(s.lowLine); else if (B.turn < s.lines.length) await enemySay(s.lines[B.turn]);   // each line once, no repeats
    await enemyAttack();
    if (B.escaping) {
      const ok = B.hits === 0; B.escaping = false;
      if (ok) { sfx('win'); await bsay(null, '공격을 전부 피하고 빠져나왔다!'); return 'exit'; }
      await bsay(null, '…빠져나가지 못했다.');
    }
    B.slow = 1; B.weak = false; B.turn++;
    if (B.party[0].hp <= 0) return 'lose';
  }
}
async function chooseAction(mi, flavor) {
  const m = B.party[mi]; let sel = 0;   // 0..2 buttons, 3 = exit door
  while (true) {
    B.text = wrap(`${flavor}\n[${m.name}] ${sel === 3 ? '나가기' : BTNN[sel]}`, 268);
    B.buttons = { mi, sel, t: (B.buttons && B.buttons.t) || 0 };
    await frame();
    if (P('left')) { sel = sel === 3 ? 2 : (sel + 2) % 3; sfx('move'); continue; }
    if (P('right')) { sel = sel === 3 ? 0 : (sel + 1) % 3; sfx('move'); continue; }
    if (P('up')) { sel = 3; sfx('move'); continue; }
    if (P('down') && sel === 3) { sel = 0; sfx('move'); continue; }
    if (P('no') && mi > 0) { sfx('cancel'); return { back: true }; }
    if (P('ok')) {
      sfx('select');
      if (sel === 0 || sel === 3) { B.buttons.chosen = true; return { c: sel }; }
      const opts = sel === 1 ? m.acts : (flags.coffee > 0 ? [`캔커피 x${flags.coffee}`] : []);
      if (!opts.length) { B.text = '아이템이 없다.'; await wait(0.6); continue; }
      const p = await chooseList(opts);
      if (p < 0) continue;
      if (sel === 2) {   // item: pick who it's for
        const alive = B.party.map((q, qi) => qi).filter(qi => B.party[qi].hp > 0);
        const t = await chooseList(alive.map(qi => `${B.party[qi].name}  ${B.party[qi].hp}/${B.party[qi].max}`));
        if (t < 0) continue;
        return { c: sel, sub: p, target: alive[t] };
      }
      return { c: sel, sub: p };
    }
  }
}
async function chooseList(opts) {
  B.text = ''; B.list = { opts, sel: 0 };
  await frame();
  while (true) {
    const L = B.list;
    if (P('left') || P('up')) { L.sel = (L.sel + opts.length - 1) % opts.length; sfx('move'); }
    if (P('right') || P('down')) { L.sel = (L.sel + 1) % opts.length; sfx('move'); }
    if (P('ok')) { sfx('select'); B.list = null; return L.sel; }
    if (P('no')) { sfx('cancel'); B.list = null; return -1; }
    await frame();
  }
}
function pop(s, x, y, col) { B.pops.push({ s, x, y, col, t: 0 }); }
async function useItem(user, target) {
  if (flags.coffee <= 0) return bsay(null, '가방이 비어 있다.');
  flags.coffee--;
  const tg = B.party[target] && B.party[target].hp > 0 ? B.party[target] : user;
  const heal = Math.min(15, tg.max - tg.hp); tg.hp += heal; sfx('heal');
  pop('+' + heal, tg.fx, tg.fy - 64, '#78e68c');
  await bsay(null, `${user.name}은(는) 캔커피를 꺼냈다. ${tg.name}의 HP가 ${heal} 회복됐다. 아직 미지근하다.`);
}
async function doAct(m, a) {
  const s = B.setup, act = m.acts[a];
  if (act === '살펴보기') await bsay(null, `${s.name} — 공격 ${s.atk}  방어 0\n사람의 모습이 아직 조금 남아 있다. 어딘가를 계속 바라본다.`);
  if (act === '말 걸기') { B.weak = true; await bsay(null, '말을 걸었다. 이상체가 잠시 멈칫했다… 이번 공격 횟수가 줄어든다.'); }
  if (act === '소리치기') { B.slow = 0.7; await bsay('행인', '이쪽이다, 이 괴물아!'); await bsay(null, '이상체가 소리에 정신이 팔렸다. 공격이 느려진다!'); }
  if (act === '응원하기') { B.buff = 1.5; await bsay('행인', '할 수 있어! 한 방 제대로 먹여!'); await bsay(null, '다음 공격의 위력이 올라갔다!'); }
}

// ---------------- player attack: afterimages pass one at a time, then red keystroke + "!" in the middle
async function attackQTE(m) {
  B.phase = 'qte';
  B.text = `[${m.name}] 공격 — 이상체가 어디로 피하는지 잘 봐!`;
  const dirs = ['w', 'a', 's', 'd'], real = dirs[Math.floor(Math.random() * 4)];
  const n = 3 + (B.turn > 0 ? 1 : 0);
  const path = [];
  const realAt = Math.floor(Math.random() * n);   // the real dodge is hidden somewhere in the middle of the afterimages
  for (let i = 0; i < n; i++) {
    if (i === realAt) { path.push(real); continue; }
    let d; do d = dirs[Math.floor(Math.random() * 4)]; while (d === path[i - 1] || (i + 1 === realAt && d === real)); path.push(d);
  }
  await wait(0.35);
  // one afterimage at a time; the real one is solid and has its own sound
  for (let i = 0; i < n; i++) {
    const d = path[i], isReal = i === realAt;
    if (isReal) { B.enemyOff = DODGE[d]; sfx('glitch'); } else { B.ghosts = [{ d, a: 0.4 }]; sfx('move'); }
    await wait(0.2);
    B.ghosts = []; B.enemyOff = [0, 0];
    await wait(0.06);
  }
  await wait(0.25);
  B.text = '「!」가 뜨면 피한 방향을 눌러!';
  B.keyUI = { col: '#ff2a2a', k: 'none', bang: false, x: 160, y: 96 };
  const delay = 0.6 + Math.random() * 2.4;   // "!" within 3 s
  let t = 0, result = null;
  await frame();
  while (t < delay) { t += dt; const d = pressedAtk(); if (d) { result = { early: true, d }; break; } await frame(); }
  let rt = 0;
  if (!result) {
    B.keyUI.bang = true; sfx('select');
    await frame();
    while (rt < 0.5) { rt += dt; const d = pressedAtk(); if (d) { result = { d }; break; } await frame(); }
  }
  if (result) B.keyUI.k = result.d;
  await wait(0.25);
  B.keyUI = null;
  if (!result || result.early || result.d !== real) {
    pop(result && result.early ? '너무 빨라!' : 'MISS', 252, 58, '#aaa');
    B.text = result && result.early ? '너무 일찍 눌렀다…' : `빗나갔다… (정답: ${real.toUpperCase()})`;
    await wait(0.7); return;
  }
  const buff = m.id === 'unk' ? B.buff : 1;
  const dmg = Math.max(1, Math.round(m.atk * (0.7 + (1 - rt / 0.5) * 1.3) * buff + Math.floor(Math.random() * 3)));
  B.enemyOff = DODGE[real];
  B.enemyHp -= dmg; sfx('slash');
  pop(String(dmg), 252 + DODGE[real][0], 58 + DODGE[real][1], rt < 0.15 ? '#ffe14f' : '#fff');
  for (let k = 0; k < 0.3; k += dt) { B.enemyFlash = 1; await frame(); }
  B.enemyFlash = 0; B.enemyOff = [0, 0];
  B.text = `${B.setup.name}  HP ${Math.max(0, B.enemyHp)}/${B.enemyMax}   (반응 ${(rt * 1000) | 0}ms)`;
  await wait(0.5);
}

// ---------------- enemy attack: memorize crosshairs, then one quick dodge bar per attack at the hero's feet
async function enemyAttack() {
  B.phase = 'enemy'; B.hits = 0;
  B.hero = { pos: 'c', flash: 0 };
  let n = 3 + Math.floor(Math.random() * 3);   // 3..5 attacks
  if (B.weak) n = Math.max(3, n - 1);
  if (B.escaping && Math.random() < 0.35) n *= 2;
  const pool = ['c', 'w', 'a', 'd'];            // never below the hero
  const attacks = [];
  for (let i = 0; i < n; i++) {
    const k = 1 + Math.floor(Math.random() * 3);   // 1..3 of the 4 spots: always somewhere to stand
    attacks.push(pool.slice().sort(() => Math.random() - 0.5).slice(0, k));
  }
  const first = B.setup.tutorial && B.turn === 0;
  B.text = '';
  await wait(0.6);
  const spd = (B.escaping ? 1.5 : 1) / (B.slow < 1 ? 1.3 : 1);
  for (const a of attacks) { B.aims = a; sfx('move'); await wait(0.75 / spd); B.aims = null; await wait(0.2 / spd); }
  B.text = wrap(first ? '박자마다 바가 보라색 칸에 들어올 때 피할 방향(W·A·D)을 입력! 안 누르면 제자리, S는 운에 맡기는 가드.' : '박자에 맞춰 피할 방향을 입력!', 290);
  await wait(0.3);
  B.dodgeUI = true; B.inputs = []; B.inputsN = n;
  // 1) input: one short bar per attack. Nothing lands yet; the picks are only recorded.
  const picks = [];
  for (let i = 0; i < n; i++) {
    const D = 0.7 / spd, len = 0.34 + Math.random() * 0.2, z0 = 0.25 + Math.random() * (0.7 - len), z1 = z0 + len;   // zone length is random (long)
    B.keyUI = { col: '#8a4dff', k: 'none', bang: false, x: 0, y: 0, hero: true };
    B.bar = { p: 0, z0, z1, i, n, res: null };
    let t = 0, pick = null;
    sfx('move');
    await frame();
    while (t < D) {
      t += dt; B.bar.p = t / D;
      const d = pressedDir() || (P('down') ? 's' : null);   // S = guard gamble
      if (d && !B.bar.res) {
        const inZone = B.bar.p >= z0 && B.bar.p <= z1;
        B.bar.res = inZone ? 'ok' : 'miss';
        if (inZone) { pick = d; sfx('select'); } else sfx('cancel');
        B.keyUI.k = d;
      }
      await frame();
    }
    picks.push(pick); B.inputs.push(pick);   // missed / no press = stay in place
    await wait(0.08);
    B.keyUI = null; B.bar = null;
  }
  // 2) confirm: only the spacebar and one dodge bar. Space in the zone = the picks count;
  //    a miss (or no press) throws every pick away and the hero just stands still.
  B.text = '마지막! 바가 보라색 칸에 들어올 때 스페이스바!'; B.spaceOnly = true;
  await wait(0.35);
  {
    const D = 0.9 / spd, len = 0.5 + Math.random() * 0.12, z0 = 0.2 + Math.random() * (0.72 - len), z1 = z0 + len;   // spacebar: wide zone
    B.bar = { p: 0, z0, z1, i: 0, n: 1, res: null, label: 'SPACE' };
    let t = 0;
    sfx('move'); await frame();
    while (t < D) {
      t += dt; B.bar.p = t / D;
      if (P('space') && !B.bar.res) {
        const inZone = B.bar.p >= z0 - 0.08 && B.bar.p <= z1 + 0.08;   // lenient: small grace on both sides
        B.bar.res = inZone ? 'ok' : 'miss'; sfx(inZone ? 'select' : 'cancel');
      }
      await frame();
    }
    const ok = B.bar.res === 'ok';
    await wait(0.1);
    B.bar = null; B.spaceOnly = false;
    if (ok) pop('확정!', HERO_C[0], HERO_C[1] - 60, '#d9b8ff');
    else { for (let i = 0; i < picks.length; i++) picks[i] = null; B.inputs = picks.slice(); pop('회피 무효…', HERO_C[0], HERO_C[1] - 60, '#ff5a78'); sfx('hurt'); }
  }
  B.text = '';
  await wait(0.45);
  // 3) the attacks land in order; the hero moves to each recorded pick
  for (let i = 0; i < n; i++) {
    const pick = picks[i];
    B.inputCur = i;
    const guard = pick === 's';
    B.hero.pos = guard ? 'c' : (pick || 'c');
    B.hero.guard = guard;
    B.aims = attacks[i];
    await wait(0.12);
    B.booms = attacks[i].map(p => ({ p, t: 0 })); sfx('hit');
    if (attacks[i].includes(B.hero.pos)) {
      if (!guard) hurtHero(1);
      else {
        // S: 20% dodge, 50% half damage, 20% fail, 10% backfire (+20%)
        const r = Math.random(), [sx, sy] = SPOT.c;
        if (r < 0.2) { sfx('select'); pop('회피!', HERO_C[0] + sx - 46, HERO_C[1] + sy - 48, '#b8f0ff'); }
        else if (r < 0.7) { hurtHero(0.5); pop('가드', HERO_C[0] + sx - 46, HERO_C[1] + sy - 48, '#d9b8ff'); }
        else if (r < 0.9) { hurtHero(1); pop('실패', HERO_C[0] + sx - 46, HERO_C[1] + sy - 48, '#aaa'); }
        else { hurtHero(1.2); pop('역효과!', HERO_C[0] + sx - 46, HERO_C[1] + sy - 48, '#ff5a78'); }
      }
    }
    B.hero.guard = false;
    B.aims = null;
    await wait(0.35 / spd);
    B.booms = [];
    B.hero.pos = 'c';
    await wait(0.18);
    if (B.party[0].hp <= 0) break;
  }
  B.text = ''; B.dodgeUI = false; B.inputs = null; B.inputCur = -1;
  B.hero = null; B.phase = 'menu';
}
function hurtHero(mult = 1) {
  // the hit lands on a random party member who is still standing
  const alive = B.party.filter(p => p.hp > 0), m = alive[Math.floor(Math.random() * alive.length)];
  const d = Math.max(1, Math.round((B.setup.atk * (B.weak ? 0.7 : 1) + Math.floor(Math.random() * 2)) * mult));
  m.hp = Math.max(0, m.hp - d); m.flash = 0.4; B.shake = 0.15; B.hits++; sfx('hurt');
  const [sx, sy] = SPOT[B.hero.pos];
  if (m === B.party[0]) { B.hero.flash = 0.4; pop('-' + d, HERO_C[0] + sx, HERO_C[1] + sy - 66, '#ff5a78'); }
  else pop(`${m.name} -${d}`, HERO_C[0] + sx + 50, HERO_C[1] + sy - 48, '#ffb35a');   // passerby damage: right of the hero
}

// ---------------- drawing
function drawBattle() {
  const T = performance.now() / 1000;
  ctx.save();
  if (B.shake > 0) { B.shake -= dt; ctx.translate(Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1)); }
  const g = IMG['battle/bg_grid'], ox = Math.floor(T * 8 % 32), oy = Math.floor(T * 4 % 32);
  ctx.globalAlpha = Math.min(1, B.entry * 1.5);
  for (let y = -32; y < H + 32; y += 32) for (let x = -32; x < W + 32; x += 32) ctx.drawImage(g, x - ox, y - oy);
  ctx.globalAlpha = 1;
  const enemyTurn = B.phase === 'enemy' && B.hero;
  // party (enemy turn: only the hero, standing on the 5-spot cross)
  if (!enemyTurn) {
    const e = 1 - (1 - B.entry) ** 3;
    for (const m of B.party) {
      if (m.flash > 0) m.flash -= dt;
      if (m.id !== 'unk') continue;   // companions fight (HP, commands) but aren't drawn
      const x = 160 + (m.fx - 160) * e, step = B.entry < 1 ? Math.floor(T * 10) % 2 + 1 : 0;
      ctx.globalAlpha = m.hp <= 0 ? 0.45 : 1;
      sprFeet(`chars/${m.id}_right_${step}`, x, m.fy, 2);
      ctx.globalAlpha = 1;
    }
  } else {
    for (const k of ['c', 'w', 'a', 'd']) { const [sx, sy] = SPOT[k]; rect(HERO_C[0] + sx - 16, HERO_C[1] + sy - 2, 32, 4, 'rgba(160,120,230,.25)'); }
    for (const b of B.booms) { b.t += dt; const [sx, sy] = SPOT[b.p]; const r = 10 + b.t * 70; rect(HERO_C[0] + sx - r / 2, HERO_C[1] + sy - 28 - r / 2, r, r, `rgba(255,61,154,${Math.max(0, 0.8 - b.t * 2)})`); }
    const [hx, hy] = SPOT[B.hero.pos];
    if (B.hero.flash > 0) B.hero.flash -= dt;
    if (!(B.hero.flash > 0 && Math.floor(B.hero.flash * 20) % 2)) sprFeet('chars/unk_down_0', HERO_C[0] + hx, HERO_C[1] + hy, 2);
    if (B.aims) for (const p of B.aims) { const [sx, sy] = SPOT[p]; drawFrame('ui2/aim', Math.floor(T * 10) % 2, 18, HERO_C[0] + sx - 18, HERO_C[1] + sy - 46, 2); }
  }
  // enemy + afterimages
  if (B.enemyAlpha > 0) {
    for (const gh of B.ghosts) { ctx.globalAlpha = gh.a; const [dx, dy] = DODGE[gh.d]; sprFeet('battle/enemy_1', 252 + dx, 126 + dy, 2); }
    ctx.globalAlpha = B.enemyAlpha * (enemyTurn ? 0.35 : 1);
    sprFeet('battle/enemy_' + (Math.floor(T * 3) % 2), 252 + B.enemyOff[0], 126 + B.enemyOff[1], 2);
    if (B.enemyFlash && Math.floor(T * 30) % 2) rect(232 + B.enemyOff[0], 70 + B.enemyOff[1], 40, 56, 'rgba(255,90,150,.3)');
    ctx.globalAlpha = 1;
  }
  drawEnemySay();
  // exit door, top right
  const doorSel = B.buttons && B.buttons.sel === 3;
  drawC(doorSel ? icon('doorO', '#ffffff') : icon('doorC', '#ff2a1a'), 298, 6);
  // keystroke UI (attack: middle of the screen)
  if (B.keyUI && !B.keyUI.hero) {
    const k = B.keyUI;
    drawCMid(keys(k.k, k.col), k.x, k.y);
    if (k.bang) drawC(icon('bang', '#ff2a2a'), k.x + 30, k.y - 10, 2);
  }
  // dodge bar: right under the hero, short and fast, one per attack
  if (B.bar && B.hero) {
    const R = B.bar, [hx, hy] = SPOT[B.hero.pos], cx = HERO_C[0] + hx, y = HERO_C[1] + hy + 12, w = 76, x0 = cx - w / 2;
    // user's bar art; the selectable range is its |-| bracket, stretched to the zone
    slice9(IMG['ui2/dodgebar'], x0, y - 1, w, 9, 1, 1, 1, 1);
    const a = Math.round(x0 + R.z0 * w), b = Math.round(x0 + R.z1 * w) - 1, zc = R.res === 'ok' ? '#d9b8ff' : '#7a3cc8';
    rect(a, y + 1, 1, 5, zc); rect(b, y + 1, 1, 5, zc); rect(a, y + 3, b - a + 1, 1, zc);
    const mx = x0 + Math.min(1, R.p) * w;
    rect(mx - 1, y - 3, 2, 13, R.res === 'miss' ? '#ff5a78' : '#fff');
    text(R.label || `${R.i + 1}/${R.n}`, x0 - 6, y - 3, '#b88cff', 'right');
  }
  // recorded dodge inputs, one slot per attack (· = stay)
  if (B.inputs && B.hero) {
    const n = B.inputsN || B.inputs.length, gap = 14, x0 = HERO_C[0] - (n - 1) * gap / 2, y = HERO_C[1] - 78;
    for (let i = 0; i < n; i++) {
      const v = B.inputs[i], cur = B.inputCur === i;
      const col = i >= B.inputs.length ? '#3a2a55' : cur ? '#ffffff' : v ? '#d9b8ff' : '#7a6a99';
      text(i >= B.inputs.length ? '_' : v ? v.toUpperCase() : '·', x0 + i * gap, y, col, 'center');
    }
  }
  // purple keystroke + spacebar: stay on screen for the whole dodge phase, react to keys live
  if (B.dodgeUI && B.hero) {
    const cx = HERO_C[0], y = HERO_C[1] + 12;
    // keystroke on top, spacebar right underneath it
    if (!B.spaceOnly) drawCMid(keys(wasdKey(), '#8a4dff'), cx, y + 23);
    drawCMid(IMG[spaceSprite(performance.now(), Hd('space') || spaceAnim > 0)], cx, y + 23 + 17);   // top edge meets the ASD row
  }
  // bottom panel (user's art: black with a purple top line); party name boxes sit on that line
  ctx.drawImage(IMG['ui2/sel_panel'], 0, PANEL_Y, W, 73);
  if (B.phase === 'menu') {
    B.party.forEach((m, i) => {
      const bx = i === 0 ? 24 : 168, by = PANEL_Y + 2 - 34;
      drawC(IMG['ui2/party_box'], bx, by, 2);
      text(m.name, bx + 7, by + 6, m.hp <= 0 ? '#777' : m.col);
      // slanted HP bar (purple = HP left, dark red = lost), drawn live in the art's place
      const k = Math.max(0, m.hp) / m.max;
      for (let r = 0; r < 3; r++) {
        const x0 = bx + (29 + r) * 2, len = 58, cut = Math.round(len * k);
        rect(x0, by + (4 + r) * 2, cut, 2, m.bar || '#662d99'); rect(x0 + cut, by + (4 + r) * 2, len - cut, 2, m.barLost || '#781212');
      }
      text(`${Math.max(0, m.hp)}/${m.max}`, bx + 120, by + 18, m.hp <= 0 ? '#777' : '#fff', 'right');   // where the art's HP letters were
    });
  }
  if (B.buttons && B.phase === 'menu') {
    const bt = B.buttons; bt.t += dt;
    const x0 = (bt.mi === 0 ? 24 : 168) + 22;   // command icons inside the box, under the name
    for (let b = 0; b < 3; b++) {
      const on = b === bt.sel, x = x0 + b * 18, y = PANEL_Y + 2 - 34 + 17;
      const col = on ? (bt.chosen ? '#ffffff' : AXE_PULSE[Math.floor(bt.t / 0.1) % 14]) : '#1c5c63';
      drawC(icon(BTN[b], col), x, y);
      if (on) drawC(icon('brk', '#1c5c63'), x, y);
    }
  }
  // battle text sits in the black panel, in white
  if (B.text) { drawC(icon('arrow', '#fff'), 16, PANEL_Y + 12); text(fitText(B.text), 26, PANEL_Y + 8, '#fff'); }
  if (B.list) {
    B.list.opts.forEach((o, k) => text(o, 32 + (k % 2) * 140, PANEL_Y + 12 + Math.floor(k / 2) * 14, k === B.list.sel ? C.name2 : '#fff'));
    spr('ui/ui_cursor', 20 + (B.list.sel % 2) * 140, PANEL_Y + 12 + Math.floor(B.list.sel / 2) * 14);
  }
  for (const p of B.pops) { p.t += dt; text(p.s, p.x, p.y - p.t * 20, p.col, 'center'); }
  B.pops = B.pops.filter(p => p.t < 0.8);
  ctx.restore();
}

// ============================================================ story
const TITLE = 'ILLUSION', SUB = '파트 0 · 폐허';
async function fadeTo(to, time) { const from = fade; for (let t = 0; t < time; t += dt) { fade = from + (to - from) * t / time; await frame(); } fade = to; }
// ---------------- screen effects: eyelids, red vignette, static, CRT switch-off
let lids = 0, skipIntro = false, lidSkip = false, lidSkipOn = false;   // P skips the eye-opening (no on-screen hint)
addEventListener('keydown', e => { if (lidSkipOn && e.code === 'KeyP') lidSkip = true; }, true);
const fx = { vig: 0, glitch: 0, off: 0 };
async function lidTo(v, time) {
  const from = lids;
  for (let t = 0; t < time && !lidSkip; t += dt) { const k = t / time, e = k * k * (3 - 2 * k); lids = from + (v - from) * e; await frame(); }
  lids = v;
}
// eyelids are a smooth overlay above the pixel canvas (soft lid edge + blur), so opening the eyes feels real
const lidEl = document.getElementById('lids');
let lidShown = -1;
function drawLids() {
  const v = Math.round(lids * 200) / 200;
  if (v === lidShown) return; lidShown = v;
  if (v <= 0) { lidEl.style.background = 'none'; lidEl.style.backdropFilter = lidEl.style.webkitBackdropFilter = 'none'; return; }
  const open = 1 - v;                                   // 0 closed .. 1 open
  const ry = Math.max(0.5, open * 95), rx = 60 + open * 60;
  lidEl.style.background = v >= 0.995 ? '#000'
    : `radial-gradient(ellipse ${rx}% ${ry}% at 50% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,${0.15 * v}) 55%, rgba(0,0,0,.85) 82%, #000 100%)`;
  const blur = `blur(${(v * 7).toFixed(1)}px)`;
  lidEl.style.backdropFilter = lidEl.style.webkitBackdropFilter = blur;
}
function drawFx() {
  drawLids();
  if (fx.vig > 0) {
    ctx.fillStyle = `rgba(110,0,24,${0.18 * fx.vig})`; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(160, 120, 30, 160, 120, 210);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.96 * fx.vig})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (fx.glitch > 0) {
    const k = fx.glitch, n = Math.floor(2 + k * 16);
    for (let i = 0; i < n; i++) {
      const y = Math.floor(Math.random() * H), h = 1 + Math.floor(Math.random() * (3 + k * 22)), dx = Math.round((Math.random() * 2 - 1) * k * 48);
      ctx.drawImage(cv, 0, y, W, h, dx, y, W, h);
    }
    for (let i = 0; i < k * 500; i++) { ctx.fillStyle = ['#fff', '#ff3d9a', '#50e6ff', '#000'][i & 3]; ctx.fillRect(Math.random() * W | 0, Math.random() * H | 0, 1 + (Math.random() * 3 | 0), 1); }
    if (Math.random() < k * 0.3) { ctx.fillStyle = `rgba(255,255,255,${0.1 + k * 0.25})`; ctx.fillRect(0, Math.random() * H | 0, W, 2 + Math.random() * 10 | 0); }
  }
  if (fx.off > 0) {
    const keep = Math.max(0, H * (1 - fx.off * 1.15)), top = (H - keep) / 2;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, Math.ceil(top)); ctx.fillRect(0, Math.floor(top + keep), W, H);
    if (fx.off > 0.8 && fx.off < 1) { const w = W * (1 - (fx.off - 0.8) * 5); ctx.fillStyle = '#fff'; ctx.fillRect((W - w) / 2, H / 2 - 1, w, 2); }
  }
}
let titleMenu = null;
async function title() {
  // design 5 (user): three save slots in the middle, bottom bar = part < n > on the left, gear bottom-right. No logo.
  titleMenu = { sel: 0, part: 0, mode: 'idle', f: 0, msg: '', msgT: 0 }; document.body.classList.add('title');
  await frame();
  while (true) {
    const m = titleMenu;
    if (m.msgT > 0) m.msgT -= dt;
    if (P('up')) { m.sel = m.sel >= 3 ? 2 : m.sel === 0 ? 3 : m.sel - 1; sfx('move'); }
    else if (P('down')) { m.sel = m.sel === 2 ? 3 : m.sel >= 3 ? 0 : m.sel + 1; sfx('move'); }
    else if (m.sel === 3 && P('right')) { m.sel = 4; sfx('move'); }
    else if (m.sel === 4 && (P('left') || P('right'))) {   // part: < > flips parts; left past part 0 goes back to the gear
      const d = P('right') ? 1 : -1, np = m.part + d;
      if (np < 0) { m.sel = 3; sfx('move'); }
      else if (np < PARTS.length) { m.part = np; m.arrow = d; m.arrowT = 0.15; sfx('move'); } else sfx('cancel');
    }
    if (m.arrowT > 0) m.arrowT -= dt;
    if (P('ok')) {
      if (m.sel === 3) {   // settings gear: glow, then open the window
        sfx('select'); m.mode = 'gear'; for (let k = 0; k < 6; k++) { m.f = k; await wait(0.08); }
        await wait(0.12); m.mode = 'idle'; m.f = 0;
        await optionsMenu();
        await frame(); continue;
      }
      if (m.sel === 4) { m.sel = 0; sfx('move'); await frame(); continue; }
      if (PARTS[m.part].locked) { sfx('cancel'); m.msg = '아직 열리지 않은 파트입니다.'; m.msgT = 1.5; await frame(); continue; }
      sfx('select'); m.mode = 'click';
      for (let k = 0; k < 6; k++) { m.f = k; await wait(0.08); }
      break;
    }
    await frame();
  }
  titleMenu = null; document.body.classList.remove('title'); overlays.length = 0; await wait(0.2);
}
const PARTS = [{ n: '0', name: '폐허' }, { n: '1', locked: true }, { n: '2', locked: true }, { n: '3', locked: true }, { n: '4', locked: true }];
function lineBox(x, y, w, h, c) { rect(x, y, w, 1, c); rect(x, y + h - 1, w, 1, c); rect(x, y, 1, h, c); rect(x + w - 1, y, 1, h, c); }
function drawTitleMenu() {
  const m = titleMenu; if (!m) return;
  for (let i = 0; i < 3; i++) {   // save slots
    const x = 50, y = 38 + i * 40, on = i === m.sel;
    if (on && m.mode === 'click') drawFrame('ui2/file_click', m.f, 25, x, y - 1);
    else if (on) drawFrame('ui2/file_click', 0, 25, x, y - 1);
    else spr('ui2/menu_file', x, y - 1);
    lineBox(x + 28, y, 192, 32, on ? '#fff' : '#662d99');
    text('[EMPTY]', x + 34, y + 10, on ? '#fff' : '#3a2a55');
  }
  // bottom bar
  rect(0, 200, W, 1, '#3a2a55');
  const pOn = m.sel === 4, P0 = PARTS[m.part], X = 196;   // part selector bottom-right
  text('파트', X, 212, pOn ? '#fff' : C.soft);
  const ax = (d) => (m.arrowT > 0 && m.arrow === d ? d * 2 : 0);
  const canL = m.part > 0, canR = m.part < PARTS.length - 1;
  text('<', X + 32 + ax(-1), 212, pOn && canL ? '#fff' : '#3a2a55');
  text(P0.n, X + 46, 212, P0.locked ? '#3a2a55' : (pOn ? '#fff' : C.lilac), 'center');
  text('>', X + 56 + ax(1), 212, pOn && canR ? '#fff' : '#3a2a55');
  text(P0.locked ? '잠김' : P0.name, X + 72, 212, P0.locked ? '#3a2a55' : C.soft);
  const gOn = m.sel === 3;   // gear bottom-left
  if (gOn) drawFrame('ui2/gear_click', m.mode === 'gear' ? m.f : 0, 26, 10, 201); else spr('ui2/gear_idle', 10, 201);
  if (m.msgT > 0) text(m.msg, 160, 182, '#ff5a78', 'center');
}

// ---------------- title settings: sound volume
let optUI = null;
async function optionsMenu() {
  optUI = { sel: 0, y: H };
  await frame();
  while (true) {
    const o = optUI;
    o.y += (60 - o.y) * Math.min(1, dt * 14);
    if (P('up')) { o.sel = (o.sel + 3) % 4; sfx('move'); }
    if (P('down')) { o.sel = (o.sel + 1) % 4; sfx('move'); }
    if (o.sel === 2 && (P('left') || P('right'))) {   // language: slides left/right (only Korean text exists for now)
      const d = P('right') ? 1 : -1; LANG.i = (LANG.i + d + LANGS.length) % LANGS.length; LANG.slide = d; LANG.t = 0; saveLang(); sfx('blip');
    }
    if (LANG.t < 1) LANG.t = Math.min(1, LANG.t + dt * 6);
    if (o.sel < 2 && (P('left') || P('right'))) {
      const k = o.sel === 0 ? 'bgm' : 'sfx';
      VOL[k] = Math.max(0, Math.min(10, VOL[k] + (P('right') ? 1 : -1)));
      saveVol(); sfx(k === 'sfx' ? 'test' : 'blip');
      if (k === 'bgm') { BGM.currentTime = 0; applyBgmVol(); BGM.play().catch(() => {}); o.preview = 1.2; }
    }
    if (o.preview > 0) { o.preview -= dt; if (o.preview <= 0) BGM.pause(); }
    if ((P('ok') && o.sel === 3) || P('no') || P('menu')) { sfx('cancel'); break; }
    await frame();
  }
  BGM.pause(); optUI = null;
}
function drawOptions() {
  const o = optUI; if (!o) return;
  const x = 60, y = Math.round(o.y), w = 200, h = 136;
  rect(0, 0, W, H, 'rgba(0,0,0,.55)');
  rect(x - 2, y - 2, w + 4, h + 4, '#662d99'); rect(x, y, w, h, '#000');
  text('설정', x + w / 2, y + 8, '#fff', 'center');
  [['배경음악', 'bgm'], ['효과음', 'sfx']].forEach(([label, k], i) => {
    const ry = y + 34 + i * 24, on = o.sel === i;
    text(label, x + 16, ry, on ? '#fff' : C.soft);
    for (let b = 0; b < 10; b++) rect(x + 80 + b * 9, ry + 2, 7, 9, b < VOL[k] ? (on ? '#d9b8ff' : '#7a5aa8') : '#2a1e3d');
    text(String(VOL[k]), x + w - 12, ry, on ? '#fff' : C.soft, 'right');
  });
  { // language row
    const ry = y + 82, lOn = o.sel === 2, cx = x + 125, e = 1 - (1 - LANG.t) * (1 - LANG.t);
    text('언어', x + 16, ry, lOn ? '#fff' : C.soft);
    text('<', x + 82, ry, lOn ? '#fff' : '#3a2a55'); text('>', x + 162, ry, lOn ? '#fff' : '#3a2a55');
    ctx.save(); ctx.beginPath(); ctx.rect(x + 92, ry - 2, 66, 16); ctx.clip();
    if (LANG.t < 1) { const prev = LANGS[(LANG.i - LANG.slide + LANGS.length) % LANGS.length]; text(prev, cx - LANG.slide * 60 * e, ry, C.soft, 'center'); }
    text(LANGS[LANG.i], cx + LANG.slide * 60 * (1 - e), ry, lOn ? '#fff' : C.soft, 'center');
    ctx.restore();
  }
  const on = o.sel === 3;
  text('닫기', x + w / 2, y + 112, on ? '#fff' : C.soft, 'center');
  if (on) spr('ui/ui_cursor', x + w / 2 - 26, y + 113);
  else spr('ui/ui_cursor', x + 4, y + 35 + o.sel * 24);
}

// ---------------- ESC settings window: portraits pinned, bag, trash can
let menuUI = null;
const MENU_TOP = 104;   // the status window slides up from the bottom to about mid-screen
async function settingsMenu() {
  menuUI = { sel: 0, held: null, msg: '', y: H };
  sfx('select');
  let out = null;
  await frame();
  while (true) {
    const m = menuUI, list = menuEntries();
    m.y += (MENU_TOP - m.y) * Math.min(1, dt * 14);
    if (m.held === null) {
      if (P('up')) { m.sel = Math.max(0, m.sel - 1); sfx('move'); }
      if (P('down')) { m.sel = Math.min(Math.max(0, list.length - 1), m.sel + 1); sfx('move'); }
      if (P('ok') && list[m.sel]) {
        m.held = m.sel; sfx('select'); m.act = null; m.tgt = null;
        if (list[m.sel].kind === 'item' && flags.battleDone) m.act = 0;   // after the first battle items can be used
        m.msg = list[m.sel].kind === 'hero' ? '…정말 넣을까? (Z: 넣는다 / X: 그만둔다)' : m.act !== null ? '' : '휴지통에 버릴까? (Z: 버리기 / X: 취소)';
      }
      else if (P('menu') || P('no')) break;
    } else {
      const pty = statusParty();
      if (P('no') || P('menu')) { if (m.tgt !== null) { m.tgt = null; sfx('cancel'); } else { m.held = null; m.act = null; m.msg = ''; sfx('cancel'); } }
      else if (m.act !== null && m.tgt === null && (P('left') || P('right'))) { m.act = 1 - m.act; sfx('move'); }
      else if (m.tgt !== null && (P('left') || P('right'))) { m.tgt = (m.tgt + (P('right') ? 1 : pty.length - 1)) % pty.length; sfx('move'); }
      else if (P('ok') && m.act === 0) {   // use the item
        if (pty.length > 1 && m.tgt === null) { m.tgt = 0; sfx('select'); }
        else {
          const id = pty[m.tgt || 0][0], h = HPS[id], heal = Math.min(15, h.max - h.hp);
          if (heal <= 0) { m.msg = 'HP가 이미 가득하다.'; sfx('cancel'); }
          else { flags.coffee--; h.hp += heal; sfx('heal'); m.msg = `캔커피를 마셨다. ${pty[m.tgt || 0][1]}의 HP가 ${heal} 회복됐다.`; }
          m.held = null; m.act = null; m.tgt = null; m.sel = Math.min(m.sel, Math.max(0, menuEntries().length - 1));
        }
      }
      else if (P('ok')) {
        const e = list[m.held];
        if (e.kind === 'item') { flags.coffee--; m.msg = '캔커피를 버렸다.'; sfx('hit'); m.act = null; }
        else { out = 'enter'; sfx('glitch'); m.glow = 0; while (m.glow < 1.2) { m.glow += dt; await frame(); } break; }
        m.held = null; m.sel = Math.min(m.sel, Math.max(0, menuEntries().length - 1));
      }
    }
    await frame();
  }
  if (out !== 'enter') sfx('cancel');
  // slide back down
  for (let t = 0; t < 0.18; t += dt) { menuUI.y += (H + 4 - menuUI.y) * Math.min(1, dt * 16); await frame(); }
  menuUI = null; await frame();
  return out;
}
function statusParty() { const p = [['unk', '???', '#7d93cc']]; if (flags.rio) p.push(['rio', '리오', '#c9a640']); return p; }
function menuEntries() {
  const l = [];
  if (flags.coffee > 0) l.push({ kind: 'item', name: `캔커피 x${flags.coffee}` });
  if (flags.heroDiscard) l.push({ kind: 'hero', name: '???' });
  return l;
}
function drawSettings() {
  const m = menuUI; if (!m) return;
  const y0 = Math.round(m.y), k0 = (H - m.y) / (H - MENU_TOP);
  rect(0, 0, W, H, `rgba(8,4,14,${0.5 * Math.max(0, Math.min(1, k0))})`);
  slice9(IMG['ui/ui_box'], 12, y0, 296, H - MENU_TOP + 8, 2, 9, 10, 2);   // folded corner (9x10) is never stretched
  text('상태', 24, y0 + 7, C.name2);
  // pinned portraits
  const party = statusParty();
  party.forEach(([id, name, col], i) => {
    const x = 24 + i * 52, y = y0 + 26, h = HPS[id];
    rect(x, y, 46, 58, '#1d1428'); rect(x, y, 46, 2, col);
    if (m.tgt === i) lineBox(x - 1, y - 1, 48, 60, '#fff');
    text(`HP ${h.hp}/${h.max}`, x + 23, y + 71, h.hp <= h.max * 0.3 ? '#e0202a' : C.dark, 'center');
    sprFeet(`chars/${id}_down_0`, x + 23, y + 57, 2);
    drawCMid(icon('pin', '#fff'), x + 23, y + 1, 2);
    text(name, x + 23, y + 59, C.dark, 'center');
  });
  // bag
  text('가방', 140, y0 + 24, C.name2);
  const list = menuEntries();
  if (!list.length) text('(비어 있음)', 148, y0 + 40, '#9a8cb0');
  list.forEach((e, k) => {
    const y = y0 + 40 + k * 15, held = m.held === k;
    text(e.name, 152, y, e.kind === 'hero' ? '#e0202a' : held ? '#aaa' : k === m.sel ? C.name2 : C.dark);
    if (k === m.sel && m.held === null) spr('ui/ui_cursor', 140, y);
  });
  // trash: closed normally, open (white) when something is held over it; red for the hero
  const e = m.held !== null && m.act !== 0 ? list[m.held] : null;
  const tx = 252, ty = y0 + 22;
  if (!e) spr('obj/trash', tx, ty);
  else {
    // open trash: the white sprite drawn in black (red for the hero)
    drawC(recolor('obj/trash_open', [255, 255, 255], e.kind === 'hero' ? '#ff2a2a' : '#111111'), tx, ty);
  }
  if (m.glow !== undefined) { const a = 0.35 + 0.35 * Math.sin(m.glow * 18); ctx.fillStyle = `rgba(255,30,40,${a})`; ctx.fillRect(tx - 10, ty - 8, 54, 72); drawC(recolor('obj/trash_open', [255, 255, 255], '#ff2a2a'), tx, ty); }
  text('휴지통', tx + 17, ty + 52, e && e.kind === 'hero' ? '#ff5a5a' : e ? '#fff' : '#9a8cb0', 'center');
  if (m.held !== null && m.act !== null) {
    if (m.tgt !== null) text('누구에게? (←→ 선택, Z 결정)', 24, y0 + 110, C.dark);
    else { const cy = y0 + 44 + list.length * 15; text('사용', 162, cy, m.act === 0 ? C.name2 : '#9a8cb0'); text('버리기', 204, cy, m.act === 1 ? C.name2 : '#9a8cb0'); spr('ui/ui_cursor', m.act === 0 ? 152 : 194, cy); }
  } else if (m.msg) text(wrap(m.msg, 272), 24, y0 + 110, C.dark);
  text('Z 선택  C/X 닫기', 24, y0 + 124, '#9a8cb0');
}

async function ruins() {
  flags.rio = false; flags.battleDone = false; flags.coffee = 2; flags.heroDiscard = false; skipIntro = false; resetHP();
  buildWorld(false); scene = 'world';
  world.player.dir = 'down'; audioInit(); ambStart();
  const civ = world.npcs.civ;
  world.triggers.push({ x0: civ.x - 7 * 16, x1: civ.x + 16 * 16, fn: civEvent });   // fires within 7 tiles of the stranger
  world.triggers.push({ x0: 43 * 16, x1: 46 * 16, fn: blockedEvent });
  updateWorld();
  // ??? opens their eyes
  lids = 1; fade = 0; lidSkip = false; lidSkipOn = true;
  const lw = async s => { for (let t = 0; t < s && !lidSkip; t += dt) await frame(); };
  await lw(0.9);
  await lidTo(0.82, 0.9); await lidTo(1, 0.22); await lw(0.5);
  await lidTo(0.55, 1.0); await lidTo(1, 0.16); await lw(0.3);
  await lidTo(0, 1.8);
  lids = 0; lidSkipOn = false; lidSkip = false;
  overlays.length = 0;
  await say(null, '……');
  await say('???', '…여긴, 어디지.');
  await say(null, '어딘가로 가야 한다는 느낌만이 남아 있다.');
  closeDlg();
  world.canMove = true;
  hint = { sx: world.player.x };
}
async function civEvent() {
  world.canMove = false;
  const p = world.player, civ = world.npcs.civ;
  face(p, civ.x - p.x, 0); civ.dir = 'left';
  await say('낯선 사람', '…거기, 누구 있어?');
  await say('낯선 사람', '여기 있으면 위험해. 요즘 이상한 일이 자꾸… 머리가… 이상해…');
  await say('낯선 사람', '집에… 집에 가야 하는데…   집이… 어디였더라…');
  closeDlg(); ambStop(0.8);
  const bx = civ.x;
  for (let st = 1; st <= 3; st++) { civ.over = 'civ_glitch_' + st; sfx('glitch'); for (let t = 0; t < 0.6; t += dt) { civ.x = bx + (Math.floor(Math.random() * 3) - 1); await frame(); } }
  civ.x = bx;
  for (let i = 0; i < 6; i++) { civ.over = 'anomaly_' + (i % 2); await wait(0.12); }
  await say(null, "눈앞에서, 사람이 '무언가'로 변해 간다.");
  closeDlg();
  sfx('encounter');
  civ.over = 'anomaly_0';   // the anomaly stays where it is
  const rio = actor('ext', world.cam[0] - 24, 4 * 16 + 18); world.extra = [rio];   // a passerby (extra), always coming in along the middle of the road
  await say('낯선 목소리', '야, 뒤로 빠져!');
  closeDlg();
  // the anomaly lunges like a jump; ??? dodges it, backing away (still facing it)
  await wait(0.25);
  { const sx = civ.x, sy = civ.y, tx = p.x + 6, T = 0.5; let dodged = false; sfx('encounter');
    for (let t = 0; t < T; t += dt) {
      const k = t / T; civ.x = sx + (tx - sx) * k; civ.y = sy + (p.y - sy) * k - Math.sin(Math.PI * k) * 22;
      civ.over = 'anomaly_' + (Math.floor(t * 12) % 2);
      if (k > 0.35) { dodged = true; p.x -= 150 * dt; p.dir = 'right'; p.walking = true; p.t += dt * 12; }
      await frame();
    }
    civ.x = tx; civ.y = p.y; civ.over = 'anomaly_0'; sfx('hit');
    if (!dodged) p.x -= 20;
    const bx = p.x - 14; while (p.x - bx > 0.5) { p.x -= Math.min(p.x - bx, 50 * dt); p.walking = true; p.t += dt * 8; p.dir = 'right'; await frame(); }
    p.walking = false; }
  // the passerby runs in
  await walk(rio, p.x + 2, p.y + (p.y < 4 * 16 + 18 ? 14 : -14), 144);
  rio.dir = 'right'; p.dir = 'left';
  await say('행인', '…너, 괜찮아? 멍하니 서 있으면 어떡해.');
  p.dir = 'right';
  await say('행인', "저건 '이상체'야. 사람이 '잠식'당하면… 저렇게 돼.");
  await say('행인', '싸우는 법은 하면서 알려 줄게. 일단 저걸 멈추자!');
  closeDlg();
  for (let i = 0; i < 3; i++) { fade = 0.7; await wait(0.05); fade = 0; await wait(0.05); }
  await battle({ name: '이상체', hp: 60, atk: 6, tutorial: true,
    flavor: ['이상체가 앞을 가로막았다!', '이상체의 몸에서 치지직거리는 잡음이 새어 나온다.', '이상체가 어딘가를 멍하니 바라보고 있다.', '이상체가 무언가를 중얼거린다.'],
    lines: ['집으로…'] });
  flags.battleDone = true;
  civ.over = 'civ_lying'; civ.y += 2;
  rio.dir = 'right';
  await fadeTo(0, 0.5);
  await say('행인', '…멈췄다.');
  await say('행인', '죽은 건 아니야. 이상체로서 움직이지 않게 된 것뿐이지.');
  face(rio, p.x - rio.x, p.y - rio.y); face(p, rio.x - p.x, rio.y - p.y);
  await say('행인', '난 다른 쪽을 살펴봐야 해. 넌… 여기서 오래 있지 마.');
  await say('행인', '아, 그리고 저 앞은 막혀 있을 거야. 조심해.');
  closeDlg();
  await walk(rio, p.x - 200, rio.y, 110);
  world.extra = []; world.canMove = true;
}
async function blockedEvent() {
  const t = world.triggers[1];
  if (!flags.battleDone) { t.fired = false; return; }
  world.canMove = false;
  await say(null, '무너진 잔해가 길을 완전히 막고 있다.');
  await say(null, '…더는 갈 수 없다.');
  closeDlg();
  sfx('glitch');
  for (let i = 0; i < 4; i++) { fade = i % 2 === 0 ? 0.5 : 0; await wait(0.06); } fade = 0;
  await say(null, '…가방 속에서, 무언가가 꿈틀거리는 느낌이 든다.');
  flags.heroDiscard = true;
  await say(null, '(C: 상태창)');
  closeDlg(); world.canMove = true;
}
let rioTalk = 0, rubbleTalk = 0, demoOver = false;
async function onInteract(id) {
  const rio = flags.rio;
  if (id === 'monitor') {
    const mon = world.things.find(t => t.id === 'monitor'), pre = world.inv ? 'obj_inv/' : 'obj/';
    await say(null, '깨진 모니터다. 화면 너머로 무언가가 깜빡인다.'); closeDlg();
    for (let i = 0; i < 6; i++) { mon.img = pre + (i % 2 === 0 ? 'monitor_1' : 'monitor'); sfx('glitch'); await wait(0.08); }
    await say(null, '…기분 탓이겠지.');
    if (rio) await say('리오', '이런 화면, 옛날엔 거리마다 있었다던데. …어디서 들었더라.');
  } else if (id === 'sign') {
    await say(null, '표지판이다. 글씨가 대부분 지워져 있다.'); await say(null, '「…  으로 가는 길  →」');
    if (rio) await say('리오', '앞 글자가 지워졌네. …왠지, 아는 지명이었을 것 같은데.');
  } else if (id === 'rubble') {
    await say(null, rubbleTalk++ % 2 === 0 ? '무너진 잔해다.' : '콘크리트 조각 사이로 끊어진 전선이 삐져나와 있다.');
  } else if (id === 'blockade') {
    await say(null, '무너진 잔해가 길을 완전히 막고 있다. 지나갈 틈이 없다.');
  } else if (id === 'bigrubble') {
    if (!rio) await say(null, '커다란 잔해 더미다. 혼자서는 꿈쩍도 하지 않는다.');
    else {
      await say('리오', '이거 치우면 지나가기 편하겠다. 내가 밀어 볼게.'); closeDlg(); await wait(0.6);
      await say('리오', '…어라. 이상하네. 손에 하나도 힘이 안 들어가는 것 같아.');
      await say('리오', '아니, 그냥 내가 약해서 그런가. 하하… 원래 이런 건 잘 못하거든.');
    }
  } else if (id === 'civ') {
    if (flags.battleDone) { await say(null, '쓰러진 사람이다. 숨은 쉬고 있지만… 아무런 반응이 없다.'); if (rio) await say('리오', '…가자. 여기 있어 봤자 우리가 해 줄 수 있는 건 없어.'); }
  } else if (id === 'party_rio') {
    const L = ['어디로 가는지 모른다고 했지? …그래도 가는 거잖아. 그럼 따라갈게.', '나? 별로 도움은 안 될 거야. 기대는 하지 마. …그래도 싸울 땐 열심히 할게.', '…이상하다. 왠지 너랑은 처음 만난 것 같지가 않아.'];
    await say('리오', L[rioTalk++ % L.length]);
  }
  closeDlg();
}
async function enterTrash() {
  world.canMove = false;
  // the room darkens at the edges, a heartbeat
  for (let i = 0; i < 4; i++) { sfx('heart'); for (let t = 0; t < 0.8; t += dt) { fx.vig = Math.min(1, (i * 0.8 + t) / 2.4); await frame(); } }
  sfx('glitch');
  for (let i = 0; i < 6; i++) { fade = i % 2 ? 0 : 0.85; await wait(0.05); } fade = 0;
  const { x, y, dir } = world.player;
  buildWorld(true); flags.heroDiscard = false;
  Object.assign(world.player, { x, y, dir }); world.npcs = {};
  updateWorld();
  sfx('heart'); await wait(0.8); sfx('heart');
  await say(null, '…같은 장소다. 그런데, 모든 것이 뒤집혀 있다.');
  closeDlg();
  sfx('heart'); await wait(0.7);
  await toProtagonist();
}
async function toProtagonist() {
  // static grows until the screen switches off; then the protagonist's story begins
  for (let t = 0; t < 2.6; t += dt) { fx.glitch = (t / 2.6) ** 1.5; if (Math.random() < dt * (3 + fx.glitch * 10)) sfx('glitch'); await frame(); }
  fx.glitch = 1;
  for (let t = 0; t < 0.55; t += dt) { fx.off = t / 0.55; await frame(); }
  fx.off = 1; sfx('cancel');
  await wait(0.8);
  // the screen comes back on: the protagonist, for the first time
  Object.assign(fx, { vig: 0, glitch: 0 }); lids = 0; overlays.length = 0;
  buildWorld(false); world.npcs = {}; world.extra = []; world.followers = []; world.triggers = [];
  world.player = actor('hero', 9 * 16 + 8, 5 * 16 + 10); world.player.dir = 'down'; world.canMove = false;
  scene = 'world'; fade = 0; updateWorld();
  await wait(0.4);
  for (let t = 0; t < 0.5; t += dt) { fx.off = 1 - t / 0.5; await frame(); }
  fx.off = 0;
  await wait(1.4);
  world.player.dir = 'left'; await wait(0.7);
  world.player.dir = 'right'; await wait(0.7);
  world.player.dir = 'down'; await wait(1.0);
  await fadeTo(1, 1.2);
  scene = 'none'; world.player = null;
  demoOver = true;
}
async function endCard() {
  await fadeTo(1, 1);
  overlays.push({ s: '파트 0 체험판은 여기까지입니다.', x: 160, y: 96, col: '#fff', align: 'center' }, { s: '플레이해 주셔서 감사합니다.', x: 160, y: 116, col: '#c8b4f0', align: 'center' }, { s: 'Z: 처음으로', x: 160, y: 152, col: '#8c78b4', align: 'center' });
  await wait(0.5); await waitOk(); overlays.length = 0; scene = 'none'; world.player = null;
}
async function main() {
  await document.fonts.load(FONT, '가나다');
  await load();
  if (location.hash === '#space') { scene = 'spacetest'; return; }
  if (location.hash === '#battle') {   // dev shortcut: jump straight into the tutorial battle
    buildWorld(false); flags.rio = true;
    while (true) await battle({ name: '이상체', hp: 90, atk: 6, tutorial: false, canExit: true, flavor: ['테스트 전투'], lines: ['집으로…'] });
  }
  if (location.hash === '#civ') {   // dev shortcut: the anomaly event
    flags.coffee = 2; buildWorld(false); scene = 'world'; fade = 0; updateWorld();
    world.player.x = world.npcs.civ.x - 70; world.player.y = world.npcs.civ.y + 16 * (location.search.includes('low') ? 2 : 0); updateWorld();
    world.busy = true; await civEvent(); world.busy = false;
    while (true) await frame();
  }
  if (location.hash === '#trash') {   // dev shortcut: after the battle, hero already in the trash list
    flags.coffee = 2; buildWorld(false); scene = 'world'; world.npcs = {}; flags.rio = false; flags.heroDiscard = true; flags.battleDone = true;
    world.player.x = 42 * 16; world.player.y = 5 * 16 + 10; world.triggers = []; updateWorld();
    fade = 0; world.canMove = true;
    while (!demoOver) await frame();
  }
  while (true) {
    demoOver = false; rioTalk = 0; rubbleTalk = 0; fade = 1;
    await title(); await ruins();
    while (!demoOver) await frame();
    await endCard();
  }
}

// ============================================================ loop
let lastT = performance.now();
function tick(now) {
  dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  pressed = queued; queued = new Set();
  if (held.has('space') || spaceAnim > 0) spaceHeld += dt; else spaceHeld = 0;
  if (spaceAnim > 0) spaceAnim -= dt;
  if (escT >= 0 && !quitDone) { escT += Math.min(dt, 0.1); if (escT >= 3) { escT = -1; quitGame(); } }
  const w = waiters; waiters = [];   // coroutines that start during this tick wait for the next one
  if (scene === 'world') updateWorld();
  render();
  w.forEach(r => r());
  requestAnimationFrame(tick);
}
function render() {
  ctx.fillStyle = scene === 'none' ? '#000' : C.bg; ctx.fillRect(0, 0, W, H);
  if (scene === 'world' && world.mapCv) drawWorld();
  if (scene === 'battle' && B.on) drawBattle();
  if (scene === 'world' && hint) {
    const p = world.player;
    if (!p || Math.abs(p.x - hint.sx) > 96 || flags.rio) hint = null;
    else { sprMid('ui/wasd_' + wasdKey(), 30, 26); text('이동\nZ 조사 · X 달리기', 60, 12, C.lilac); }
  }
  if (scene !== 'battle') drawDialogue();
  if (scene !== 'none') drawSettings();
  drawFx();
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H); }
  const T = performance.now() / 1000;
  for (const o of overlays) {
    if (o.blink && T % 1 > 0.7) continue;
    if (o.img) { sprMid('ui/wasd_' + wasdKey(), o.x, o.y); continue; }
    ctx.globalAlpha = o.a ?? 1; text(o.s, o.x, o.y, o.col, o.align, o.scale || 1); ctx.globalAlpha = 1;
  }
  drawTitleMenu();
  if (scene === 'none') drawSettings();
  drawOptions();
  if (scene === 'spacetest') {   // dev page (#space): the spacebar alone, big, with which image is showing
    const name = spaceSprite(performance.now(), Hd('space') || spaceAnim > 0);
    drawCMid(IMG[name], 160, 100, 4);
    text({ 'ui2/spacebar_1': '이미지 1', 'ui2/spacebar_2': '이미지 2', 'ui2/spacebar_3': '이미지 3 (누름)' }[name], 160, 140, '#fff', 'center');
    text('스페이스바를 눌러 보세요', 160, 170, C.lilac, 'center');
    text('마지막 키: ' + (lastKey || '아직 없음'), 160, 190, '#8c78b4', 'center');
  }
  if (escT > 0.2 && !quitDone) { ctx.fillStyle = '#000'; ctx.fillRect(2, 2, 96, 15); text(`게임 종료 중...(${Math.max(1, Math.ceil(3 - escT))})`, 6, 4, '#fff'); }
  if (quitDone) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); text('게임을 종료했습니다.', 160, 104, '#fff', 'center'); text('아무 키나 누르면 처음으로', 160, 124, '#8c78b4', 'center'); }
}
cv.addEventListener("pointerdown", () => { audioInit(); cv.focus(); });
drawLoading(0);
requestAnimationFrame(tick);
window.__dbg = () => ({ amb: !!AMB, ac: AC && AC.state, scene, title: !!titleMenu });   // headless test hook
main();
}
