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
const BUILD = '20261217b';
const list = [];
for (const c of charIds) for (const d of dirs) for (let f = 0; f < 3; f++) list.push(`chars/${c}_${d}_${f}`);
list.push('chars/civ_lying', 'chars/civ_glitch_1', 'chars/civ_glitch_2', 'chars/civ_glitch_3', 'chars/anomaly_0', 'chars/anomaly_1');
for (const p of ['tiles', 'tiles_inv']) for (const t of ['wall_top', 'wall_face_0', 'wall_face_1', 'void', 'rf_0', 'rf_1', 'rf_2', 'rf_3']) list.push(`${p}/${t}`);
for (const p of ['obj', 'obj_inv']) for (const t of ['monitor', 'monitor_1', 'sign', 'rubble', 'pebble', 'puddle', 'trash', 'trash_open', 'blockade']) list.push(`${p}/${t}`);
list.push('battle/enemy_0', 'battle/enemy_1', 'battle/bullet_block', 'battle/bullet_window', 'battle/bullet_dot', 'battle/bg_grid');
list.push('fx_slash', 'fx_burst', 'fx_punch', 'fx_bang', 'fx_guard', 'fx_backfire', 'fx_shatter', 'fx_muzzle', 'fx_gunhit');
for (const k of ['1518','1519','1521','1526','1528','1529','1530','1538','1539','1540','1541']) list.push('battle/an_' + k);   // user's anomaly frames
list.push('battle/boss1_0', 'battle/boss1_1', 'battle/boss1_g0', 'battle/boss1_g1', 'chars/boss1_0', 'battle/shard');   // boss draft 1 (Claude's art)   // user's attack effects (64x64 frames)
for (const t of ['textbox', 'menu_file', 'file_click', 'file_load', 'aim', 'lid', 'lid_anim', 'spacebar_1', 'spacebar_2', 'spacebar_3', 'sel_panel', 'party_box', 'gear_click', 'gear_idle', 'bubble', 'dodgebar', 'enemy_hp']) list.push('ui2/' + t);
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
  // mobile system buttons: space acts like the keyboard spacebar (also 'ok'), esc = hold 3 s to quit
  const on = e => {
    e.preventDefault(); audioInit(); b.classList.add('on');
    if (k === 'esc') { if (escT < 0) escT = 0; return; }
    if (k === 'test') { if (titleMenu && titleMenu.mode === 'idle' && !optUI) testReq = true; return; }
    if (k === 'space') { held.add('space'); held.add('ok'); queued.add('space'); queued.add('ok'); spaceAnim = 0.4; spaceHeld = 0; return; }
    queued.add(k); held.add(k); if (l) heldLetters.add(l);
  };
  const off = e => {
    e.preventDefault(); b.classList.remove('on');
    if (k === 'esc') { escT = -1; return; }
    if (k === 'space') { held.delete('space'); held.delete('ok'); return; }
    held.delete(k); if (l) heldLetters.delete(l);
  };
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
// heartbeat thump: low sine body + triangle overtone (so laptop/phone speakers can hear it) + muffled noise
function thump(k = 1) {
  if (!AC) return;
  const t = AC.currentTime, out = AC.createGain(); out.gain.value = 1; out.connect(SFXG || AC.destination);
  for (const [type, f0, f1, v, len] of [['sine', 95, 48, 0.55, 0.18], ['triangle', 190, 90, 0.28, 0.12]]) {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * k, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  const n = Math.floor(AC.sampleRate * 0.09), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0.5 * k; src.buffer = buf; src.connect(f); f.connect(g); g.connect(out); src.start(t);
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
  heart: (gap = 190) => { thump(1); setTimeout(() => thump(0.75), gap); },
  gunshot: () => { noise(0.35, 0.35); thump(1.2); tone(2400, 300, 0.12, 0.12, 'sawtooth'); },
  encounter: () => tone(200, 1400, 0.3), win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.09), i * 90)),
};
const sfx = (n, a) => SFX[n] && SFX[n](a);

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
// attack effects (user art): ??? = slash, 행인 = burst, 이상체 = punch. Frame times copied from the user's GIFs.
const FX = { slash: [80, 80, 80, 80, 80, 80, 80], burst: Array(16).fill(70), punch: [250, 20, 40, 30, 30, 30, 30, 90, 30, 20, 450],
  backfire: [250, 20, 40, 30, 30, 30, 30, 90, 30, 20, 450], guard: [80, 80, 80, 160, 80, 80],
  shatter: [60, 60, 70, 80, 90, 110], muzzle: [50, 60, 70, 90], gunhit: [50, 70, 80, 90, 100, 120] };
const FXW = { shatter: 48, muzzle: 24, gunhit: 48 }, FXS = { muzzle: 2, gunhit: 2 };   // frame width / draw scale (default 64 / 1)   // S guard: shield on 가드, yellow punch on 역효과
const fxLen = n => FX[n].reduce((a, b) => a + b, 0) / 1000;
function fxFrame(n, t) { let ms = t * 1000; for (let i = 0; i < FX[n].length; i++) { ms -= FX[n][i]; if (ms < 0) return i; } return -1; }
function playFx(n, x, y) { B.fx.push({ n, x, y, t: 0 }); return wait(fxLen(n)); }   // resolves when the effect has fully played
function drawFxList() {
  if (!B.fx) return;
  for (const f of B.fx) { f.t += dt; const i = fxFrame(f.n, f.t), fw = FXW[f.n] || 64, sc = FXS[f.n] || 1; if (i >= 0) drawFrame('fx_' + f.n, i, fw, f.x - fw * sc / 2, f.y - fw * sc / 2, sc); }
  B.fx = B.fx.filter(f => fxFrame(f.n, f.t) >= 0);
}
// hi-res overlay (4x the game canvas): lets 64px art be shown smaller than 64 game pixels without breaking pixels.
// 48 game px = 192 overlay px = 64 art px x 3, so every art pixel stays square and even.
const hiCv = document.getElementById('hi'), hctx = hiCv && hiCv.getContext('2d');
let hiBang = false, hiWas = false;
function drawHi() {
  if (!hctx) return;
  if (!hiBang && !hiWas) return;
  hctx.clearRect(0, 0, hiCv.width, hiCv.height); hiWas = hiBang;
  if (hiBang) { const im = IMG['fx_bang']; if (im && im.width) { hctx.imageSmoothingEnabled = false; const f = Math.floor(performance.now() / 90) % 2; hctx.drawImage(im, f * 64, 0, 64, 64, (160 - 24) * 4, 4 * 4, 192, 192); } }
  hiBang = false;
}
function drawFrame(n, i, fw, x, y, s = 1) { const f = frameOf(n, i, fw); ctx.drawImage(f.im, f.sx, 0, f.w, f.h, Math.round(x), Math.round(y), f.w * s, f.h * s); }

// ============================================================ state
let fade = 1;
const overlays = [];       // texts drawn above the fade: {s,x,y,col,a,scale,align}
let hint = null;           // move hint
let scene = 'none';        // 'world' | 'battle' | 'none'
const flags = { rio: false, battleDone: false, coffee: 2, heroDiscard: false };
const HPS = { unk: { hp: 40, max: 40 }, hero: { hp: 40, max: 40 }, rio: { hp: 44, max: 44 } };   // HP outside battle (status window)
const resetHP = () => { for (const h of Object.values(HPS)) h.hp = h.max; };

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
const RUIN_MAP = [
  '########################################################',
  '#WWWWWWWWWWW##WWWWWWWWWWWWWW##WWWWWWWWWWWWWW##WWWWWWWWW#',
  '............WW.......s......WW..........r...WWBBB......#',
  '............................................r.BBB......#',
  '...S.....p.........r.......................XX.BBB..T...#',
  '....................................N.........BBB......#',
  '......r..........p..........r..........r....X.BBB......#',
  '..............................................BBB......#',
  '########################################################',
];
// test room (title: P): small closed room, a dummy to talk to (D) and an anomaly to fight (A)
// test room (title: P): small closed room, a dummy to talk to (D) and an anomaly to fight (A).
// North: a short smooth uphill path (',' , ' ' void). Walking up it tilts the camera into a perspective view
// looking up the slope; the city rises over the hill's crest as you climb (drawRoad).
const ROAD_ROWS = 18;
const TEST_MAP = [
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '      ,,,,,,,,      ',
  '######,,,,,,,,######',
  '#WWOWW,,,,,,,,WWWWW#',
  '#..................#',
  '#......R.......A...#',
  '#...S.....D........#',
  '#..................#',
  '#...............Q..#',
  '####################',
];
let MAP = RUIN_MAP, MW = MAP[0].length, MH = MAP.length;
const MX = 16, MY = 9;
const VZ = 2, WV = W * VZ, HV = H * VZ;   // world layer (#wl) is VZ x the game canvas: shows more map, people look smaller
const Z = 2;   // world zoom: map tiles/objects drawn 2x, characters 1x, so people feel small in a big world
const world = { things: [], npcs: {}, player: null, followers: [], trail: [], canMove: false, busy: false, inv: false, mapCv: null, cam: [0, 0], triggers: [] };

function cell(x, y) { return (y < 0 || y >= MH || x < 0 || x >= MW) ? ' ' : MAP[y][x]; }
function actor(id, x, y) { return { id, x, y, dir: 'down', walking: false, t: 0, over: null }; }

// Ruin floor: user's four 8x8 tiles x 4 rotations. Cells are filled left->right, top->bottom; each pick
// prefers variants whose left/top edge pixels match the neighbour already placed (no hard seams),
// avoids repeating the neighbour's exact variant, and keeps tile a about twice as common as b/c/d.
function ruinFloor(T, rnd, gw) {
  const V = [];
  for (let k = 0; k < 4; k++) for (let r = 0; r < 4; r++) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 8; const c = cv.getContext('2d');
    c.translate(4, 4); c.rotate(r * Math.PI / 2); c.drawImage(IMG[T('rf_' + k)], -4, -4);
    let d; try { d = c.getImageData(0, 0, 8, 8).data; } catch (e) { d = null; }
    const px = (x, y) => d ? [d[(y * 8 + x) * 4], d[(y * 8 + x) * 4 + 1], d[(y * 8 + x) * 4 + 2]] : [0, 0, 0];
    const L = [], R = [], U = [], D = [];
    for (let i = 0; i < 8; i++) { L.push(px(0, i)); R.push(px(7, i)); U.push(px(i, 0)); D.push(px(i, 7)); }
    V.push({ cv, w: k === 0 ? 2 : 1, L, R, U, D });
  }
  const diff = (a, b) => { let s = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const e = a[i][j] - b[i][j]; s += e * e; } return s; };
  const grid = new Map();
  const pick = (gx, gy) => {
    const key = gy * gw + gx; if (grid.has(key)) return grid.get(key);
    const l = grid.get(key - 1), u = grid.get(key - gw), cost = V.map(v => (l ? diff(v.L, l.R) + (l === v ? 3000 : 0) : 0) + (u ? diff(v.U, u.D) + (u === v ? 3000 : 0) : 0));
    const mn = Math.min(...cost), ps = V.map((v, i) => v.w * Math.exp(-(cost[i] - mn) / 2000));
    let s = rnd() * ps.reduce((a, b) => a + b), i = 0; while ((s -= ps[i]) > 0 && i < V.length - 1) i++;
    grid.set(key, V[i]); return V[i];
  };
  return { pick };
}
function buildWorld(inv, map = RUIN_MAP) {
  caveArt();
  MAP = map; MW = MAP[0].length; MH = MAP.length; const ruin = map === RUIN_MAP;
  Object.assign(world, { things: [], npcs: {}, followers: [], trail: [], triggers: [], inv, cave: null, house: false, room: null, roadZoom: 1, roadCv: null, roadTop: 0, roadXs: null, roadDay: false, roadEase: null });
  const T = n => (inv ? 'tiles_inv/' : 'tiles/') + n, O = n => (inv ? 'obj_inv/' : 'obj/') + n;
  const mc = document.createElement('canvas'); mc.width = (MW + MX * 2) * 16; mc.height = (MH + MY * 2) * 16;
  const m = mc.getContext('2d');
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rf = ruinFloor(T, rnd, (MW + MX * 2) * 2);
  for (let y = -MY; y < MH + MY; y++) for (let x = -MX; x < MW + MX; x++) {
    let c = cell(x, y), t;
    if (ruin && x <= 0 && y >= 2 && y < MH - 1) c = '.';
    if (ruin && x >= 49) c = ' ';   // nothing visible behind the collapsed building   // the road looks like it keeps going to the left (still blocked)
    if (ruin && x < 0 && y === 1) c = 'W'; if (ruin && x < 0 && (y === 0 || y === MH - 1)) c = '#';
    if (c === ',' || c === '|') { roadTile(m, (x + MX) * 16, (y + MY) * 16, c, x, y, rnd); continue; }
    if (c === '#') t = 'wall_top'; else if (c === 'W' || c === 'O') t = 'wall_face_' + ((x * 7 + y) % 3 === 0 ? 1 : 0); else if (c === ' ') t = 'void';
    else {   // ruin floor: 8x8 cells chosen so edges join smoothly (see ruinFloor)
      for (let q = 0; q < 4; q++) { const gx = (x + MX) * 2 + (q % 2), gy = (y + MY) * 2 + (q >> 1); m.drawImage(rf.pick(gx, gy).cv, gx * 8, gy * 8); }
      continue;
    }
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
    if (c === 'A') add('tanomaly', 'chars/anomaly_0');
    if (c === 'Q') add('boss1', 'chars/boss1_0');
    if (c === 'O') add('cavedoor', 'cave/tdoor');   // test room: door to the cave map (Part 0 sketch)
    if (c === 'R') add('boss2', 'battle/enemy_0');   // boss draft 2: reuses the old anomaly sprite (no new art)
    if (c === 'D') world.npcs.dummy = actor('civ', cx, by - 6);
    if (c === 'N') { world.npcs.civ = actor('civ', cx, by - 6); world.npcs.civ.dir = 'left'; }
  }
  // small pebbles (user's art): loose decoration around the big rubble and scattered on the road (not solid)
  if (ruin) {
    const peb = (x, y) => { const c = cell(x, y); if (c === '.' || c === 'S' || c === 'p') m.drawImage(IMG[O('pebble')], (x + MX) * 16 + 2 + Math.floor(rnd() * 8), (y + MY) * 16 + 4 + Math.floor(rnd() * 8)); };
    for (let y = 2; y < MH - 1; y++) for (let x = 0; x < 48; x++) {
      const c = MAP[y][x];
      if (c === 'r' || c === 'X') for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [1, 1]]) if (rnd() < 0.45) peb(x + dx, y + dy);
      if (c === '.' && rnd() < 0.035) peb(x, y);
    }
  }
  world.mapCv = mc; world.road = !ruin && map.some(r => r.includes(','));
  if (world.road) { world.roadY0 = ROAD_ROWS * 16 + 16; world.roadX = MAP[0].indexOf(',') * 16 + MAP[0].split('').filter(c => c === ',').length * 8; }
}
// paved road: dark asphalt with grit + dashed centre line; sidewalks = light slabs with a curb on the road side
function roadTile(m, px, py, c, x, y, rnd) {
  const L = cell(x - 1, y) !== ',', R = cell(x + 1, y) !== ',';
  m.fillStyle = '#4a4258'; m.fillRect(px, py, 16, 16);                     // smooth, plain surface
  m.fillStyle = '#463f54'; if (y % 2 === 0) m.fillRect(px, py, 16, 1);      // faint seam every 2 tiles (shows motion)
  m.fillStyle = '#3a3448'; if (L) m.fillRect(px, py, 2, 16); if (R) m.fillRect(px + 14, py, 2, 16);   // soft darker edge
  m.fillStyle = '#2a2535'; if (L) m.fillRect(px, py, 1, 16); if (R) m.fillRect(px + 15, py, 1, 16);
}
// ============================================================ Part 0 map (user's sketch, 2nd pass)
// The sketch is split into separate rooms joined by fade-to-black transitions (user: crossing a cut fades to black,
// earlier areas are never visible). Main route (red): 1 house outside -> 2 shop forest -> 2.5 black room (cave, must pass)
// -> 3 frozen door -> 4 pine slope (save, orb) -> 5 loop field -> 6 descent -> 7 valley (rabbit, moles, broken bridge -> city).
// Optional (blue): from 6 west into the icicle cave (2, WASD dodge + heal room) and from there up the sunlit 2.5D climb (1).
// Terrain chars: '#' rock/drift, 'V'/'W' upper/lower wall face, '.' floor, '~' deep snow, 'p' trodden path, 'l' sunlight,
// 'k' black-room floor, 'c' chasm, 'b' bridge planks, 'g' bridge gap (blocked by a thing until repaired).
let zoneForce = null;   // zone used by caveTile while painting a room
const ROOMS = (() => {
  const mk = (w, h, zone, bgm, fn) => {
    const g = Array.from({ length: h }, () => Array(w).fill('#'));
    const R = (x0, y0, x1, y1, c = '.') => { for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) g[y][x] = c; };
    const room = { zone, bgm, objs: [], links: [], scatter: zone === 'cave' ? 0.02 : 0.05, noScatter: [] };
    const O = (k, x, y, o) => room.objs.push({ k, x, y, ...o });
    fn(R, O, room);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) if (g[y][x] === '#' && g[y + 1][x] !== '#' && g[y + 1][x] !== 'c') g[y][x] = 'W';
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) if (g[y][x] === '#' && g[y + 1][x] === 'W') g[y][x] = 'V';
    room.map = g.map(r => r.join(''));
    // scattered trees / stalagmites on open ground (5x5 clear, away from every placed object)
    let sd = w * 31 + h; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const open = q => q === '.' || q === ':';
    const taken = room.objs.map(o => [o.x, o.y]), far = (x, y, d) => taken.every(([a, b]) => Math.abs(a - x) > d || Math.abs(b - y) > d);
    const linkNear = (x, y) => room.links.some(l => x >= l.r[0] - 4 && x <= l.r[2] + 4 && y >= l.r[1] - 4 && y <= l.r[3] + 4);
    for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) {
      if (room.noScatter.some(([a, b, c, d]) => x >= a - 2 && x <= c + 2 && y >= b - 2 && y <= d + 2) || linkNear(x, y)) continue;
      let ok = true; for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2; dx++) if (!open(g[y + dy][x + dx])) { ok = false; break; }
      if (ok && rnd() < room.scatter && far(x, y, 3)) { room.objs.push({ k: zone === 'cave' ? 'stalag' : 'tree', x, y }); taken.push([x, y]); }
    }
    return room;
  };
  const SNOW = 'bgm/snow_mountain.mp3', CAVEM = 'bgm/snowy_cave.mp3';
  const L = (room, r, to, at, dir) => room.links.push({ r, to, at, dir });
  return {
    // 1: outside the house, snowy forest behind it
    out: mk(64, 30, 'forest', SNOW, (R, O, rm) => {
      R(3, 7, 60, 25); R(8, 3, 44, 7); R(56, 12, 63, 17);
      O('hut', 20, 13); for (const [x, y] of [[10, 5], [14, 4], [26, 4], [30, 6], [35, 4], [40, 5], [6, 10], [9, 18], [44, 20], [50, 9]]) O('tree', x, y);
      O('tree', 38, 14);   // the tree on the path (sketch: 나무)
      O('sign', 52, 15, { text: ['「→ 진행」'] });
      rm.noScatter.push([14, 9, 26, 16]);
      L(rm, [63, 12, 63, 17], 'forest', [2, 19], 'right');
    }),
    // 2: forest with the hut shop; the path north-east leads into the black room
    forest: mk(72, 48, 'forest', SNOW, (R, O, rm) => {
      R(0, 16, 8, 21); R(6, 6, 44, 30); R(8, 26, 38, 42); R(44, 10, 62, 16); R(57, 0, 62, 12);
      O('shop', 16, 34); O('oldman', 22, 35); O('sign', 28, 38, { text: ['「→ 도시로 가는 길」'] });
      O('tree', 30, 14); O('sign', 54, 14, { text: ['「↑ 동굴 (어두움 주의)」'] });
      rm.noScatter.push([12, 30, 30, 40]);
      L(rm, [0, 16, 0, 21], 'out', [61, 14], 'left');
      L(rm, [57, 0, 62, 0], 'black', [6, 19], 'up');
    }),
    // 2.5: the black room (cave). Dark; the keystroke panel shows the way to the lighter
    black: mk(46, 24, 'cave', CAVEM, (R, O, rm) => {
      R(2, 2, 43, 15, 'k'); R(4, 16, 8, 23, 'k'); R(14, 2, 15, 10, '#'); R(27, 7, 28, 15, '#'); R(43, 9, 45, 13, 'k');
      O('kpanel', 6, 13); O('lighter', 39, 4);
      rm.dark = [0, 0, 45, 23]; rm.scatter = 0;
      L(rm, [4, 23, 8, 23], 'forest', [59, 2], 'down');
      L(rm, [45, 9, 45, 13], 'frozen', [2, 10], 'right');
    }),
    // 3: the frozen door (needs the lighter)
    frozen: mk(42, 28, 'snow', SNOW, (R, O, rm) => {
      R(0, 8, 8, 12); R(6, 5, 20, 15); R(20, 8, 25, 13); R(25, 4, 38, 21); R(30, 21, 35, 27);
      O('icedoor', 22, 8);
      rm.noScatter.push([18, 6, 27, 14]);
      L(rm, [0, 8, 0, 12], 'black', [43, 11], 'left');
      L(rm, [30, 27, 35, 27], 'pines', [8, 2], 'down');
    }),
    // 4: pine slope: save point, orb 1/6 hidden between trees
    pines: mk(72, 44, 'snow', SNOW, (R, O, rm) => {
      R(6, 0, 10, 6); R(3, 6, 66, 38); R(66, 16, 71, 21);
      O('save', 30, 10);
      for (const [x, y] of [[45, 21], [48, 20], [51, 21], [45, 27], [48, 28], [51, 27], [53, 24]]) O('tree', x, y);
      O('orb', 48, 24);
      L(rm, [6, 0, 10, 0], 'frozen', [32, 25], 'up');
      L(rm, [71, 16, 71, 21], 'loop', [2, 8], 'right');
    }),
    // 5: loop field: a heal item waits at the end of the trodden path; step into the deep snow and it vanishes
    loop: mk(52, 40, 'snow', SNOW, (R, O, rm) => {
      R(0, 6, 6, 10); R(6, 3, 46, 12); R(6, 14, 46, 34, '~'); R(46, 5, 51, 9);
      R(40, 13, 41, 30, 'p'); R(12, 29, 41, 30, 'p'); R(12, 16, 13, 30, 'p');
      O('vheal', 12, 16);
      rm.noScatter.push([4, 12, 48, 36]);
      L(rm, [0, 6, 0, 10], 'pines', [69, 18], 'left');
      L(rm, [51, 5, 51, 9], 'descent', [2, 5], 'right');
    }),
    // 6: the way down; a side tunnel west leads into the icicle cave
    descent: mk(56, 40, 'snow', SNOW, (R, O, rm) => {
      R(0, 3, 6, 7); R(6, 3, 16, 9); R(14, 8, 24, 15); R(22, 14, 32, 21); R(30, 20, 40, 27); R(38, 26, 48, 33); R(42, 33, 47, 39);
      R(0, 16, 22, 19);
      O('sign', 20, 15, { text: ['「← 고드름 동굴」'] });
      L(rm, [0, 3, 0, 7], 'loop', [49, 7], 'left');
      L(rm, [0, 16, 0, 19], 'icicle', [57, 16], 'left');
      L(rm, [42, 39, 47, 39], 'valley', [10, 2], 'down');
    }),
    // blue 2: icicle cave (WASD dodge, starts by itself, never stops) + heal room behind the gate (orb 2/6)
    icicle: mk(60, 48, 'cave', CAVEM, (R, O, rm) => {
      R(52, 14, 59, 18); R(10, 6, 52, 22); R(28, 23, 31, 24); R(6, 25, 40, 44); R(12, 0, 16, 6);
      O('gate', 28, 23);
      for (const [x, y] of [[9, 28], [12, 32], [15, 36], [20, 39], [26, 41], [31, 38]]) O('heal', x, y);
      O('orb', 35, 41);
      rm.ice = [10, 6, 52, 22]; rm.noScatter.push([8, 4, 54, 24]);
      L(rm, [59, 14, 59, 18], 'descent', [2, 17], 'right');
      L(rm, [12, 0, 16, 0], 'sunlit', [20, 41], 'up');
    }),
    // blue 1: climbing up inside the cave toward the sunlight (2.5D scroll), feather at the top
    sunlit: mk(40, 46, 'cave', CAVEM, (R, O, rm) => {
      R(16, 4, 23, 45); R(16, 4, 23, 7, 'l');
      O('feather', 20, 6);
      // rock walls along both sides: a dense inner row hugging the path, two staggered rows behind it, small rocks in the gaps
      const PV = ['pillar', 'pillar2', 'pillar3', 'pillar4'];
      for (let y = 5; y <= 41; y++) {
        const h = (y * 7) % 4, h2 = (y * 5 + 1) % 4;
        if (y % 2) { O(PV[h], 15, y); O(PV[h2], 24, y); }
        if (y % 3 === 0) { O(PV[(h + 1) % 4], 13 + (y % 4 === 0 ? 0 : -1), y); O(PV[(h2 + 2) % 4], 26 + (y % 4 === 0 ? 0 : 1), y); }
        if (y % 4 === 1) { O(PV[(h + 2) % 4], 10, y); O(PV[(h2 + 3) % 4], 29, y); }
      }
      rm.scatter = 0;
      rm.road = { y0: 42 * 16, top: 4 * 16, x: 20 * 16, xs: [16 * 16, 24 * 16], cols: [16, 23], ease: [150, 190], zoom: 1.35 };
      L(rm, [16, 45, 23, 45], 'icicle', [14, 2], 'down');
    }),
    // 7: valley: bird, heal item, rabbit (-> fruit), moles (-> key) -> locked room (plank), plank, broken bridge -> city
    valley: mk(82, 52, 'snow', SNOW, (R, O, rm) => {
      R(8, 0, 13, 6); R(4, 6, 60, 14); R(52, 4, 62, 12); R(20, 14, 62, 46); R(4, 34, 15, 44); R(16, 38, 20, 41);
      R(62, 20, 66, 26); R(67, 14, 72, 32, 'c'); R(67, 21, 72, 25, 'b'); R(69, 21, 70, 25, 'g'); R(73, 20, 81, 26);
      O('bird', 9, 9); O('healitem', 57, 7); O('rabbit', 44, 22);
      for (const [x, y] of [[30, 32], [35, 34], [30, 37], [35, 39]]) O('hole', x, y);
      O('door', 16, 38); O('plank', 8, 39); O('plank', 58, 44);
      O('sign', 60, 19, { text: ['「(새)  → 도시」', '다리가 끊어져 있다는 낙서가 있다.'] });
      O('gap', 69, 21);
      rm.noScatter.push([26, 28, 40, 42], [60, 18, 81, 28], [4, 32, 20, 46]);
      rm.rabbitBox = [21, 15, 61, 45];
      L(rm, [8, 0, 13, 0], 'descent', [44, 37], 'up');
      L(rm, [81, 20, 81, 26], 'city', null, 'right');
    }),
  };
})();

// procedural placeholder sprites for the cave (1 sprite px = 1 world px; drawn Z x like other map objects)
let caveArtDone = false;
function caveArt() {
  if (caveArtDone) return; caveArtDone = true;
  const mk = (n, w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn((col, a, b, cw = 1, ch = 1) => { x.fillStyle = col; x.fillRect(a, b, cw, ch); }, x); IMG['cave/' + n] = c; };
  // pine (5 tiers, lit from the upper left); snow = white caps on each tier
  const pine = (snow) => f => {
    f('#2a1f1a', 14, 44, 5, 12); f('#1a1410', 17, 44, 2, 12);
    for (let i = 0; i < 5; i++) { const y = 2 + i * 8, hw = 4 + i * 2.6; for (let r = 0; r < 11; r++) { const w = Math.round(hw * (r + 2) / 11) * 2, x0 = 16 - w / 2; const cap = snow && r < 3;
      f(cap ? '#f2f6ff' : snow ? '#2c4448' : '#24383a', x0, y + r, w, 1); f(cap ? '#c8d4e8' : snow ? '#1c2c34' : '#16222a', 16 + w / 4, y + r, w / 4, 1); if (!cap) f(snow ? '#3e5a5c' : '#3d5a52', x0, y + r, 2, 1); } }
  };
  mk('tree', 32, 56, pine(false)); mk('tree_snow', 32, 56, pine(true));
  // tall rock pillars with snow ledges (2.5D slope walls)
  const cliff = (w, h, sd, pal = ['#566078', '#7884a0', '#383f54', '#eef4ff', '#2a3042'], jit = 3, ledgeP = 0.06) => (f) => {   // jagged rock with snow on its ledges, lit from the left
    let s = sd; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let l = w * 0.32, rr = w * 0.68, ledge = 0;
    for (let y = 0; y < h; y++) {
      const t = y / h, tl = w * (0.5 - 0.5 * Math.min(1, 0.35 + t)), tr = w - tl;
      l += (tl - l) * 0.2 + (r() - .5) * jit; rr += (tr - rr) * 0.2 + (r() - .5) * jit;
      const x0 = Math.max(0, Math.round(l)), x1 = Math.min(w, Math.round(rr)), ww = x1 - x0; if (ww < 2) continue;
      f(pal[0], x0, y, ww, 1); f(pal[1], x0, y, Math.max(1, Math.round(ww * 0.28)), 1); f(pal[2], x1 - Math.max(1, Math.round(ww * 0.3)), y, Math.max(1, Math.round(ww * 0.3)), 1);
      if (r() < ledgeP) ledge = 2 + Math.floor(r() * 3);
      if (y < 6 || ledge > 0) { f(pal[3], x0, y, Math.round(ww * (y < 6 ? 1 : 0.6)), 1); ledge--; }
      if (r() < 0.04) f(pal[4], x0 + Math.floor(r() * ww), y, 1, 6 + Math.floor(r() * 8));   // crevice
    }
    f('rgba(20,24,40,.5)', 2, h - 3, w - 4, 3);
  };
  mk('cliff', 44, 104, cliff(44, 104, 7)); mk('cliff2', 56, 76, cliff(56, 76, 13)); mk('cliff3', 36, 88, cliff(36, 88, 29));
  const CP = ['#2b2440', '#3d3460', '#1a1528', '#463c6c', '#0e0b16'];   // cave rock (purple), lit ledges instead of snow
  mk('pillar', 52, 118, cliff(52, 118, 5, CP, 0.8, 0.012)); mk('pillar2', 64, 86, cliff(64, 86, 17, CP, 0.8, 0.012)); mk('pillar3', 46, 102, cliff(46, 102, 23, CP, 0.8, 0.012)); mk('pillar4', 70, 70, cliff(70, 70, 41, CP, 0.8, 0.012));
  mk('herb', 10, 10, f => { f('#3a7a4a', 4, 3, 2, 7); f('#5ac878', 1, 2, 4, 3); f('#5ac878', 5, 0, 4, 3); f('#9af0b4', 2, 2, 2, 1); f('#2a5a3a', 3, 9, 4, 1); });
  mk('plank', 20, 10, f => { f('#7a5a3c', 0, 2, 20, 6); f('#9a7650', 0, 2, 20, 1); f('#4a3426', 0, 7, 20, 1); f('#5a4030', 6, 3, 1, 4); f('#5a4030', 14, 3, 1, 4); });
  mk('stalag', 20, 34, f => { for (let y = 0; y < 34; y++) { const w = Math.max(2, Math.round(2 + y * 0.5)), x0 = 10 - w / 2; f('#3a3154', x0, y, w, 1); f('#4e4470', x0, y, Math.max(1, w / 3), 1); f('#211b32', x0 + w - Math.max(1, w / 3), y, Math.max(1, w / 3), 1); } });
  mk('icedoor_v', 16, 108, f => { f('#9ad8f0', 0, 10, 16, 98); f('#d8f4ff', 2, 12, 4, 92); f('#6ab0d8', 11, 14, 3, 90); for (let i = 0; i < 4; i++) f('#bfeaff', i * 4, 0, 3, 12); f('#4a8ab0', 0, 104, 16, 4); });
  // house on stilts: tall walls + steep roof (user: it looked squashed)
  mk('hut', 128, 184, f => {
    for (const x of [10, 36, 88, 114]) { f('#2a1f1a', x, 136, 5, 48); f('#160f0c', x + 4, 136, 1, 48); }       // stilts
    for (let i = 0; i < 6; i++) { f('#4a3426', 52, 140 + i * 8, 24, 3); f('#2a1f1a', 52, 143 + i * 8, 24, 1); }  // steps
    f('#3a281e', 2, 128, 124, 10); f('#221810', 2, 136, 124, 2);                                              // porch
    f('#4a3426', 8, 62, 112, 68); for (let y = 66; y < 130; y += 6) f('#3a281e', 8, y, 112, 1);              // plank walls
    f('#5a4030', 8, 62, 4, 68); f('#2a1c14', 116, 62, 4, 68); f('#2c1e16', 8, 62, 112, 4);                     // corners, eave shade
    for (let r = 0; r < 62; r++) { const w = 12 + r * 2.1; f(r % 5 === 0 ? '#2a1b2c' : '#3b2638', 64 - w / 2, r, w, 1); f('#4d3248', 64 - w / 2, r, Math.max(1, w * 0.25), 1); }   // roof, lit left
    f('#1c1220', 0, 60, 128, 3);
    f('#3a2a2a', 90, 10, 10, 26); f('#2a1e1e', 97, 10, 3, 26); f('#5a4848', 89, 8, 12, 3);                    // chimney
    f('#1a120e', 52, 90, 24, 40); f('#3d2a20', 54, 92, 20, 38); f('#2c1e16', 63, 92, 2, 38); f('#d9b8ff', 69, 110, 2, 3);   // door
    f('#0e0a10', 18, 80, 24, 20); f('#ffd27a', 20, 82, 20, 16); f('#4a3426', 29, 82, 2, 16); f('#4a3426', 20, 89, 20, 2);  // lit window
    f('#0e0a10', 86, 80, 24, 20); f('#28203a', 88, 82, 20, 16); f('#4a3426', 97, 82, 2, 16);
    f('#5a4030', 16, 100, 28, 3); f('#5a4030', 84, 100, 28, 3);                                              // sills
  });
  mk('shop', 80, 84, f => {
    f('#3a281e', 6, 34, 68, 50); for (let y = 38; y < 84; y += 5) f('#2c1e16', 6, y, 68, 1); f('#4a3426', 6, 34, 3, 50); f('#221810', 71, 34, 3, 50);
    for (let r = 0; r < 34; r++) { const w = 10 + r * 2.2; f(r % 4 === 0 ? '#2a1b2c' : '#3b2638', 40 - w / 2, r, w, 1); f('#4d3248', 40 - w / 2, r, Math.max(1, w * .25), 1); }
    f('#120c0e', 14, 46, 34, 20); f('#5a4030', 12, 64, 38, 5); f('#3a281e', 12, 69, 38, 2);                   // counter window
    f('#ffd27a', 58, 44, 6, 9); f('#7a5a30', 59, 41, 4, 3); f('#fff0b0', 60, 46, 2, 4);                        // lantern
  });
  mk('shelf', 16, 36, f => { f('#3a281e', 1, 2, 14, 34); f('#221810', 2, 4, 12, 30); for (const y of [12, 22, 32]) f('#4a3426', 2, y, 12, 2); f('#7a3cc8', 3, 8, 2, 4); f('#3d5a52', 6, 9, 3, 3); f('#ffd27a', 9, 18, 2, 4); f('#a08cc8', 4, 28, 6, 4); });
  mk('bed', 32, 18, f => { f('#2a1f1a', 0, 4, 32, 14); f('#c8b4f0', 2, 4, 28, 10); f('#8c78b4', 2, 10, 28, 4); f('#efe6ff', 3, 5, 8, 5); });
  mk('kpanel', 18, 16, f => { f('#2a1e3d', 0, 0, 18, 16); f('#7a3cc8', 0, 0, 18, 1); f('#7a3cc8', 0, 15, 18, 1); f('#7a3cc8', 0, 0, 1, 16); f('#7a3cc8', 17, 0, 1, 16); for (const [a, b] of [[7, 2], [2, 8], [7, 8], [12, 8]]) f('#d9b8ff', a, b, 4, 4); });
  mk('lighter', 6, 10, f => { f('#c83c5a', 0, 3, 6, 7); f('#8a2840', 5, 3, 1, 7); f('#c0c0c8', 1, 0, 4, 3); });
  mk('icedoor', 32, 40, f => { f('#9ad8f0', 0, 4, 32, 36); f('#d8f4ff', 2, 6, 6, 30); f('#6ab0d8', 24, 8, 6, 30); f('#e8fbff', 12, 10, 3, 18); for (let i = 0; i < 8; i++) f('#bfeaff', i * 4, 0, 3, 6); f('#4a8ab0', 0, 38, 32, 2); });
  mk('board', 16, 16, f => { f('#2a1f1a', 7, 9, 2, 7); f('#6a4c34', 0, 1, 16, 9); f('#4a3426', 0, 9, 16, 1); f('#3a281e', 3, 4, 9, 1); f('#3a281e', 3, 6, 6, 1); });
  mk('sign', 16, 18, f => { f('#2a1f1a', 7, 8, 2, 10); f('#6a4c34', 0, 1, 16, 8); f('#4a3426', 0, 8, 16, 1); f('#efe6ff', 3, 4, 10, 1); f('#efe6ff', 11, 3, 1, 3); });
  mk('save_0', 12, 16, f => { for (let r = 0; r < 12; r++) { const w = r < 6 ? r * 2 + 1 : (11 - r) * 2 + 1; f(r < 6 ? '#efe6ff' : '#d9b8ff', 6 - (w >> 1), r, w, 1); } f('#7a3cc8', 5, 13, 2, 3); });
  mk('save_1', 12, 16, f => { for (let r = 1; r < 11; r++) { const w = r < 6 ? r * 2 - 1 : (10 - r) * 2 + 1; f('#d9b8ff', 6 - (w >> 1), r, w, 1); } f('#7a3cc8', 5, 13, 2, 3); });
  mk('orb', 8, 8, f => { f('#ff7ab0', 2, 0, 4, 8); f('#ff7ab0', 0, 2, 8, 4); f('#ffd0e4', 2, 2, 2, 2); f('#c83c7a', 5, 5, 2, 2); });
  mk('heal', 10, 10, f => { f('#3cc878', 3, 0, 4, 10); f('#3cc878', 0, 3, 10, 4); f('#b8ffd8', 4, 1, 2, 8); f('#b8ffd8', 1, 4, 8, 2); });
  mk('healitem', 8, 10, f => { f('#3a3a4a', 0, 0, 8, 10); f('#7a3cc8', 0, 3, 8, 4); f('#efe6ff', 1, 4, 3, 1); f('#c0c0c8', 1, 0, 6, 1); });
  mk('feather', 10, 10, f => { for (let i = 0; i < 8; i++) f(i < 2 ? '#c8b4f0' : '#efe6ff', 1 + i, 8 - i, 2, 2); f('#8c78b4', 0, 9, 2, 1); });
  mk('hole', 16, 8, f => { f('#0c0a10', 2, 1, 12, 6); f('#0c0a10', 1, 2, 14, 4); f('#3a2e22', 0, 3, 1, 3); f('#3a2e22', 15, 3, 1, 3); f('#3a2e22', 2, 0, 12, 1); });
  mk('mole', 12, 12, f => { f('#5a4434', 1, 2, 10, 10); f('#5a4434', 2, 0, 8, 2); f('#000', 3, 4, 2, 2); f('#000', 7, 4, 2, 2); f('#ff9ab0', 5, 7, 2, 2); });
  mk('rabbit_0', 12, 12, f => { f('#efe6ff', 2, 5, 8, 6); f('#efe6ff', 3, 0, 2, 6); f('#efe6ff', 7, 0, 2, 6); f('#ff9ab0', 4, 1, 1, 3); f('#000', 4, 7, 1, 1); f('#000', 7, 7, 1, 1); f('#c8b4f0', 2, 11, 8, 1); });
  mk('rabbit_1', 12, 12, f => { f('#efe6ff', 1, 6, 10, 5); f('#efe6ff', 2, 2, 2, 5); f('#efe6ff', 8, 2, 2, 5); f('#000', 4, 8, 1, 1); f('#000', 7, 8, 1, 1); f('#c8b4f0', 1, 11, 10, 1); });
  mk('bird', 12, 12, f => { f('#d8c060', 2, 3, 8, 7); f('#d8c060', 7, 0, 4, 4); f('#000', 9, 1, 1, 1); f('#ff8a3c', 11, 2, 1, 1); f('#a08a3c', 2, 6, 5, 2); f('#ff8a3c', 4, 10, 1, 2); f('#ff8a3c', 7, 10, 1, 2); });
  mk('icicle', 6, 16, f => { for (let r = 0; r < 16; r++) { const w = Math.max(1, 6 - Math.floor(r / 3)); f(r < 4 ? '#e8fbff' : '#9ad8f0', 3 - (w >> 1), r, w, 1); } });
  mk('gate', 64, 44, f => { f('#2a2238', 0, 0, 64, 4); for (let x = 3; x < 64; x += 7) { f('#6a6080', x, 0, 3, 44); f('#8a80a0', x, 0, 1, 44); f('#3a3450', x + 2, 0, 1, 44); } f('#2a2238', 0, 22, 64, 3); });
  mk('door', 32, 72, f => { f('#2a1f1a', 0, 0, 32, 72); f('#5a4030', 3, 3, 26, 69); f('#6a4c34', 3, 3, 6, 69); f('#3d2a20', 15, 3, 2, 69); for (const y of [16, 50]) f('#2a1f1a', 3, y, 26, 3); f('#d8c060', 22, 34, 4, 6); f('#2a1f1a', 23, 37, 2, 2); });
  mk('tdoor', 16, 30, f => { f('#130e1b', 0, 0, 16, 30); f('#3b2a55', 1, 1, 14, 29); f('#2a1e3d', 3, 3, 10, 27); f('#7a3cc8', 3, 3, 10, 1); f('#d9b8ff', 10, 16, 2, 2); });
}
// cave floor/wall tiles (16x16 each). Walls are 2 tiles tall ('V' upper + 'W' lower face) with a lit top edge,
// shaded sides and contact shadows on the floor, so the map reads as raised blocks rather than flat paint.
function caveTile(m, px, py, c, x, y, rnd) {
  const solid = q => q === '#' || q === 'W' || q === 'V' || q === ' ' || q === 'c';
  const isFloor = q => !solid(q);
  const fr = (col, a, b, w = 1, h = 1) => { m.fillStyle = col; m.fillRect(px + a, py + b, w, h); };
  const sp = (base, a, b, n = 6) => { fr(base, 0, 0, 16, 16); for (let i = 0; i < n; i++) fr(i % 2 ? a : b, Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1 + (rnd() < .3 ? 1 : 0), 1); };
  const zone = zoneForce || 'cave';
  const P = {
    in: { rock: '#0e0a08', side: '#1e1612', face: '#4a3426', faceHi: '#6a4c34', faceLo: '#2c1e16', crack: '#3a281e' },
    forest: { rock: '#0e1a1a', side: '#16262a', face: '#1c3034', faceHi: '#e4ecf6', faceLo: '#0e1a1e', crack: '#14262a' },
    snow: { rock: '#c4d0e2', side: '#9fb0c6', face: '#5a6478', faceHi: '#eef4ff', faceLo: '#3a4256', crack: '#48526a' },
    cave: { rock: '#07060a', side: '#14101c', face: '#2b2440', faceHi: '#3e3458', faceLo: '#15111f', crack: '#211b32' },
  }[zone];
  const L = cell(x - 1, y), Rr = cell(x + 1, y), U = cell(x, y - 1), D = cell(x, y + 1);
  if (c === '#') {
    if (zone === 'snow' && y > 0) sp('#c4d0e2', '#d4deec', '#b4c2d6', 6);   // snow drifts (also seen in the 2.5D view)
    else { fr(P.rock, 0, 0, 16, 16); if (zone === 'forest') for (let i = 0; i < 6; i++) { const a = Math.floor(rnd() * 13), b = Math.floor(rnd() * 13); fr('#1c3034', a, b, 4, 3); fr('#dfe8f2', a, b, 3, 1); } }   // snowy canopy
    // top surface edge facing open floor: a lit lip on the top, shaded thickness on the sides
    if (isFloor(L)) { fr(P.side, 0, 0, 4, 16); fr(P.faceLo, 0, 0, 1, 16); }
    if (isFloor(Rr)) { fr(P.side, 12, 0, 4, 16); fr(P.faceLo, 15, 0, 1, 16); }
    if (isFloor(U)) fr(P.faceHi, 0, 0, 16, 2);
    return;
  }
  if (c === 'V' || c === 'W') {
    const up = c === 'V';
    fr(P.face, 0, 0, 16, 16);
    if (zone === 'in') {   // plank wall, windows on the upper row
      for (let i = 0; i < 16; i += 4) fr(P.crack, i, 0, 1, 16);
      if (up) { fr(P.faceHi, 0, 0, 16, 3); if (x % 5 === 2) { fr('#1a120e', 2, 4, 12, 12); fr('#ffe6a8', 3, 5, 10, 11); fr('#4a3426', 7, 5, 2, 11); } }
      else { if (x % 5 === 2) { fr('#1a120e', 2, 0, 12, 6); fr('#ffe6a8', 3, 0, 10, 5); fr('#4a3426', 7, 0, 2, 5); fr('#6a4c34', 1, 5, 14, 2); } fr(P.faceLo, 0, 12, 16, 4); }
      return;
    }
    if (zone === 'forest') {   // tree line: canopy on top, trunks below
      if (up) { for (let i = 0; i < 6; i++) { const bx = Math.floor(rnd() * 13), by = Math.floor(rnd() * 12); fr('#2a4448', bx, by, 4, 3); fr(P.faceHi, bx, by, 4, 1); fr(P.crack, bx + 1, by + 3, 3, 1); } fr(P.faceHi, 0, 0, 16, 2); }
      else { fr('#121e18', 0, 0, 16, 16); for (let i = 0; i < 3; i++) { const bx = Math.floor(rnd() * 13), by = Math.floor(rnd() * 5); fr(P.face, bx, by, 4, 3); } fr('#2a1f1a', 3 + Math.floor(rnd() * 3), 6, 2, 10); fr('#2a1f1a', 10 + Math.floor(rnd() * 3), 8, 2, 8); fr(P.faceLo, 0, 15, 16, 1); }
      return;
    }
    // rock cliff: lit cap on top row, cracks, darker toward the bottom, dark base line
    if (up) { fr(P.faceHi, 0, 0, 16, zone === 'snow' ? 4 : 2); if (zone === 'snow') for (let i = 0; i < 3; i++) fr(P.faceHi, Math.floor(rnd() * 14), 4, 2, 1 + Math.floor(rnd() * 3)); }
    m.fillStyle = P.crack; for (let i = 0; i < 2; i++) m.fillRect(px + Math.floor(rnd() * 15), py + Math.floor(rnd() * 8), 1, 4 + Math.floor(rnd() * 8));
    if (!up) { m.fillStyle = 'rgba(0,0,0,.18)'; m.fillRect(px, py + 6, 16, 10); fr(P.faceLo, 0, 13, 16, 3); if (zone === 'snow' && rnd() < .35) fr('#9ad8f0', 2 + Math.floor(rnd() * 11), 13, 1, 3); }
    if (isFloor(L)) fr(P.faceHi, 0, 0, 1, 16);
    if (isFloor(Rr)) fr('rgba(0,0,0,.25)', 13, 0, 3, 16);
    return;
  }
  if (c === 'e') { fr('#000', 0, 0, 16, 16); return; }
  if (c === 'c' || c === 'g') {   // chasm: snowy lip on top, then darkness falling away
    fr('#05060c', 0, 0, 16, 16); fr('#0e1220', 0, 0, 16, 6);
    if (isFloor(U) && U !== 'c' && U !== 'g' && U !== 'b') { fr('#c4d0e2', 0, 0, 16, 3); fr('#5a6478', 0, 3, 16, 4); }
    if (c === 'g') { fr('#3a281e', 0, 1, 2, 2); fr('#3a281e', 14, 12, 2, 2); }   // broken plank stubs
    return;
  }
  if (c === 'b') {   // bridge planks + rope rails
    fr('#05060c', 0, 0, 16, 16); fr('#6a4c34', 0, 1, 16, 14); for (let i = 0; i < 16; i += 4) fr('#4a3426', i, 1, 1, 14); fr('#8a6a48', 0, 1, 16, 1);
    if (!isFloor(U) || U === 'c') fr('#c8b48a', 0, 0, 16, 1); if (!isFloor(D) || D === 'c') fr('#c8b48a', 0, 15, 16, 1);
    return;
  }
  if (c === 'k') sp('#0d0b11', '#15121b', '#09080c', 3);
  else if (zone === 'in') {   // wooden floor + a rug
    fr(c === 'l' ? '#6a4c34' : '#4a3426', 0, 0, 16, 16); fr(c === 'l' ? '#5a4030' : '#3a281e', 0, ((x * 5) % 2) * 8 + 7, 16, 1); fr('#3a281e', ((x + y) % 2) * 8 + 3, 0, 1, 16);
    if (c === 'r') { fr('#5a2a3a', 0, 0, 16, 16); fr('#7a3c4c', 0, 0, 16, 1); fr('#3a1a26', 0, 15, 16, 1); if ((x + y) % 2) fr('#7a3c4c', 6, 6, 4, 4); }
    if (c === 'l') { fr('#8a6a48', 2, 2, 3, 3); fr('#8a6a48', 9, 9, 3, 3); }
  }
  else if (zone === 'forest') { sp('#ccd6e4', '#bcc8d8', '#e2eaf4', 7); if (rnd() < .08) { const gx = Math.floor(rnd() * 13), gy = Math.floor(rnd() * 13); fr('#4a3a30', gx, gy, 3, 1); fr('#4a3a30', gx + 1, gy - 1, 1, 1); } if (rnd() < .06) fr('#2c4448', Math.floor(rnd() * 14), Math.floor(rnd() * 14), 2, 1); }   // snow under the trees (a little darker/bluer than the open mountain)
  else if (zone === 'snow') {
    if (c === 'p') sp('#a8b4c6', '#98a4b8', '#b8c4d4', 8);
    else if (c === '~') sp('#eef4ff', '#e0e8f4', '#ffffff', 4);
    else if (c === 'l') sp('#fff6e4', '#ffecd0', '#ffffff', 5);
    else { sp('#d8e2ee', '#c4d0e0', '#eef4ff', 7); if (rnd() < .1) fr('#b0bed2', Math.floor(rnd() * 12), Math.floor(rnd() * 14), 4, 1); }
  }
  else { sp('#241e30', '#2e2740', '#1b1625', 6); if (rnd() < .12) fr('#3a3250', Math.floor(rnd() * 13), Math.floor(rnd() * 14), 3, 2); }
  // contact shadows: under a wall face (deep), beside walls (soft), cast toward the lower right
  const sh = zone === 'snow' || zone === 'forest' ? 'rgba(50,60,100,' : 'rgba(0,0,0,';
  if (U === 'W') { m.fillStyle = sh + '.35)'; m.fillRect(px, py, 16, 4); m.fillStyle = sh + '.18)'; m.fillRect(px, py + 4, 16, 4); }
  if (solid(L)) { m.fillStyle = sh + '.28)'; m.fillRect(px, py, 4, 16); }
  if (solid(Rr)) { m.fillStyle = sh + '.12)'; m.fillRect(px + 13, py, 3, 16); }
}
let caveSave = null;   // Part 0 progress (survives room changes; reset when entering from the test room)
const pcId = () => flags.pc || 'unk';          // who the player is right now (prologue ??? or the protagonist)
const pcHP = () => HPS[pcId()];
function newCaveState() {
  return { t: 0, orbs: 0, rooms: {}, lighter: false, key: false, feather: false, planks: 0, iceDone: false, iceMelted: false, doorOpen: false, bridge: false, fed: false, ice: null, mole: null, kshow: null, flash: 0 };
}
// build one Part 0 room (fresh canvas, things, per-room pickups kept in caveSave)
function buildRoom(id, tx, ty, dir) {
  caveArt();
  const room = ROOMS[id], cv = world.cave = caveSave = caveSave || newCaveState();
  MAP = room.map; MW = MAP[0].length; MH = MAP.length;
  Object.assign(world, { things: [], npcs: {}, followers: [], trail: [], triggers: [], inv: false, road: false, roadCv: null, roadXs: null, roadZoom: 1, extra: [], house: false, room, roomId: id });
  const mc = document.createElement('canvas'); mc.width = (MW + MX * 2) * 16; mc.height = (MH + MY * 2) * 16;
  const m = mc.getContext('2d');
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  m.fillStyle = room.zone === 'cave' ? '#07060a' : room.zone === 'forest' ? '#0e1a1a' : '#c4d0e2'; m.fillRect(0, 0, mc.width, mc.height);
  zoneForce = room.zone;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) caveTile(m, (x + MX) * 16, (y + MY) * 16, MAP[y][x], x, y, rnd);
  zoneForce = null;
  const fresh = !cv.rooms[id], rs = cv.rooms[id] = cv.rooms[id] || { items: [], holes: [], rabbit: null };
  const add = (tid, img, cells, x, y) => { const t = { id: tid, img, x, y, cells }; world.things.push(t); return t; };
  const rect = (x0, y0, x1, y1) => { const c = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.push([x, y]); return c; };
  for (const o of room.objs) {
    const { x, y } = o, cx = x * 16 + 8, by = (y + 1) * 16, one = [[x, y]];
    switch (o.k) {
      case 'tree': add('c_tree', room.zone === 'cave' ? 'cave/tree' : 'cave/tree_snow', one, cx, by); break;
      case 'cliff': case 'cliff2': case 'cliff3': case 'pillar': case 'pillar2': case 'pillar3': case 'pillar4': add('c_cliff', 'cave/' + o.k, one, cx, by); break;
      case 'stalag': add('c_stalag', 'cave/stalag', one, cx, by); break;
      case 'hut': add('c_hut', 'cave/hut', rect(x - 4, y - 1, x + 3, y), x * 16, by); break;
      case 'shop': add('c_shop', 'cave/shop', rect(x - 2, y - 1, x + 2, y), cx, by); break;
      case 'kpanel': add('c_kpanel', 'cave/kpanel', one, cx, by); break;
      case 'icedoor': if (!cv.iceMelted) add('c_icedoor', 'cave/icedoor_v', rect(x, y, x, y + 5), cx, (y + 6) * 16); break;
      case 'gate': if (!cv.iceDone) add('c_gate', 'cave/gate', rect(x, y, x + 3, y + 1), (x + 2) * 16, (y + 2) * 16); break;
      case 'door': if (!cv.doorOpen) add('c_door', 'cave/door', rect(x, y, x + 1, y + 3), (x + 1) * 16, (y + 4) * 16); break;
      case 'gap': if (!cv.bridge) add('c_gap', null, rect(x, y, x + 1, y + 4), (x + 1) * 16, (y + 5) * 16); break;
      case 'sign': add('c_sign', 'cave/sign', one, cx, by).text = o.text; break;
      case 'save': add('c_save', 'cave/save_0', one, cx, by); break;
      case 'bird': add('c_bird', 'cave/bird', one, cx, by); break;
      case 'oldman': world.npcs.oldman = actor('civ', cx, by - 6); break;
      case 'hole': if (fresh) rs.holes.push({ x: cx, y: by - 6 }); break;
      case 'rabbit': if (fresh) rs.rabbit = { x: cx, y: by - 6, vx: 0, vy: 0, t: 0, caught: false }; break;
      default: if (fresh) rs.items.push({ kind: o.k, x: cx, y: by - 6, got: false });   // orb, heal, vheal, feather, lighter, healitem, plank
    }
  }
  if (cv.bridge) paintBridge(mc);
  cv.ice = null; cv.mole = null; cv.kshow = null;
  world.player = actor('hero', tx * 16 + 8, ty * 16 + 12); world.player.dir = dir || 'down';
  world.mapCv = mc;
  if (room.road) {   // 2.5D climb: its own map copy where everything beside the slope is plain rock, so nothing else mixes in
    const r = room.road, rc = document.createElement('canvas'); rc.width = mc.width; rc.height = mc.height; const r2 = rc.getContext('2d');
    r2.fillStyle = '#1e1830'; r2.fillRect(0, 0, rc.width, rc.height);
    const cx0 = (r.cols[0] + MX) * 16, cw = (r.cols[1] - r.cols[0] + 1) * 16; r2.drawImage(mc, cx0, 0, cw, mc.height, cx0, 0, cw, mc.height);
    let s2 = 3; const rn = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
    for (let y = -MY; y < MH + MY; y++) for (let x = -MX; x < MW + MX; x++) if (x < r.cols[0] || x > r.cols[1]) {
      const X = (x + MX) * 16, Y = (y + MY) * 16; r2.fillStyle = '#1e1830'; r2.fillRect(X, Y, 16, 16);
      for (let i = 0; i < 5; i++) { r2.fillStyle = i % 2 ? '#2a2240' : '#15111f'; r2.fillRect(X + Math.floor(rn() * 16), Y + Math.floor(rn() * 16), 2, 1); }
    }
    r2.fillStyle = '#1e1830'; r2.fillRect(0, 0, rc.width, MY * 16 + r.top);
    Object.assign(world, { road: true, roadCv: rc, roadY0: r.y0, roadTop: r.top, roadX: r.x, roadXs: r.xs, roadDay: true, roadEase: r.ease, roadZoom: r.zoom || 1 });
  }
  fieldBgm(room.bgm);
}
function paintBridge(mc) {   // repaired bridge: plank tiles over the gap
  const c = mc.getContext('2d');
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (MAP[y][x] === 'g') { zoneForce = 'snow'; caveTile(c, (x + MX) * 16, (y + MY) * 16, 'b', x, y, Math.random); zoneForce = null; }
}
// field music: snow mountain / snowy cave (user's tracks), crossfaded by room
function fieldBgm(path) {
  if (!path) return;
  const u = path + '?v=' + BUILD; if (BGM.src.endsWith(u) && !BGM.paused) return;
  setBgm(path); BGM.currentTime = 0; bgmFading = false; BGM.volume = bgmVol(); BGM.play().catch(() => {});
}
async function goRoom(id, tx, ty, dir) {
  world.canMove = false; await fadeTo(1, 0.3);
  buildRoom(id, tx, ty, dir); updateWorld();
  await fadeTo(0, 0.3); world.canMove = true;
}
const CAVE_ITEM = { orb: 'cave/orb', heal: 'cave/heal', vheal: 'cave/herb', feather: 'cave/feather', lighter: 'cave/lighter', healitem: 'cave/healitem', plank: 'cave/plank' };
// house interior: its own small map. Its door leads to room 1 (outside).
const HOUSE_MAP = [
  '################',
  '#VVVVVVVVVVVVVV#',
  '#WWWWWWWWWWWWWW#',
  '#..............#',
  '#.....rrrr...ll#',
  '#.....rrrr..lll#',
  '#.....rrrr..lll#',
  '#..........llll#',
  '#..........llll#',
  '#..............#',
  '#..............#',
  '#######e########',
];
function buildHouse(px, py, dir) {
  caveArt();
  MAP = HOUSE_MAP; MW = MAP[0].length; MH = MAP.length;
  Object.assign(world, { things: [], npcs: {}, followers: [], trail: [], triggers: [], inv: false, road: false, roadCv: null, roadXs: null, extra: [], cave: null, house: true, room: null });
  const mc = document.createElement('canvas'); mc.width = (MW + MX * 2) * 16; mc.height = (MH + MY * 2) * 16;
  const m = mc.getContext('2d'); m.fillStyle = '#000'; m.fillRect(0, 0, mc.width, mc.height);
  let seed = 4; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  zoneForce = 'in'; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) caveTile(m, (x + MX) * 16, (y + MY) * 16, MAP[y][x], x, y, rnd); zoneForce = null;
  world.things.push({ id: 'c_shelf', img: 'cave/shelf', x: 1 * 16 + 8, y: 4 * 16, cells: [[1, 3]] });
  world.things.push({ id: 'c_bed', img: 'cave/bed', x: 14 * 16, y: 5 * 16, cells: [[13, 4], [14, 4]] });
  world.player = actor('hero', px, py); world.player.dir = dir;
  world.mapCv = mc;
  fieldBgm('bgm/snow_mountain.mp3');
}
async function goHouse(px, py, dir) {
  world.canMove = false; sfx('select'); await fadeTo(1, 0.3);
  buildHouse(px, py, dir); updateWorld(); await fadeTo(0, 0.3); world.canMove = true;
}
function houseUpdate() {
  const p = world.player; if (!p || !world.canMove || world.busy) return;
  if (cell(Math.floor(p.x / 16), Math.floor((p.y - 3) / 16)) === 'e') runEvent(() => goRoom('out', 20, 14, 'down'));
}
async function enterCave() {   // from the test room: a fresh Part 0 run, starting inside the house (red "시작")
  world.canMove = false; sfx('select'); await fadeTo(1, 0.4);
  caveSave = newCaveState(); flags.fruit = 0; flags.herb = 0; flags.pc = 'hero';
  buildHouse(10 * 16 + 8, 7 * 16 + 10, 'down'); updateWorld();
  await fadeTo(0, 0.4); world.canMove = true;
}
const inRect = (p, [x0, y0, x1, y1]) => p.x >= x0 * 16 && p.x < (x1 + 1) * 16 && p.y - 3 >= y0 * 16 && p.y - 3 < (y1 + 1) * 16;
const removeThing = id => { world.things = world.things.filter(t => t.id !== id); };
function caveUpdate() {
  const p = world.player, cv = world.cave, room = world.room; if (!p || !room) return;
  const rs = cv.rooms[world.roomId];
  cv.t += dt; cv.flash = Math.max(0, cv.flash - dt);
  if (cv.kshow && (cv.kshow.t -= dt) <= 0) cv.kshow = null;
  const sv = world.things.find(t => t.id === 'c_save'); if (sv) sv.img = cv.t % 0.8 < 0.4 ? 'cave/save_0' : 'cave/save_1';
  // rabbit: wanders, runs from you when close (faster than walking, slower than running: hold X)
  const rb = rs.rabbit;
  if (rb && !rb.caught) {
    const dx = rb.x - p.x, dy = rb.y - p.y, d = Math.hypot(dx, dy), bx = room.rabbitBox;
    if (d < 60) { rb.vx = dx / d * 78; rb.vy = dy / d * 78; }
    else if ((rb.t -= dt) <= 0) { rb.t = 0.8 + Math.random() * 1.2; const a = Math.random() * 6.28, s = Math.random() < .4 ? 0 : 26; rb.vx = Math.cos(a) * s; rb.vy = Math.sin(a) * s; }
    const nx = rb.x + rb.vx * dt, ny = rb.y + rb.vy * dt, inD = (x, y) => x > bx[0] * 16 && x < bx[2] * 16 && y > bx[1] * 16 && y < bx[3] * 16;
    if (!blocked(nx, rb.y) && inD(nx, rb.y)) rb.x = nx; else rb.vx *= -0.5;
    if (!blocked(rb.x, ny) && inD(rb.x, ny)) rb.y = ny; else rb.vy *= -0.5;
    if (world.canMove && !world.busy && Math.hypot(rb.x - p.x, rb.y - p.y) < 10) { rb.caught = true; flags.fruit = (flags.fruit || 0) + 1; runEvent(async () => { sfx('select'); await say(null, '토끼를 붙잡았다! 토끼가 품에서 열매를 떨어뜨리고 도망갔다.'); await say(null, '열매를 주웠다. (가방에 넣었다)'); closeDlg(); }); return; }
  }
  // whack-a-mole (nerfed): 3 hits; moles stay up long and often pop out of the hole nearest to you
  const ml = cv.mole;
  if (ml) {
    ml.t += dt; ml.c -= dt;
    if (ml.c <= 0) {
      if (ml.at >= 0) { ml.at = -1; ml.c = 0.3; }
      else {
        let near = 0, bd = 1e9; rs.holes.forEach((h, i) => { const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < bd) { bd = d; near = i; } });
        ml.at = Math.random() < 0.6 ? near : Math.floor(Math.random() * rs.holes.length); ml.c = 2.4;
      }
    }
    if (ml.hits >= 3) { cv.mole = null; cv.key = true; runEvent(async () => { sfx('win'); await say(null, '두더지가 항복하듯 무언가를 내밀었다.'); await say(null, '녹슨 열쇠를 얻었다.'); closeDlg(); }); return; }
    if (ml.t > 60) { cv.mole = null; runEvent(async () => { await say(null, '두더지들이 땅속 깊이 숨어 버렸다. (구멍을 조사하면 다시)'); closeDlg(); }); return; }
  }
  if (!world.canMove || world.busy) return;
  const tx = Math.floor(p.x / 16), ty = Math.floor((p.y - 3) / 16), here = cell(tx, ty);
  for (const l of room.links) if (tx >= l.r[0] && tx <= l.r[2] && ty >= l.r[1] && ty <= l.r[3]) {
    if (l.to === 'city') { runEvent(caveExit); return; }
    const at = l.at; runEvent(() => goRoom(l.to, at[0], at[1], l.dir)); return;
  }
  for (const k of rs.items) if (!k.got && !k.gone && Math.hypot(k.x - p.x, k.y - p.y) < 10) { k.got = true; runEvent(() => caveGet(k)); return; }
  const vh = rs.items.find(k => k.kind === 'vheal');
  if (here === '~' && vh && !vh.got && !vh.gone) { vh.gone = true; sfx('glitch'); runEvent(async () => { await say(null, '길에서 벗어나자, 저 끝에서 빛나던 것이 사라졌다.'); closeDlg(); }); return; }
  // icicle cave: icicles start as soon as you walk in and never stop while inside; 8 s without a hit opens the gate (once)
  if (room.ice) {
    const ICE_T = 8, inside = inRect(p, room.ice);
    if (inside && !cv.ice) cv.ice = { t: 0, next: 0.6, drops: [] };
    if (!inside && cv.ice) cv.ice = null;
    const ic = cv.ice;
    if (ic) {
      const [x0, y0, x1, y1] = room.ice;
      ic.t += dt; ic.next -= dt;
      if (ic.next <= 0) {
        ic.next = Math.max(0.28, 0.55 - Math.min(ic.t, 10) * 0.025);
        const lead = p.walking ? 24 : 0, [vx, vy] = dirVec(p.dir);
        const x = Math.max(x0 * 16 + 6, Math.min((x1 + 1) * 16 - 6, p.x + (Math.random() - .5) * 60 + vx * lead));
        const y = Math.max(y0 * 16 + 8, Math.min((y1 + 1) * 16, p.y + (Math.random() - .5) * 44 + vy * lead));
        ic.drops.push({ x, y, w: 0.85, hit: 0 });
      }
      for (const d of ic.drops) {
        if (d.w > 0) { d.w -= dt; if (d.w <= 0) { sfx('hit'); if (Math.hypot(d.x - p.x, d.y - p.y) < 9) { const h = pcHP(); h.hp = Math.max(1, h.hp - 5); cv.flash = 0.3; sfx('hurt'); if (!cv.iceDone) { ic.t = 0; ic.reset = 1.2; } } } }
        else d.hit += dt;
      }
      ic.drops = ic.drops.filter(d => d.w > 0 || d.hit < 0.3);
      if (ic.reset) ic.reset = Math.max(0, ic.reset - dt);
      if (!cv.iceDone && ic.t >= ICE_T) { cv.iceDone = true; removeThing('c_gate'); runEvent(async () => { sfx('win'); await say(null, '아래쪽 창살이 덜컹 하고 올라갔다. (고드름은 계속 떨어진다)'); closeDlg(); }); return; }
    }
  }
}
async function caveGet(k) {
  const cv = world.cave;
  if (k.kind === 'orb') { cv.orbs++; sfx('win'); await say(null, `구슬 조각을 주웠다. (${cv.orbs}/6)`); }
  else if (k.kind === 'heal') { const h = pcHP(), n = Math.min(8, h.max - h.hp); h.hp += n; sfx('heal'); await say(null, `발밑의 빛이 몸에 스며든다. (HP +${n})`); }
  else if (k.kind === 'vheal') { flags.herb = (flags.herb || 0) + 1; sfx('select'); await say(null, '끝까지 길을 따라왔다. 약초를 주웠다. (가방에 넣었다)'); }
  else if (k.kind === 'feather') { cv.feather = true; sfx('select'); await say(null, '햇빛 아래 떨어져 있던 깃털을 주웠다.'); }
  else if (k.kind === 'lighter') { cv.lighter = true; sfx('select'); await say(null, '라이터를 주웠다. 불을 켜자 주변이 조금 보인다.'); }
  else if (k.kind === 'healitem') { flags.coffee++; sfx('select'); await say(null, `캔커피를 주웠다. (가방에 넣었다 · x${flags.coffee})`); }
  else if (k.kind === 'plank') { cv.planks++; sfx('select'); await say(null, `다리에 쓸 수 있을 것 같은 나무판을 주웠다. (${cv.planks}/2)`); }
  closeDlg();
}
// Z near a mole hole. Returns true if it handled the press.
function caveInteract(px, py) {
  const cv = world.cave; if (!cv || !world.room) return false;
  const rs = cv.rooms[world.roomId], near = rs.holes.findIndex(h => Math.hypot(h.x - px, h.y - py) < 28);
  if (near < 0) return false;
  const ml = cv.mole;
  if (!ml) {
    if (cv.key) { runEvent(async () => { await say(null, '빈 구멍이다. 두더지들은 조용하다.'); closeDlg(); }); return true; }
    runEvent(async () => { await say(null, '구멍 안에서 무언가 꿈틀거린다. 튀어나오면 가까이 가서 Z! (3번)'); closeDlg(); cv.mole = { t: 0, c: 0.6, at: -1, hits: 0 }; });
    return true;
  }
  if (ml.at === near) { ml.hits++; ml.at = -1; ml.c = 0.5; sfx('hit'); cv.bonk = { x: rs.holes[near].x, y: rs.holes[near].y, t: 0.3 }; }
  else sfx('blipLow');
  return true;
}
async function caveTalk(id) {
  const cv = world.cave, t = world.things.find(q => q.id === id);
  const S = async (...L) => { for (const l of L) await say(null, l); };
  if (id === 'c_tree') await S(t.img === 'cave/tree_snow' ? '눈을 뒤집어쓴 나무다.' : '나무다.');
  else if (id === 'c_cliff') await S('차가운 바위벽이다.');
  else if (id === 'c_stalag') await S('뾰족하게 솟은 돌기둥이다.');
  else if (id === 'c_hut') { closeDlg(); return goHouse(7 * 16 + 8, 10 * 16 + 10, 'up'); }
  else if (id === 'c_shelf') await S('선반이다. 낡은 병과 책이 놓여 있다.');
  else if (id === 'c_bed') await S('작은 침대다. 창으로 햇빛이 들어온다.');
  else if (id === 'c_shop') await S('오두막 상점이다. 아무도 없다… 옆의 노인이 주인인 것 같다.');
  else if (id === 'oldman') { await say('노인', '……'); await S('노인은 눈을 감고 있다. 자는 걸까?'); await say('노인', '…물건은 아직 들어오지 않았다네. (상점 준비 중)'); }
  else if (id === 'c_kpanel') {
    sfx('select'); await S('키스트록스 장치다. 손을 대자 글쇠가 빛난다.'); closeDlg();
    cv.kshow = { t: 4.8, seq: ['d', 'w', 'd'] }; return;
  }
  else if (id === 'c_icedoor') {
    if (!cv.lighter) await S('얼어붙은 문이다. 손이 달라붙을 만큼 차갑다.');
    else { await S('라이터 불을 가까이 댔다.'); closeDlg(); const d = world.things.find(q => q.id === 'c_icedoor'); for (let i = 0; i < 10; i++) { d.y += 2; sfx(i % 3 ? 'blipLow' : 'hit'); await wait(0.08); } cv.iceMelted = true; removeThing('c_icedoor'); await S('얼음이 녹아내리고 길이 열렸다.'); }
  }
  else if (id === 'c_gate') await S('창살이 내려와 있다. 고드름을 버텨내면 열릴 것 같다.');
  else if (id === 'c_door') {
    if (!cv.key) await S('잠긴 문이다. 열쇠 구멍이 녹슬어 있다.');
    else { sfx('select'); await S('열쇠로 문을 열었다.'); cv.doorOpen = true; removeThing('c_door'); }
  }
  else if (id === 'c_gap') {
    if (cv.planks < 2) await S('다리 가운데가 끊어져 있다. 건너갈 수 없다.', `나무판이 있으면 고칠 수 있을 것 같다. (${cv.planks}/2)`);
    else { await S('나무판 두 장을 끊어진 곳에 걸쳤다.'); closeDlg(); sfx('hit'); await wait(0.2); sfx('hit'); cv.bridge = true; cv.planks = 0; removeThing('c_gap'); paintBridge(world.mapCv); sfx('win'); await S('다리를 건널 수 있게 됐다.'); }
  }
  else if (id === 'c_sign') await S(...t.text);
  else if (id === 'c_save') { const h = pcHP(); h.hp = h.max; sfx('heal'); await S('빛나는 별이다. 몸이 가벼워졌다. (HP 회복 · 세이브는 아직 없음)'); }
  else if (id === 'c_bird') {
    if (cv.fed) await say('새', '짹! 짹짹!');
    else if (!(flags.fruit > 0)) { await say('새', '짹… (배가 고파 보인다)'); }
    else { cv.fed = true; flags.fruit--; await S('열매를 내밀자 새가 콕콕 쪼아 먹었다.'); const h = pcHP(); h.hp = h.max; sfx('heal'); await S('새가 기쁘게 노래한다. 듣고 있으니 힘이 난다. (HP 회복)'); }
  }
  closeDlg();
}
async function caveExit() {
  await say(null, '다리를 건너자 바람이 바뀌었다. 이 길을 따라가면 도시다.');
  const c = await choose(['도시로 (테스트룸으로)', '더 둘러본다'], 1); closeDlg();
  if (c === 0) { await fadeTo(1, 0.5); bgmStop(0.5); backToTestRoom(); await fadeTo(0, 0.4); }
  else { world.player.x -= 16; world.player.dir = 'left'; }
}
function backToTestRoom() {
  buildWorld(false, TEST_MAP); const d = world.things.find(t => t.id === 'cavedoor');
  world.player.skin = 'hero'; world.player.dir = 'down';
  if (d) { world.player.x = d.x; world.player.y = d.y + 12; }
  updateWorld(); world.canMove = true;
}
function drawCaveUnder(cx, cy) {
  const cv = world.cave, rs = cv.rooms[world.roomId], T = cv.t, put = (n, x, y, s = Z) => sprW(n, x * Z - cx, y * Z - cy + 3, s);
  for (const h of rs.holes) put('cave/hole', h.x, h.y + 4);
  if (cv.mole && cv.mole.at >= 0) { const h = rs.holes[cv.mole.at]; put('cave/mole', h.x, h.y + 2); }
  if (cv.bonk && (cv.bonk.t -= dt) > 0) { wctx.fillStyle = '#fff'; wctx.font = 'bold 20px monospace'; wctx.fillText('★', cv.bonk.x * Z - cx - 8, cv.bonk.y * Z - cy - 20); }
  if (rs.rabbit && !rs.rabbit.caught) { const r = rs.rabbit, hop = Math.hypot(r.vx, r.vy) > 1 && T % 0.3 < 0.15; put(hop ? 'cave/rabbit_1' : 'cave/rabbit_0', r.x, r.y - (hop ? 2 : 0)); }
  if (cv.ice) for (const d of cv.ice.drops) {   // shadow grows, then the icicle lands
    const k = d.w > 0 ? 1 - d.w / 0.85 : 1;
    wctx.fillStyle = `rgba(0,0,0,${0.25 + k * 0.35})`; wctx.beginPath(); wctx.ellipse(d.x * Z - cx, d.y * Z - cy + 4, 4 + k * 10, 2 + k * 5, 0, 0, 6.29); wctx.fill();
  }
}
function drawCaveOver(cx, cy) {
  const cv = world.cave, p = world.player, T = cv.t, room = world.room;
  if (room.ice) { const [x0, y0, x1] = room.ice; for (let x = x0; x <= x1; x++) sprW('cave/icicle', (x * 16 + 8) * Z - cx, y0 * 16 * Z - cy + 8 + (x % 3) * 6, Z * (0.6 + (x % 2) * 0.3)); }
  if (cv.ice) for (const d of cv.ice.drops) {
    if (d.w > 0 && d.w < 0.45) { const fall = 1 - d.w / 0.45; sprW('cave/icicle', d.x * Z - cx, (d.y - 90 * (1 - fall)) * Z - cy, Z); }
    if (d.w <= 0) { wctx.fillStyle = '#e8fbff'; for (let i = 0; i < 5; i++) wctx.fillRect(d.x * Z - cx + Math.cos(i * 1.3) * d.hit * 60, d.y * Z - cy - d.hit * 30 + i * 3, 4, 4); }
  }
  // black room: dark unless lit; the keystroke panel always glows
  if (p && room.dark && inRect(p, room.dark)) {
    const x = p.x * Z - cx, y = (p.y - 8) * Z - cy, r = cv.lighter ? 150 : 46;
    const g = wctx.createRadialGradient(x, y, r * 0.35, x, y, r); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.97)');
    wctx.fillStyle = g; wctx.fillRect(0, 0, WV, HV);
    const kp = world.things.find(t => t.id === 'c_kpanel'); if (kp) { wctx.globalAlpha = 0.6 + Math.sin(T * 4) * 0.3; sprW(kp.img, kp.x * Z - cx, kp.y * Z - cy + 3, Z); wctx.globalAlpha = 1; }
  }
  if (room.zone !== 'cave') { wctx.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const sp = 18 + (i % 5) * 7, fx_ = (i * 137.5 + Math.sin(T * 0.8 + i) * 14 + T * 8) % WV, fy = (i * 71.3 + T * sp) % HV; wctx.globalAlpha = 0.5 + (i % 3) * 0.2; const sz = i % 4 ? 2 : 4; wctx.fillRect(Math.floor((fx_ + WV) % WV / 2) * 2, Math.floor(fy / 2) * 2, sz, sz); } wctx.globalAlpha = 1; }
  if (cv.flash > 0) { wctx.fillStyle = `rgba(255,40,80,${cv.flash})`; wctx.fillRect(0, 0, WV, HV); }
  const h = pcHP();
  ctx.fillStyle = 'rgba(10,8,16,.55)'; ctx.fillRect(2, 2, 70, 30);
  text(`구슬 ${cv.orbs}/6`, 6, 4, C.lilac);
  text(`HP ${h.hp}/${h.max}`, 6, 18, C.soft);
  if (cv.kshow) { const i = Math.floor((4.8 - cv.kshow.t) / 0.8) % cv.kshow.seq.length; sprMid('ui/wasd_' + cv.kshow.seq[i], 160, 50); text('가야 하는 방향', 160, 86, C.lilac, 'center'); }
  if (cv.ice) { sprMid('ui/wasd_' + wasdKey(), 160, 196); if (!cv.iceDone || cv.ice.reset) text(cv.ice.reset ? '맞았다! 처음부터' : `고드름 피하기  ${Math.max(0, 8 - cv.ice.t).toFixed(1)}`, 160, 8, cv.ice.reset ? '#ff5a78' : C.lilac, 'center'); }
  if (cv.mole) text(`두더지 ${cv.mole.hits}/3`, 160, 8, C.lilac, 'center');
}
// soft ground shadows under everything standing on the map (people, trees, cliffs, houses): adds depth
function drawShadows(cx, cy) {
  const snow = world.room && world.room.zone !== 'cave';
  wctx.fillStyle = snow ? 'rgba(50,60,110,.25)' : 'rgba(0,0,0,.32)';
  for (const it of worldItems()) {
    const im = IMG[it.n]; if (!im || !im.width) continue;
    const s = sprScale(it.n), w = Math.min(im.width * s * 0.42, 120 * Z), h = Math.max(4, w * 0.32);
    wctx.beginPath(); wctx.ellipse(it.x * Z - cx + w * 0.12, it.y * Z - cy + 2, w, h, 0, 0, 6.29); wctx.fill();
  }
}
function solidCell(cx, cy) {
  const c = cell(cx, cy);
  if (c === '#' || c === 'W' || c === 'V' || c === ' ' || c === 'c') return true;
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
      const len = Math.hypot(mx, my), sp = (Hd('no') ? 112 : 72) * (world.cave || world.house ? 1.7 : 1) / Z * dt;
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
  if (world.cave) caveUpdate(); else if (world.house) houseUpdate();
  world.followers.forEach((f, i) => {
    const s = world.trail[world.trail.length - 1 - 18 * (i + 1)];
    if (!s) { f.walking = false; return; }
    f.walking = Math.hypot(f.x - s.x, f.y - s.y) > 0.01; f.x = s.x; f.y = s.y; f.dir = s.dir;
  });
  const all = [p, ...world.followers, ...Object.values(world.npcs)];
  for (const a of all) if (a) a.t = a.walking ? a.t + dt * 8 : 0;
  if (scene === 'world') {
    const mw = MW * 16 * Z, mh = MH * 16 * Z;
    world.cam[0] = Math.round(mw > WV ? Math.max(0, Math.min(mw - WV, p.x * Z - WV / 2)) : (mw - WV) / 2);
    world.cam[1] = Math.round(mh > HV ? Math.max(world.road ? -HV * 0.4 : 0, Math.min(mh - HV, p.y * Z - HV / 2 - 16)) : (mh - HV) / 2);   // road map: room above the top for the city
  }
}
async function runEvent(fn) { world.busy = true; await fn(); world.busy = false; }
function interact() {
  const p = world.player, [vx, vy] = dirVec(p.dir);
  const px = p.x + vx * 11, py = p.y - 3 + vy * 11, cx = Math.floor(px / 16), cy = Math.floor(py / 16);
  if (world.cave && caveInteract(px, py)) return;
  for (const t of world.things) if (t.cells.some(([a, b]) => a === cx && b === cy)) return runEvent(() => onInteract(t.id));
  for (const [k, n] of Object.entries(world.npcs)) if (n && Math.hypot(n.x - px, n.y - py) < 16) return runEvent(() => onInteract(k));
  for (const f of world.followers) if (Math.hypot(f.x - px, f.y - py) < 11) return runEvent(() => onInteract('party_' + f.id));
}
async function walk(a, tx, ty, speed = 48) {
  face(a, tx - a.x, ty - a.y); a.walking = true;
  while (Math.hypot(a.x - tx, a.y - ty) > 0.5) {
    const d = Math.hypot(tx - a.x, ty - a.y), s = Math.min(d, speed / Z * dt);
    a.x += (tx - a.x) / d * s; a.y += (ty - a.y) / d * s; a.t += dt * 8;
    await frame();
  }
  a.x = tx; a.y = ty; a.walking = false;
}
const CYC = [1, 0, 2, 0];
function actorSprite(a) { return a.over ? 'chars/' + a.over : `chars/${a.skin || a.id}_${a.dir}_${a.walking ? CYC[Math.floor(a.t) % 4] : 0}`; }
// world layer: its own canvas (#wl, VZ x the game canvas) under the game canvas, so the map shows more
// and people look smaller while UI/dialogue stay on the 320x240 canvas above it
const wl = document.getElementById('wl'), wctx = wl ? wl.getContext('2d') : ctx;
if (wl) { wl.width = WV; wl.height = HV; }
wctx.imageSmoothingEnabled = false;
let wlUsed = false;
const sprW = (n, x, y, s = 1) => { const im = IMG[n]; if (im && im.width) wctx.drawImage(im, Math.round(x - im.width * s / 2), Math.round(y - im.height * s), Math.round(im.width * s) || 1, Math.round(im.height * s) || 1); };
const sprScale = n => n.startsWith('chars/anomaly') ? 2 : n.startsWith('chars/') ? 1 : Z;   // map objects scale with the world; people 1x; anomalies 2x
function worldItems() {
  const items = [];
  for (const t of world.things) if (t.img) items.push({ y: t.y, n: t.img, x: t.x });
  for (const a of [world.player, ...world.followers, ...Object.values(world.npcs), ...(world.extra || [])]) if (a) items.push({ y: a.y, n: actorSprite(a), x: a.x });
  if (world.cave && world.room) for (const k of world.cave.rooms[world.roomId].items) if (!k.got && !k.gone) items.push({ y: k.y + 2, n: CAVE_ITEM[k.kind], x: k.x });   // pickups
  return items.sort((a, b) => a.y - b.y);
}
function drawWorld() {
  wlUsed = true; wctx.fillStyle = '#000'; wctx.fillRect(0, 0, WV, HV);
  if (onRoad()) { drawRoad(Math.max(1e-4, roadTilt())); if (world.cave) drawCaveOver(...world.cam); return; }
  const [cx, cy] = world.cam;
  wctx.drawImage(world.mapCv, -cx - MX * 16 * Z, -cy - MY * 16 * Z, world.mapCv.width * Z, world.mapCv.height * Z);
  if (world.cave || world.house) drawShadows(cx, cy);
  if (world.cave) drawCaveUnder(cx, cy);
  for (const it of worldItems()) sprW(it.n, it.x * Z - cx, it.y * Z - cy + 3, sprScale(it.n));
  if (world.cave) drawCaveOver(cx, cy);
}
// 0 = normal top-down, 1 = full uphill perspective: eases in over the first 4 tiles past the room's wall,
// then the slope levels off over the last 5 tiles and the view settles back to top-down at the city's edge
// on the uphill road: below its start row, and (cave map) inside the slope's columns
function onRoad() {
  const p = world.player; if (!world.road || !p || p.y >= world.roadY0 + 8) return false;
  return !world.roadXs || (p.x >= world.roadXs[0] && p.x <= world.roadXs[1]);
}
function roadTilt() {
  const p = world.player; if (!world.road || !p) return 0;
  const ss = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const [e0, e1] = world.roadEase || [64, 80];
  return ss((world.roadY0 + 8 - p.y) / e0) * ss((p.y - (world.roadTop || 0) - 12) / e1);
}
// city skyline backdrop (built once, pixel scale 1, drawn VZ x)
let cityCv = null;
function cityArt() {
  if (cityCv) return cityCv;
  const w = 360, h = 96; cityCv = document.createElement('canvas'); cityCv.width = w; cityCv.height = h;
  const c = cityCv.getContext('2d'); let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const layer = (base, hmin, hmax, body, edge, lit) => {
    let x = -4;
    while (x < w) {
      const bw = 8 + Math.floor(r() * 22), dist = Math.abs(x + bw / 2 - w / 2) / (w / 2), bh = Math.floor(hmin + r() * (hmax - hmin) * (1 - dist * .55));
      const top = h - bh; c.fillStyle = body; c.fillRect(x, top, bw, bh);
      c.fillStyle = edge; c.fillRect(x, top, bw, 1); c.fillRect(x, top, 1, bh);
      if (r() < .3) { c.fillStyle = body; const aw = 1 + Math.floor(r() * 2), ah = 3 + Math.floor(r() * 8); c.fillRect(x + Math.floor(bw / 2), top - ah, aw, ah); }   // antenna
      if (r() < .25) { c.fillStyle = body; c.fillRect(x + 2, top - 3, bw - 4, 3); c.fillStyle = edge; c.fillRect(x + 2, top - 3, bw - 4, 1); }   // stepped roof
      for (let wy = top + 3; wy < h - 2; wy += 3) for (let wx = x + 2; wx < x + bw - 2; wx += 3) if (r() < lit) { c.fillStyle = r() < .8 ? '#d9b8ff' : '#ffd27a'; c.globalAlpha = .45 + r() * .55; c.fillRect(wx, wy, 1, 1); c.globalAlpha = 1; }
      x += bw + (r() < .3 ? 1 : 0) - (r() < .2 ? 2 : 0);
    }
  };
  layer(0, 30, 70, '#1c1529', '#3a2c55', .10);   // far row
  layer(0, 14, 44, '#110c1a', '#4a3670', .16);   // near row
  return cityCv;
}
function drawRoad(k) {
  const p = world.player, cam = world.cam;
  const Xc = (cam[0] + WV / 2) / Z, Yp = p.y;
  const pyTop = p.y * Z - cam[1], py = pyTop + (HV * 0.80 - pyTop) * k;           // player feet row on screen
  // optional zoom toward the player as the view tilts (user: hide what's beyond the corridor's walls)
  const zm = 1 + ((world.roadZoom || 1) - 1) * k, zx = (world.roadX || p.x) * Z - cam[0];
  wctx.save(); wctx.translate(zx, py); wctx.scale(zm, zm); wctx.translate(-zx, -py);
  // looking UP a slope: the slope's vanishing line sits near the top of the screen; the hill's crest (map top, y=0)
  // cuts the road off, and the city stands behind the crest
  const inv = k / (py + HV * 0.02), hy = py - 1 / inv;
  const zp = (py - hy) / Z, Cc = (py - hy) * (py - hy) / Z;
  const top = world.roadTop || 0, zc = zp + Yp - top, crest = hy + Cc / zc;                                        // crest row on screen
  const rise = Math.max(0, Math.min(1, (world.roadY0 - Yp) / (world.roadY0 - top - 24)));   // 0 at the room, 1 at the top
  const mc = world.roadCv || world.mapCv;
  if (crest > 0) {   // sky + city above the crest
    const g = wctx.createLinearGradient(0, 0, 0, crest); g.addColorStop(0, world.roadDay ? '#5a6c98' : '#05030a'); g.addColorStop(1, world.roadDay ? '#f0dcc4' : '#3b2556');
    wctx.fillStyle = g; wctx.fillRect(0, 0, WV, Math.ceil(crest));
    let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    if (!world.roadDay) wctx.fillStyle = '#cbb8ee'; if (!world.roadDay) for (let i = 0; i < 40; i++) { const sx = r() * WV, sy = r() * crest * .7; if (Math.sin(performance.now() / 600 + i) > -.6) wctx.fillRect(Math.floor(sx / 2) * 2, Math.floor(sy / 2) * 2, 2, 2); }
    const ca = cityArt(), sc = VZ * (1 + rise * 0.4), cw = ca.width * sc, ch = ca.height * sc;
    const shown = ch * (0.04 + 0.96 * rise * rise * (3 - 2 * rise)), cx0 = WV / 2 - cw / 2 - (p.x - world.roadX) * 0.25 * Z;
    wctx.save(); wctx.beginPath(); wctx.rect(0, 0, WV, crest); wctx.clip();
    wctx.drawImage(ca, Math.round(cx0), Math.round(crest - shown), Math.round(cw), Math.round(ch));
    const gl = wctx.createLinearGradient(0, crest - 60, 0, crest); gl.addColorStop(0, 'rgba(59,37,86,0)'); gl.addColorStop(1, 'rgba(59,37,86,0.5)');
    wctx.fillStyle = gl; wctx.fillRect(0, crest - 60, WV, 60);   // haze behind the crest
    wctx.restore();
  }
  for (let sy = Math.max(0, Math.floor(crest)); sy < HV; sy++) {   // ground: one map row per screen row (mode-7 style), up to the crest
    const d = sy - hy, z = Cc / d, wy = Yp - (z - zp), s = Z * d / (py - hy);
    const ry = Math.floor(wy + MY * 16); if (ry < (MY + top / 16) * 16 || ry >= mc.height) continue;
    const sw = WV / s, sx = Xc - WV / 2 / s + MX * 16;
    wctx.drawImage(mc, sx, ry, sw, 1, 0, sy, WV, 1);
  }
  if (crest > -40) { wctx.fillStyle = 'rgba(217,184,255,0.25)'; wctx.fillRect(0, Math.floor(crest), WV, 2); }   // faint rim light on the crest
  for (const it of worldItems()) {   // sprites: placed and scaled by depth
    const z = zp + (Yp - it.y); if (z <= 1 || it.y < top) continue;
    const sy = hy + Cc / z, rel = (sy - hy) / (py - hy);
    if (sy > HV + 200) continue;
    sprW(it.n, WV / 2 + (it.x - Xc) * Z * rel, sy + 3 * rel, sprScale(it.n) * rel);
  }
  wctx.restore();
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
// user's anomaly animation: idle sequence [frame, seconds]; dodge = [melt frame, end frame, x fix so the head lands on the dodge spot]
const AN_SEQ = [['1519', .5], ['1521', .35], ['1518', .25], ['1521', .3], ['1519', .55],
  ['1528', .06], ['1530', .05], ['1529', .06], ['1528', .05], ['1530', .07], ['1529', .06], ['1519', .45], ['1526', .1], ['1529', .05], ['1526', .08], ['1519', .45], ['1521', .35], ['1519', .4]];
// per-sprite animation: idle sequence, frames drawn with the glitch slicer, dodge = [melt frame, end frame, x fix]
const ANIMS = {
  'battle/an_': { seq: AN_SEQ, glitch: new Set(['1528', '1529', '1530', '1526']),
    dodge: { a: ['1538', '1539', 15], d: ['1540', '1541', -22], w: ['1521', '1518', 0], s: ['1538', '1538', 0] } },
  'battle/boss1_': { seq: [['0', .55], ['1', .5], ['0', .45], ['g0', .06], ['g1', .05], ['g0', .05], ['1', .6], ['0', .5], ['g1', .07], ['0', .4], ['1', .5]],
    glitch: new Set(['g0', 'g1']), dodge: { a: ['g0', '1', 0], d: ['g1', '1', 0], w: ['g0', '0', 0], s: ['g1', '0', 0] }, scale: 1 },   // boss art v4 (boss_art4.py) is person-sized: draw 1x
};
ANIMS['battle/an_'].len = AN_SEQ.reduce((a, f) => a + f[1], 0);
ANIMS['battle/boss1_'].len = ANIMS['battle/boss1_'].seq.reduce((a, f) => a + f[1], 0);
function animIdle(A, t) { t %= A.len; for (const [f, d] of A.seq) { if (t < d) return f; t -= d; } return A.seq[0][0]; }
const hrand = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
// glitch slicer: draws the sprite in 2px bands, each band pushed sideways; plus a faint offset double
function sprGlitch(n, x, y, s, amt) {
  const im = IMG[n]; if (!im || !im.width) return;
  const w = im.width, h = im.height, x0 = Math.round(x - w * s / 2), y0 = Math.round(y - h * s), tick = Math.floor(performance.now() / 45), a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * 0.3; ctx.drawImage(im, x0 + (hrand(tick, 9) < .5 ? -2 : 2) * s, y0, w * s, h * s); ctx.globalAlpha = a0;
  for (let r = 0; r < h; r += 2) {
    const q = hrand(tick, r); let off = q < .55 ? 0 : Math.round((hrand(r, tick) - .5) * 2 * amt);
    if (q > .93) off *= 3;   // an occasional big tear
    ctx.drawImage(im, 0, r, w, Math.min(2, h - r), x0 + off * s, y0 + r * s, w * s, Math.min(2, h - r) * s);
  }
}
let anDir = '', anDirT = 0;
const DODGE = { w: [0, -34], a: [-46, 0], d: [46, 0], s: [0, 26] };  // enemy dodge offsets (S = enemy ducks down, player attack only)
const pressedAtk = () => { for (const k of ['up', 'left', 'down', 'right']) if (P(k)) return DIRK[k]; return null; };   // player attack: S counts
function member(id) {
  if (id === 'hero') return { id, name: '???', hp: HPS.hero.hp, max: HPS.hero.max, atk: 10, col: '#5a7fd0', bar: '#4f7fd9', barLost: '#1e2a4a', acts: ['살펴보기', '말 걸기'], fx: 70, fy: 126, flash: 0 };
  return id === 'ext'
    ? { id, name: '행인', hp: 34, max: 34, atk: 8, col: '#c8b27a', bar: '#d9b25a', barLost: '#4a3a18', acts: ['소리치기', '응원하기'], fx: 40, fy: 150, flash: 0 }
    : { id: 'unk', name: '???', hp: 40, max: 40, atk: 10, col: '#7d93cc', bar: '#4fb3a9', barLost: '#1e4542', acts: ['살펴보기', '말 걸기'], fx: 70, fy: 126, flash: 0 };
}
// battle music (user's track), looped while a battle is on
const BGM = new Audio('bgm/first_battle.mp3?v=' + BUILD); BGM.loop = true; BGM.preload = 'auto';
function setBgm(path) { const u = path + '?v=' + BUILD; if (!BGM.src.endsWith(u)) BGM.src = u; }   // boss draft has its own track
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
  setBgm(setup.bgm || 'bgm/first_battle.mp3');
  BGM.currentTime = 0; bgmFading = false; BGM.volume = bgmVol(); BGM.play().catch(() => {});
  while (true) {
    Object.assign(B, { on: true, setup, party: (pcId() === 'hero' ? ['hero'] : ['unk', 'ext']).map(member), enemyHp: setup.hp, enemyMax: setup.hp, turn: 0, slow: 1, weak: false, buff: 1,
      text: '', buttons: null, list: null, pops: [], shake: 0, enemyAlpha: 1, enemyFlash: 0, enemyOff: [0, 0],
      phase: 'menu', entry: 0, rr: null, ghosts: [], keyUI: null, aims: null, hero: null, bar: null, dodgeUI: false, booms: [], fx: [], boxOff: 150, panOff: 80, talk: false, press: false, escaping: false, hits: 0, saidLow: false, say: null });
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
    { const h = HPS[B.party[0].id]; h.hp = Math.max(1, Math.min(h.max, B.party[0].hp)); }   // carry the hero's HP out of the battle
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
async function winSeq() {
  const s = B.setup;
  if (s.lastLine) { B.text = ''; await enemySay(s.lastLine); }
  sfx('glitch');
  for (let t = 0; t < 1.2; t += dt) { B.enemyAlpha = 1 - t / 1.2; await frame(); }
  B.enemyAlpha = 0;
  await bsay(null, `${s.name}의 움직임이 멈췄다.`);
  return 'win';
}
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
        return await winSeq();
      }
    }
    // enemy turn
    B.phase = 'menu';
    const low = s.lowLine && B.enemyHp < B.enemyMax * 0.35 && !B.saidLow;
    if (low) B.saidLow = true;
    B.text = '';
    if (low) await enemySay(s.lowLine); else if (B.turn < s.lines.length) await enemySay(s.lines[B.turn]);   // each line once, no repeats
    if (s.boss) await bossAttack(); else await enemyAttack();
    if (B.enemyHp <= 0) return await winSeq();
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
      const opts = sel === 1 ? (B.setup.patterns ? B.setup.patterns.map(q => q.label) : m.acts) : (flags.coffee > 0 ? [`캔커피 x${flags.coffee}`] : []);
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
  const s = B.setup;
  if (s.patterns) { const q = s.patterns[a]; B.forcePat = q.id; await bsay(null, `[테스트] 다음 턴, 보스가 「${q.label}」 패턴을 쓴다.`); return; }
  const act = m.acts[a];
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
  const buff = m === B.party[0] ? B.buff : 1;
  const dmg = Math.max(1, Math.round(m.atk * (0.7 + (1 - rt / 0.5) * 1.3) * buff + Math.floor(Math.random() * 3)));
  B.enemyOff = DODGE[real];
  B.enemyHp -= dmg; sfx('slash');
  pop(String(dmg), 252 + DODGE[real][0], 58 + DODGE[real][1], rt < 0.15 ? '#ffe14f' : '#fff');
  await playFx(m.id === 'ext' ? 'burst' : 'slash', 252 + B.enemyOff[0], 98 + B.enemyOff[1]);   // wait for the whole effect
  B.enemyOff = [0, 0];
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
  // guide: the first time the passerby explains it; afterwards only a small PRESS cue by the bar
  if (first) {
    B.talk = true;
    await bsay('행인', '저 조준점들 기억했지? 바가 보라색 칸에 들어올 때 피할 방향(W·A·D)을 눌러! 안 누르면 제자리야.');
    await bsay('행인', 'S는 운에 맡기는 가드야. 마지막엔 스페이스바로 확정해야 피한 게 인정돼!');
    B.text = ''; B.talk = false; await wait(0.35);
  } else B.text = '';
  B.press = !first;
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
  B.text = ''; B.spaceOnly = true;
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
    // S guard roll first, so the effect on the hero's spot can match it: 20% dodge, 50% half damage, 20% fail, 10% backfire (+20%)
    const hit = attacks[i].includes(B.hero.pos), gr = hit && guard ? Math.random() : -1;
    const fxFor = p => p !== B.hero.pos || gr < 0 ? 'punch' : gr < 0.2 ? 'punch' : gr < 0.7 ? 'guard' : gr < 0.9 ? 'punch' : 'backfire';
    const fxDone = Promise.all(attacks[i].map(p => { const [sx, sy] = SPOT[p]; return playFx(fxFor(p), HERO_C[0] + sx, HERO_C[1] + sy - 28); })); sfx('hit');
    if (hit) {
      if (!guard) hurtHero(1);
      else {
        const r = gr, [sx, sy] = SPOT.c;
        if (r < 0.2) { sfx('select'); pop('회피!', HERO_C[0] + sx - 46, HERO_C[1] + sy - 48, '#b8f0ff'); }
        else if (r < 0.7) { hurtHero(0.5); pop('가드', HERO_C[0] + sx - 46, HERO_C[1] + sy - 48, '#d9b8ff'); }
        else if (r < 0.9) { hurtHero(1); pop('실패', HERO_C[0] + sx - 46, HERO_C[1] + sy - 48, '#aaa'); }
        else { hurtHero(1.2); pop('역효과!', HERO_C[0] + sx - 46, HERO_C[1] + sy - 48, '#ff5a78'); }
      }
    }
    B.hero.guard = false;
    B.aims = null;
    await Promise.all([fxDone, wait(0.35 / spd)]);   // next attack only after the punch effect has finished
    B.hero.pos = 'c';
    await wait(0.18);
    if (B.party[0].hp <= 0) break;
  }
  B.text = ''; B.dodgeUI = false; B.inputs = null; B.inputCur = -1;
  B.hero = null; B.phase = 'menu';
}
// ---------------- boss draft 1 (test room): patterns picked with 「행동」, otherwise random
const BOSS1 = { name: '보스 초안1', hp: 150, atk: 7, sprite: 'battle/boss1_', bgm: 'bgm/boss_draft.mp3', tutorial: false, canExit: true, boss: true,
  flavor: ['보스 초안1이 앞을 막아섰다. (「행동」으로 다음 패턴을 고를 수 있다)', '보스 초안1이 다음 수를 고르고 있다.'], lines: [],
  patterns: [{ id: 'rain', label: '실시간 낙하' }, { id: 'roulette', label: '러시안룰렛' }, { id: 'heart', label: '심박 동기화' }, { id: 'laser', label: '레이저 스윕' },
    { id: 'glyph', label: '글자 탄막' }, { id: 'delete', label: '삭제 진행' }, { id: 'gaze', label: '눈 마주치기' }, { id: 'shell', label: '야바위' }, { id: 'random', label: '랜덤' }] };
// ---------------- boss draft 2 (test room 'R'): 2.5D patterns; sprite = the old anomaly art battle/enemy_0/1
const BOSS2 = { name: '보스 초안2', hp: 150, atk: 7, sprite: 'battle/enemy_', bgm: 'bgm/boss_draft.mp3', tutorial: false, canExit: true, boss: true,
  flavor: ['보스 초안2가 지평선 쪽을 가리킨다. (「행동」으로 다음 패턴을 고를 수 있다)', '보스 초안2가 멀어졌다 가까워졌다 한다.'], lines: [],
  patterns: [{ id: 'run', label: '지평선 질주' }, { id: 'random', label: '랜덤' }] };
// pattern: the battle tilts into a 2.5D road (mode-7 floor) and ??? runs toward the boss on the horizon.
// 3 lanes: A/D switch lane, W jumps. Shards block one lane, error blocks fill two lanes (take the gap),
// error popups span the whole road low (jump them). Speed rises over the run; the view tilts back at the end.
const RUN_Y = 178;   // runner's feet row in the 2.5D view (above the peeking party boxes)
async function runAttack() {
  B.phase = 'enemy'; B.hits = 0; B.hero = { pos: 'c', flash: 0 }; B.dodgeUI = false;
  const R = B.run = { k: 0, lane: 0, lx: 0, jump: -1, scroll: 0, obs: [], t: 0, hitT: 0 };
  sfx('glitch');
  for (let t = 0; t < 0.8; t += dt) { R.k = (t / 0.8) ** 2 * (3 - 2 * t / 0.8); await frame(); }   // tilt in
  R.k = 1;
  pop('A·D 차선 이동 · W 점프', 160, 120, '#d9b8ff');
  const dur = 10, spdMul = (B.escaping ? 1.4 : 1) / (B.slow < 1 ? 1.25 : 1);
  let next = 0.9, last = null;
  while (R.t < dur || R.obs.length) {
    R.t += dt;
    const spd = (5 + R.t * 0.35) * spdMul;   // world units per second (player sits at distance 0, horizon spawn at 14)
    R.scroll += spd * dt;
    if (P('left') && R.lane > -1) { R.lane--; sfx('move'); }
    if (P('right') && R.lane < 1) { R.lane++; sfx('move'); }
    if (P('up') && R.jump < 0) { R.jump = 0; tone(500, 900, 0.08, 0.05); }
    if (R.jump >= 0) { R.jump += dt; if (R.jump > 0.55) R.jump = -1; }
    R.lx += (R.lane * 56 - R.lx) * Math.min(1, dt * 16);
    if (R.t < dur - 1.2 && R.t >= next) {
      const r = Math.random(), lanes = [-1, 0, 1];
      let o;
      if (r < 0.45 || R.t < 2) o = { type: 'shard', lanes: [lanes[Math.floor(Math.random() * 3)]] };
      else if (r < 0.75) { const gap = lanes[Math.floor(Math.random() * 3)]; o = { type: 'block', lanes: lanes.filter(l => l !== gap) }; }
      else o = { type: 'window', lanes };
      if (last && last.type === 'window' && o.type === 'window') o = { type: 'shard', lanes: [R.lane] };
      o.u = 14; o.hit = false; R.obs.push(o); last = o;
      next = R.t + (0.95 - Math.min(0.4, R.t * 0.04)) * (o.type === 'window' ? 1.25 : 1) / spdMul;
      sfx('move');
    }
    for (let i = R.obs.length - 1; i >= 0; i--) {
      const o = R.obs[i], was = o.u; o.u -= spd * dt;
      if (was > 0 && o.u <= 0 && !o.hit) {   // reaches the runner
        const air = R.jump >= 0 && R.jump > 0.08 && R.jump < 0.47, lane = Math.round(R.lx / 56);
        const hit = o.type === 'window' ? !air : o.lanes.includes(lane) && !(air && o.type === 'block');
        if (hit) { o.hit = true; hurtHero(0.7); B.flashW = 0.04; playFx('shatter', 160 + R.lx * 0.65, RUN_Y - 10); sfx('glitch'); }
      }
      if (o.u < -1.2) R.obs.splice(i, 1);
    }
    if (B.party[0].hp <= 0) break;
    await frame();
  }
  await wait(0.3);
  for (let t = 0; t < 0.7; t += dt) { R.k = 1 - (t / 0.7) ** 2; await frame(); }   // tilt back
  B.run = null; B.text = ''; B.hero = null; B.phase = 'menu';
}
function drawRun() {
  const R = B.run; if (!R) return;
  const T = performance.now() / 1000, e = R.k;
  const PY0 = RUN_Y, hy = -260 + (64 + 260) * e, K = PY0 - hy;   // horizon row eases down from above the screen; player at depth 1
  ctx.globalAlpha = Math.min(1, e * 1.6);
  // sky: dark with a magenta glow on the horizon
  const g = ctx.createLinearGradient(0, Math.min(0, hy - 120), 0, hy); g.addColorStop(0, '#07040c'); g.addColorStop(1, '#3a1840');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(0, Math.ceil(hy)));
  // floor rows (mode-7): road with 3 lanes, scrolling checker bands
  for (let y = Math.max(0, Math.floor(hy) + 1); y < H; y++) {
    const d = y - hy, z = K / d, sc = 1 / z, band = Math.floor((z - 1 + R.scroll) * 1.5) & 1;
    const fog = Math.max(0, 1 - d / 70);
    ctx.fillStyle = '#05030a'; ctx.fillRect(0, y, W, 1);
    const hw = 84 * sc, cx = 160 - R.lx * 0.35 * sc;   // camera follows the lane a little
    ctx.fillStyle = band ? '#2a2040' : '#221a35'; ctx.fillRect(Math.round(cx - hw), y, Math.round(hw * 2), 1);
    ctx.fillStyle = '#b06cff'; ctx.fillRect(Math.round(cx - hw), y, Math.max(1, Math.round(2 * sc)), 1); ctx.fillRect(Math.round(cx + hw - Math.max(1, 2 * sc)), y, Math.max(1, Math.round(2 * sc)), 1);
    if (band) { ctx.fillStyle = '#4a3a6e'; for (const lx of [-28, 28]) ctx.fillRect(Math.round(cx + lx * sc), y, 1, 1); }
    if (fog > 0) { ctx.fillStyle = `rgba(58,24,64,${fog})`; ctx.fillRect(0, y, W, 1); }
  }
  if (hy > -2) { ctx.fillStyle = '#ff5ad0'; ctx.fillRect(0, Math.round(hy), W, 1); }
  // boss far away on the horizon
  if (hy > 0) {
    const f = 'battle/enemy_' + (Math.floor(T * 3) % 2);
    if (hrand(Math.floor(T * 20), 5) < 0.08) sprGlitch(f, 160 - R.lx * 0.1, hy + 2, 1, 2); else sprFeet(f, 160 - R.lx * 0.1, hy + 2, 1);
  }
  const place = (u, lx) => { const z = 1 + u; if (z <= 0.05) return null; const sc = 1 / z, y = hy + K / z, cx = 160 - R.lx * 0.35 * sc; return { x: cx + lx * sc, y, sc }; };
  const drawObs = o => {
    for (const l of o.lanes) {
      const p = place(o.u, l * 56); if (!p || p.y > H + 60) continue;
      const a = Math.min(1, (14 - o.u) / 2); ctx.globalAlpha = a * Math.min(1, e * 1.6);
      const n = o.type === 'shard' ? 'battle/shard' : o.type === 'block' ? 'battle/bullet_block' : 'battle/bullet_window';
      const im = IMG[n]; if (!im || !im.width) continue;
      const s = (o.type === 'shard' ? 3.2 : o.type === 'block' ? 6 : 2.6) * p.sc, w = im.width * s, h = im.height * s;
      if (o.type === 'window') ctx.drawImage(im, Math.round(p.x - w / 2), Math.round(p.y - h - 4 * p.sc), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));   // low popup: jump over it
      else ctx.drawImage(im, Math.round(p.x - w / 2), Math.round(p.y - h), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    }
    ctx.globalAlpha = Math.min(1, e * 1.6);
  };
  const far = R.obs.filter(o => o.u > 0).sort((a, b) => b.u - a.u), near = R.obs.filter(o => o.u <= 0);
  far.forEach(drawObs);
  // runner (back view, running), shadow stays on the floor while jumping
  const jh = R.jump >= 0 ? Math.sin(Math.PI * R.jump / 0.55) * 34 : 0, px = 160 + R.lx - R.lx * 0.35;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(Math.round(px - 8 + jh / 8), PY0 - 2, Math.round(16 - jh / 4), 3);
  const step = R.jump >= 0 ? 1 : [1, 0, 2, 0][Math.floor(T * 12) % 4];
  if (!(B.hero && B.hero.flash > 0 && Math.floor(B.hero.flash * 20) % 2)) sprFeet('chars/unk_up_' + step, px, PY0 - jh, 1);
  near.forEach(drawObs);
  ctx.globalAlpha = 1;
}
async function bossAttack() {
  let id = window.__force || B.forcePat || 'random'; B.forcePat = null;   // window.__force = headless test hook
  if (id === 'random') { const ids = B.setup.patterns.map(q => q.id).filter(q => q !== 'random'); id = ids[Math.floor(Math.random() * ids.length)]; }
  const label = B.setup.patterns.find(q => q.id === id).label;
  B.text = `${B.setup.name} — 「${label}」`; sfx('encounter'); await wait(0.9); B.text = '';
  if (id === 'run') return runAttack();
  if (id === 'rain') return rainAttack();
  if (id === 'heart') return heartAttack();
  if (id === 'laser') return laserAttack();
  if (id === 'glyph') return glyphAttack();
  if (id === 'delete') return deleteAttack();
  if (id === 'gaze') return gazeAttack();
  if (id === 'shell') return shellAttack();
  return rouletteAttack();
}
// pattern: crosshairs rain down live for a few seconds; hold W/A/D to stand on that spot (let go = centre)
async function rainAttack() {
  B.phase = 'enemy'; B.hits = 0; B.hero = { pos: 'c', flash: 0 }; B.dodgeUI = true; B.spaceOnly = false; B.noSpace = true;
  const spd = (B.escaping ? 1.5 : 1) / (B.slow < 1 ? 1.3 : 1), dur = 6;
  await wait(0.5);
  pop('W·A·D 누르는 동안 그 자리로!', HERO_C[0], HERO_C[1] - 70, '#d9b8ff');
  let t = 0, next = 0.5; const drops = [], pool = ['c', 'w', 'a', 'd'];
  while (t < dur || drops.length) {
    t += dt;
    B.hero.pos = Hd('up') ? 'w' : Hd('left') ? 'a' : Hd('right') ? 'd' : 'c';
    if (t < dur && t >= next) {
      const k = t > dur / 2 && Math.random() < 0.35 ? 2 : 1;   // easier: one shard (sometimes two), long warning, more room
      drops.push({ spots: pool.slice().sort(() => Math.random() - 0.5).slice(0, k), at: t + 1.1 / spd, t0: t });
      next = t + (0.75 + Math.random() * 0.35) / spd; sfx('move');
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if (t < d.at) continue;
      d.spots.forEach(p => { const [sx, sy] = SPOT[p]; playFx('shatter', HERO_C[0] + sx, HERO_C[1] + sy - 6); }); sfx('hit'); sfx('glitch');
      if (d.spots.includes(B.hero.pos)) hurtHero(0.8);
      drops.splice(i, 1);
    }
    B.drops = drops.map(d => ({ spots: d.spots, k: Math.min(1, (t - d.t0) / (d.at - d.t0)) }));
    if (B.party[0].hp <= 0) break;
    await frame();
  }
  B.drops = null; await wait(0.5);
  B.text = ''; B.dodgeUI = false; B.noSpace = false; B.hero = null; B.phase = 'menu';
}
// pattern: russian roulette. 6-9 chambers, live rounds always fewer than half (rouletteLive), kept between uses (B.rr): a live shot ends the pattern and the
// next roulette picks up the same cylinder and turn. While both live rounds are still in, whoever holds the gun
// pulls twice in a row. A blank on yourself keeps the turn. An empty cylinder (or no live left) is reloaded.
// live rounds for n chambers: always fewer than half (6: 1-2, 7: 2-3, 8: 2-3, 9: 3-4)
function rouletteLive(n) { const hi = Math.ceil(n / 2) - 1, lo = Math.max(1, hi - 1); return lo + Math.floor(Math.random() * (hi - lo + 1)); }
async function rouletteAttack() {
  B.phase = 'roulette'; B.hits = 0;
  let fresh = false;
  if (!B.rr || B.rr.i >= B.rr.ch.length || !B.rr.ch.slice(B.rr.i).some(Boolean)) {
    const n = 6 + Math.floor(Math.random() * 4), l = rouletteLive(n), ch = Array(n).fill(0).fill(1, 0, l);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ch[i], ch[j]] = [ch[j], ch[i]]; }
    B.rr = { ch, i: 0, shown: [], turn: 'player' }; fresh = true;
  }
  const R = B.rr, N = R.ch.length;
  B.gun = { ch: R.ch, i: R.i, shown: R.shown, rot: fresh ? -N * 3 : R.i, hb: 0.3, bpm: 0.9, y: 200 };
  BGM.volume = bgmVol() * 0.25;   // music drops back so the heartbeat carries the tension
  for (let t = 0; t < 0.5; t += dt) { B.gun.y = 200 * (1 - t / 0.5) ** 3; await frame(); }   // the cylinder rises from below
  B.gun.y = 0; sfx('select');
  if (fresh) {
    await bsay(null, `보스 초안1이 리볼버를 꺼냈다. ${N}발 중 실탄 ${R.ch.filter(Boolean).length}발. 번갈아 방아쇠를 당긴다.`);
    // the cylinder spins (3 turns), ticking as each chamber passes the hammer, and slows to a stop
    { let last = Math.floor(B.gun.rot); for (let t = 0; t < 1.8; t += dt) { const k = t / 1.8; B.gun.rot = -N * 3 * (1 - k) ** 3; if (Math.floor(B.gun.rot) !== last) { last = Math.floor(B.gun.rot); tone(1800, 1500, 0.015, 0.05); } await frame(); } }
    B.gun.rot = 0; sfx('cancel');
  } else await bsay(null, `보스 초안1이 리볼버를 다시 꺼냈다. 실린더는 그대로다. (${R.turn === 'player' ? '???' : '보스'}의 차례)`);
  const hero = B.party[0];
  let ended = false;
  while (!ended && B.gun.i < N) {
    const liveLeft = R.ch.slice(B.gun.i).filter(Boolean).length;
    if (!liveLeft) break;
    // blanks all used up and both live rounds still in: the holder fires both at the other side, right away
    const both = liveLeft === 2 && R.ch.length - B.gun.i === 2, pulls = both ? 2 : 1, turn = R.turn;
    if (both) await bsay(null, `공포탄이 다 떨어졌다. 남은 건 실탄 2발. ${turn === 'player' ? hero.name : '보스 초안1'}이(가) 즉시 두 번 쏜다!`);
    let keep = false;
    for (let pi = 0; pi < pulls && !ended && B.gun.i < N; pi++) {
      const rest = R.ch.slice(B.gun.i), ll = rest.filter(Boolean).length;
      let atSelf;
      if (both) atSelf = false;
      else if (turn === 'player') {
        B.text = `[${hero.name}] 실탄 ${ll} / 남은 ${rest.length}발. 누구에게 쏠까?`; await wait(0.3);
        let c; do c = await chooseList(['보스에게 쏜다', '나에게 쏜다']); while (c < 0);
        atSelf = c === 1;
      } else {
        const pr = ll / rest.length;   // the boss counts the chambers too
        atSelf = pr < 0.5 ? Math.random() < 0.75 : false;
        B.text = atSelf ? '보스 초안1이 총구를 자기 머리에 댄다…' : `보스 초안1이 총구를 ${hero.name}에게 겨눈다…`;
        await wait(1);
      }
      const targetBoss = (turn === 'boss') === atSelf;
      B.gun.aim = targetBoss ? 'boss' : 'hero'; sfx('move');
      // tension: hammer cocks, the heartbeat speeds up while the finger tightens
      tone(900, 600, 0.04, 0.08); B.gun.bpm = 0.55; await wait(0.9);
      B.gun.bpm = 0.36; await wait(1.0);
      B.gun.bpm = 0.26; await wait(0.7 + Math.random() * 0.8);
      const live = R.ch[B.gun.i]; R.shown[B.gun.i] = live ? 'live' : 'blank'; B.gun.i++; R.i = B.gun.i;
      const mz = [160, 48 - 28 - 6];   // flash at the chamber under the hammer
      if (live) {
        B.shake = 0.45; B.flashW = 0.07; sfx('gunshot'); playFx('muzzle', mz[0], mz[1]);
        if (targetBoss) {
          const d = Math.round(B.enemyMax * 0.22); B.enemyHp -= d; pop(String(d), 252, 58, '#ffe14f');
          await playFx('gunhit', 252, 92);
          await bsay(null, `탕! 실탄이다. 보스 초안1에게 ${d}의 피해!`);
        } else {
          const d = Math.round(hero.max * 0.4); hero.hp = Math.max(0, hero.hp - d); hero.flash = 0.4; B.hits++;
          pop('-' + d, hero.fx, hero.fy - 64, '#ff5a78');
          await playFx('gunhit', hero.fx, hero.fy - 30);
          await bsay(null, `탕! 실탄이다. ${hero.name}에게 ${d}의 피해!`);
        }
        if (!both || pi === 1) ended = true; keep = false;   // a live round ends the pattern (both-live: after the second shot)
      } else {
        sfx('cancel'); B.gun.recoil = 0.15; pop('찰칵', targetBoss ? 252 : hero.fx, targetBoss ? 58 : hero.fy - 64, '#aaa');
        keep = atSelf;
        await bsay(null, atSelf && pi === pulls - 1 ? '찰칵. 공포탄이다. 한 번 더 쏠 수 있다.' : '찰칵. 공포탄이다.');
      }
      B.gun.aim = null; B.gun.bpm = 0.9;
      if (hero.hp <= 0 || B.enemyHp <= 0) { ended = true; break; }
      if (B.gun.i < N) { const from = B.gun.i - 1; for (let t = 0; t < 0.35; t += dt) { const k = t / 0.35; B.gun.rot = from + 1 - (1 - k) ** 2; await frame(); } B.gun.rot = B.gun.i; tone(1700, 1400, 0.02, 0.07); }
    }
    if (!keep) R.turn = turn === 'player' ? 'boss' : 'player';
  }
  if (!ended && hero.hp > 0 && B.enemyHp > 0) await bsay(null, '실린더가 비었다. 보스 초안1이 리볼버를 거둔다.');
  else if (hero.hp > 0 && B.enemyHp > 0) await bsay(null, '보스 초안1이 리볼버를 거둔다. 실린더는 다음을 위해 그대로 남았다.');
  for (let t = 0; t < 0.4; t += dt) { B.gun.y = 200 * (t / 0.4) ** 2; await frame(); }
  B.gun = null; B.text = ''; B.phase = 'menu'; BGM.volume = bgmVol();
}
// pattern: heartbeat sync. A ring closes in on the hero with every beat; press Space as it meets the
// white circle. Red glitchy rings are fake beats: don't press. Tempo rises as it goes.
async function heartAttack() {
  B.phase = 'enemy'; B.hits = 0; B.hero = { pos: 'c', flash: 0 }; B.dodgeUI = true; B.spaceOnly = true;
  const spd = (B.escaping ? 1.5 : 1) / (B.slow < 1 ? 1.3 : 1), n = 7;
  await wait(0.4);
  pop('링이 원에 닿을 때 SPACE! 빨간 건 가짜', HERO_C[0], HERO_C[1] - 70, '#d9b8ff'); await wait(0.9);
  for (let i = 0; i < n; i++) {
    const fake = i > 0 && Math.random() < 0.3, D = (0.95 - i * 0.05) / spd;
    const ring = { r: 64, fake, res: null }; B.ring = ring; sfx('heart');
    let t = 0; await frame();
    while (t < D + 0.12) {
      t += dt; ring.r = 64 - 52 * Math.min(1, t / D);   // reaches 12 (the circle) at t = D
      if (P('space') && !ring.res) {
        const good = Math.abs(t - D) < 0.16;
        ring.res = fake ? 'bad' : good ? 'ok' : 'bad';
        if (ring.res === 'ok') { sfx('select'); pop('OK', HERO_C[0], HERO_C[1] - 60, '#b8f0ff'); }
        else { hurtHero(fake ? 1.2 : 1); playFx('shatter', HERO_C[0], HERO_C[1] - 6); }
      }
      await frame();
    }
    if (!ring.res && !fake) { hurtHero(1); playFx('shatter', HERO_C[0], HERO_C[1] - 6); }
    if (!ring.res && fake) pop('참았다', HERO_C[0], HERO_C[1] - 60, '#d9b8ff');
    B.ring = null;
    await wait(0.25 / spd);
    if (B.party[0].hp <= 0) break;
  }
  await wait(0.4);
  B.text = ''; B.dodgeUI = false; B.spaceOnly = false; B.hero = null; B.phase = 'menu';
}
// pattern: shell game with save files. Three new-game files (user's file art) appear; the real one shimmers once.
// The boss's hand grabs them and shuffles; pick the real one. A fake one overwrites the save: either the boss's HP
// comes back or the party's HP is cut.
let shellBag = [];   // 3, 4 and 5 files each come up once per round of three, in random order
async function shellAttack() {
  B.phase = 'shell'; B.hits = 0;
  if (!shellBag.length) shellBag = [3, 4, 5].sort(() => Math.random() - 0.5);
  const N = window.__shellN || shellBag.pop(), gap = [42, 38, 34][N - 3], X = Array.from({ length: N }, (_, i) => Math.round(160 + (i - (N - 1) / 2) * gap)), Y = 70, real = Math.floor(Math.random() * N);
  const S = B.shell = { files: X.map((x, i) => ({ x, y: Y, a: 0, real: i === real, sh: 0 })), hand: null, shine: -1, shineF: 0, cur: -1, over: null };
  for (const f of S.files) { sfx('move'); for (let t = 0; t < 0.18; t += dt) { f.a = t / 0.18; await frame(); } f.a = 1; }
  B.text = `보스 초안1이 새 게임 파일 ${['세', '네', '다섯'][N - 3]} 개를 띄웠다. 진짜 파일을 잘 봐.`;
  await wait(0.6);
  // the real file shimmers once (user's file_click shimmer frames)
  S.shine = real; sfx('select');
  for (let k = 0; k < 6; k++) { S.shineF = k; await wait(0.09); }
  await wait(0.35); S.shine = -1;
  await wait(0.3);
  // the hand comes down and grabs them all
  B.text = '';
  S.hand = { y: -70, close: 0 };
  for (let t = 0; t < 0.5; t += dt) { S.hand.y = -70 + (Y - 62 + 70) * (1 - (1 - t / 0.5) ** 3); await frame(); }
  for (let t = 0; t < 0.22; t += dt) { S.hand.close = t / 0.22; await frame(); }
  S.hand.close = 1; sfx('hit'); B.shake = 0.12;
  for (const f of S.files) f.sh = 0.25;
  await wait(0.35);
  // shuffle: pairs swap along arcs, faster and faster
  const n = 7 + Math.floor(Math.random() * 3);
  for (let k = 0; k < n; k++) {
    const a = Math.floor(Math.random() * N); let b; do b = Math.floor(Math.random() * N); while (b === a);
    const fa = S.files.find(f => f.x === X[a]) || S.files[a], fb = S.files.find(f => f.x === X[b]) || S.files[b];
    const xa = fa.x, xb = fb.x, D = Math.max(0.16, 0.42 - k * 0.03);
    tone(500 + k * 40, 300, 0.05, 0.05);
    for (let t = 0; t < D; t += dt) {
      const e = t / D, ss = e * e * (3 - 2 * e), arc = Math.sin(e * Math.PI);
      fa.x = xa + (xb - xa) * ss; fa.y = Y - arc * 16; fb.x = xb + (xa - xb) * ss; fb.y = Y + arc * 10;
      await frame();
    }
    fa.x = xb; fb.x = xa; fa.y = fb.y = Y;
  }
  await wait(0.2);
  for (let t = 0; t < 0.2; t += dt) { S.hand.close = 1 - t / 0.2; await frame(); }
  for (let t = 0; t < 0.35; t += dt) { S.hand.y = Y - 62 - t / 0.35 * 120; await frame(); }
  S.hand = null;
  // pick
  const order = () => S.files.slice().sort((p, q) => p.x - q.x);
  S.cur = Math.floor(N / 2); B.text = '진짜 파일은 어느 쪽? (← → 선택, Z 결정)';
  await frame();
  while (true) {
    if (P('left')) { S.cur = (S.cur + N - 1) % N; sfx('move'); }
    if (P('right')) { S.cur = (S.cur + 1) % N; sfx('move'); }
    if (P('ok')) { sfx('select'); break; }
    await frame();
  }
  const pick = order()[S.cur]; S.cur = -1;
  const realF = S.files.find(f => f.real);
  S.shine = S.files.indexOf(realF);
  for (let k = 0; k < 6; k++) { S.shineF = k; await wait(0.08); }
  if (pick.real) {
    sfx('win'); B.text = '';
    await bsay(null, '진짜 파일을 지켜냈다! 덮어쓰기가 실패했다.');
  } else {
    // the fake file swells and writes over everything
    S.over = { f: pick, t: 0 }; sfx('glitch');
    for (let t = 0; t < 0.9; t += dt) { S.over.t = t / 0.9; if (Math.random() < dt * 12) sfx('glitch'); await frame(); }
    B.flashW = 0.06; S.over = null; S.shine = -1;
    if (Math.random() < 0.5) {
      const h = Math.round(B.enemyMax * 0.25); B.enemyHp = Math.min(B.enemyMax, B.enemyHp + h); sfx('heal');
      pop('+' + h, 252, 58, '#78e68c');
      await bsay(null, `가짜 파일이었다… 보스 초안1의 HP가 회복된 파일로 덮어씌워졌다! (+${h})`);
    } else {
      B.party.forEach(m => { if (m.hp > 0) { const d = Math.max(1, Math.round(m.hp * 0.35)); m.hp = Math.max(1, m.hp - d); m.flash = 0.4; pop('-' + d, m.fx, m.fy - 64, '#ff5a78'); } });
      B.hits++; sfx('hurt'); B.shake = 0.3;
      await bsay(null, '가짜 파일이었다… 아군의 HP가 깎인 파일로 덮어씌워졌다!');
    }
  }
  for (let t = 0; t < 0.3; t += dt) { for (const f of S.files) f.a = 1 - t / 0.3; await frame(); }
  B.shell = null; B.text = ''; B.phase = 'menu';
}
function drawShell() {
  const S = B.shell; if (!S) return;
  const T = performance.now() / 1000;
  S.files.forEach((f, i) => {
    if (f.sh > 0) f.sh -= dt;
    const jx = f.sh > 0 ? Math.round(Math.random() * 2 - 1) : 0, x = Math.round(f.x - 12 + jx), y = Math.round(f.y - 32);
    ctx.globalAlpha = f.a;
    if (S.shine === i) drawFrame('ui2/file_click', S.shineF, 25, x, y); else spr('ui2/menu_file', x, y);
    ctx.globalAlpha = 1;
  });
  if (S.cur >= 0) {   // cursor over the file being chosen
    const f = S.files.slice().sort((p, q) => p.x - q.x)[S.cur], bob = Math.floor(T * 4) % 2;
    const ty = Math.round(f.y - 44 - bob), fx = Math.round(f.x);
    for (let r = 0; r < 4; r++) rect(fx - 3 + r, ty + r, 7 - r * 2, 1, '#ffffff');   // small down-pointing marker
  }
  if (S.hand) {   // the boss's glitch hand: a palm at the top with a finger reaching down to each file
    const h = S.hand, py = Math.round(h.y), cx = 160;
    for (const f of S.files) {
      const fx = Math.round(f.x), tipY = Math.round(f.y - 36 - 6 * (1 - h.close));
      for (let k = 0; k <= 20; k++) { const e = k / 20, x = Math.round(cx + (fx - cx) * e), y = Math.round(py + 14 + (tipY - py - 14) * e); rect(x - 2, y, 5, 2, '#12091a'); rect(x - 3, y, 1, 2, '#8a5cd6'); rect(x + 3, y, 1, 2, '#8a5cd6'); }
      rect(fx - 4, tipY, 9, 3, '#8a5cd6'); rect(fx - 3, tipY + 1, 7, 1, '#12091a');
      if (h.close > 0.5) { rect(fx - 15, tipY + 3, 2, 9, '#8a5cd6'); rect(fx + 14, tipY + 3, 2, 9, '#8a5cd6'); }   // claws close around the file
    }
    rect(cx - 26, py - 6, 52, 22, '#8a5cd6'); rect(cx - 25, py - 5, 50, 20, '#12091a');
    rect(cx - 1, py + 4, 2, 2, '#faf8ff');   // the eye on its palm: the boss's own eye (one white dot on black)
    if (Math.floor(T * 10) % 3 === 0) rect(cx - 24 + Math.floor(Math.random() * 40), py + Math.floor(Math.random() * 16), 8, 1, '#50e6ff');
  }
  if (S.over) {   // overwrite: the fake file swells over the screen with static
    const k = S.over.t, f = S.over.f, w = 25 + k * 420, h = 32 + k * 520;
    ctx.globalAlpha = 0.85; ctx.drawImage(IMG['ui2/menu_file'], Math.round(f.x - w / 2), Math.round(f.y - 16 - h / 2), Math.round(w), Math.round(h)); ctx.globalAlpha = 1;
    for (let i = 0; i < 160 * k; i++) rect(Math.random() * W | 0, Math.random() * H | 0, 2 + (Math.random() * 6 | 0), 1, ['#ffffff', '#ff3d9a', '#8a5cd6'][i % 3]);
    text('덮어쓰는 중…', 160, 110, '#ffffff', 'center');
  }
}
// ---- shared helpers for the live (real-time) boss patterns
const livePos = () => Hd('up') ? 'w' : Hd('left') ? 'a' : Hd('right') ? 'd' : 'c';
async function liveStart(opt = {}) {
  B.phase = 'enemy'; B.hits = 0; B.hero = { pos: 'c', flash: 0 }; B.dodgeUI = !opt.noUI; B.spaceOnly = !!opt.spaceOnly; B.noSpace = !opt.spaceOnly;
  await wait(0.45);
  return (B.escaping ? 1.5 : 1) / (B.slow < 1 ? 1.3 : 1);
}
async function liveEnd() { await wait(0.45); B.text = ''; B.dodgeUI = false; B.spaceOnly = false; B.noSpace = false; B.hero = null; B.phase = 'menu'; }
const patHint = (s) => B.pops.push({ s, x: HERO_C[0], y: HERO_C[1] - 66, col: '#d9b8ff', t: 0, life: 1.8 });

// pattern: laser sweep. A thin flickering line warns where a beam will fire (row through the middle, the
// centre column, or one side column); when it fires, anyone on those spots is hit. Hold W/A/D to move.
async function laserAttack() {
  const spd = await liveStart(); patHint('선이 굵어지기 전에 피해!'); await wait(0.6);
  const kinds = [{ k: 'row', hit: ['a', 'c', 'd'] }, { k: 'col', hit: ['c', 'w'] }, { k: 'colA', hit: ['a'] }, { k: 'colD', hit: ['d'] }];
  for (let i = 0; i < 6; i++) {
    const L = kinds[Math.floor(Math.random() * (i < 2 ? 2 : 4))], warn = (i < 3 ? 1.0 : 0.8) / spd;
    B.beam = { k: L.k, on: 0, w: 0 }; sfx('move');
    for (let t = 0; t < warn; t += dt) { B.hero.pos = livePos(); B.beam.w = t / warn; await frame(); }
    B.beam.on = 1; sfx('slash'); tone(300, 80, 0.3, 0.08, 'sawtooth'); B.shake = 0.12;
    B.hero.pos = livePos(); if (L.hit.includes(B.hero.pos)) hurtHero(0.9);
    for (let t = 0; t < 0.28; t += dt) { B.hero.pos = livePos(); await frame(); }
    B.beam = null;
    for (let t = 0; t < 0.3 / spd; t += dt) { B.hero.pos = livePos(); await frame(); }
    if (B.party[0].hp <= 0) break;
  }
  await liveEnd();
}
// pattern: glyph barrage. Letters fly out of the boss toward the hero; press the same key (W/A/S/D) as each
// one crosses the line in front of the hero. A wrong key or a letter that gets through hurts.
async function glyphAttack() {
  const spd = await liveStart({ noUI: false }); patHint('선에 닿을 때 같은 키를!'); await wait(0.6);
  const n = 10, LINE = HERO_C[0] + 26, from = 236, L = ['w', 'a', 's', 'd'];
  B.glyphs = []; B.glyphLine = LINE;
  let spawned = 0, next = 0, t = 0;
  while (spawned < n || B.glyphs.length) {
    t += dt;
    if (spawned < n && t >= next) { B.glyphs.push({ k: L[Math.floor(Math.random() * 4)], x: from, red: false }); spawned++; next = t + (0.55 - spawned * 0.02) / spd; sfx('move'); }
    const v = 70 * spd * (1 + spawned * 0.03);
    for (const g of B.glyphs) g.x -= v * dt;
    const key = pressedAtk();
    if (key) {
      const g = B.glyphs.find(q => Math.abs(q.x - LINE) < 12);
      if (g && g.k === key) { B.glyphs.splice(B.glyphs.indexOf(g), 1); sfx('select'); playFx('shatter', LINE, HERO_C[1] - 22); }
      else if (g) { B.glyphs.splice(B.glyphs.indexOf(g), 1); hurtHero(0.8); }
    }
    for (let i = B.glyphs.length - 1; i >= 0; i--) if (B.glyphs[i].x < LINE - 14) { B.glyphs.splice(i, 1); hurtHero(0.8); }
    if (B.party[0].hp <= 0) break;
    await frame();
  }
  B.glyphs = null; B.glyphLine = 0;
  await liveEnd();
}
// pattern: deletion. A "deleting ???" progress window fills up; mash Space to push it back. If it reaches
// 100% the hero takes a heavy hit and the bar drops back to 40%. Survive until the timer runs out.
async function deleteAttack() {
  const spd = await liveStart({ spaceOnly: true }); patHint('SPACE 연타로 삭제를 막아!'); await wait(0.6);
  B.del = { p: 0.3, t: 0, dur: 7 };
  while (B.del.t < B.del.dur) {
    B.del.t += dt; B.del.p += dt * (0.32 + B.del.t * 0.035) * spd;
    if (P('space')) { B.del.p = Math.max(0, B.del.p - 0.052); tone(500 + B.del.p * 600, 400, 0.03, 0.04); }
    if (B.del.p >= 1) { B.del.p = 0.45; hurtHero(1.6); B.flashW = 0.05; playFx('shatter', HERO_C[0], HERO_C[1] - 6); sfx('glitch'); pop('삭제됨', HERO_C[0], HERO_C[1] - 60, '#ff5a78'); }
    if (B.party[0].hp <= 0) break;
    await frame();
  }
  B.del = null;
  await liveEnd();
}
// pattern: don't meet its eye. The big eye opens and closes. While it is closed, shards drop (move away
// with W/A/D). While it is open you must not move at all: changing your spot while it watches hurts.
async function gazeAttack() {
  const spd = await liveStart(); patHint('눈이 뜨면 움직이지 마!'); await wait(0.6);
  const pool = ['c', 'w', 'a', 'd'];
  B.eye = { open: 0 };
  for (let cyc = 0; cyc < 4; cyc++) {
    // closed: one or two shards fall
    B.eye.open = 0;
    const drops = pool.slice().sort(() => Math.random() - 0.5).slice(0, cyc < 2 ? 1 : 2);
    const warn = 0.9 / spd;
    for (let t = 0; t < warn; t += dt) { B.hero.pos = livePos(); B.drops = [{ spots: drops, k: t / warn }]; await frame(); }
    B.drops = null; drops.forEach(p => { const [sx, sy] = SPOT[p]; playFx('shatter', HERO_C[0] + sx, HERO_C[1] + sy - 6); }); sfx('hit');
    B.hero.pos = livePos(); if (drops.includes(B.hero.pos)) hurtHero(0.8);
    await wait(0.25 / spd);
    // open: freeze
    sfx('glitch'); tone(120, 60, 0.5, 0.1, 'sawtooth');
    const hold = livePos(); let caught = false;
    for (let t = 0; t < (1.1 + Math.random() * 0.7) / spd; t += dt) {
      B.eye.open = Math.min(1, t / 0.15);
      const now = livePos();
      if (!caught && now !== hold) { caught = true; B.hero.pos = now; hurtHero(1.2); pop('들켰다!', HERO_C[0], HERO_C[1] - 60, '#ff5a78'); }
      if (!caught) B.hero.pos = hold; else B.hero.pos = now;
      await frame();
    }
    B.eye.open = 0; await wait(0.2);
    if (B.party[0].hp <= 0) break;
  }
  B.eye = null;
  await liveEnd();
}
function circlePx(cx, cy, r, col, step = 1, sq = 0.55) { const n = Math.max(12, Math.round(r * 6.3)); for (let i = 0; i < n; i += step) { const a = i / n * Math.PI * 2; rect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * sq), 2, 2, col); } }
function drawBossPat() {
  const T = performance.now() / 1000;
  if (B.beam) {
    const bm = B.beam, k = bm.k, on = bm.on, col = on ? '#ffffff' : (Math.floor(T * 16) % 2 ? '#ff3d9a' : '#8a5cd6');
    const th = on ? 12 : 1 + Math.floor(bm.w * 2), core = on ? '#ff3d9a' : col;
    const vx = k === 'col' ? HERO_C[0] : k === 'colA' ? HERO_C[0] + SPOT.a[0] : HERO_C[0] + SPOT.d[0];
    if (k === 'row') { const y = HERO_C[1] - 22; rect(0, y - (th >> 1), W, th, col); if (on) rect(0, y - 2, W, 4, core); }
    else { rect(vx - (th >> 1), 0, th, H, col); if (on) rect(vx - 2, 0, 4, H, core); }
  }
  if (B.glyphs) {
    const L = B.glyphLine; for (let y = HERO_C[1] - 50; y < HERO_C[1] + 4; y += 4) rect(L, y, 1, 2, '#d9b8ff');
    for (const g of B.glyphs) {
      const x = Math.round(g.x), y = HERO_C[1] - 30, near = Math.abs(g.x - L) < 12;
      rect(x - 7, y - 7, 14, 14, '#000'); lineBox(x - 7, y - 7, 14, 14, near ? '#ffffff' : '#ff3d9a');
      text(g.k.toUpperCase(), x, y - 5, near ? '#ffffff' : '#ff9ac8', 'center');
    }
  }
  if (B.del) {
    const x = 80, y = 2, w = 160, h = 40;
    rect(x, y, w, h, '#000'); lineBox(x, y, w, h, '#ffffff'); rect(x, y, w, 13, '#ffffff');
    text('삭제 중… ???', x + 4, y + 1, '#000');
    lineBox(x + 6, y + 18, w - 12, 10, '#ffffff');
    const f = Math.min(1, B.del.p); rect(x + 8, y + 20, Math.round((w - 16) * f), 6, f > 0.75 ? (Math.floor(T * 12) % 2 ? '#ff2a2a' : '#ff3d9a') : '#ff3d9a');
    text(`${Math.floor(f * 100)}%`, x + w - 6, y + 28, '#fff', 'right');
  }
  if (B.eye) {   // the boss's eye hangs over the field
    const o = B.eye.open, cx = 160, cy = 16, w = 30, h = Math.round(11 * o);
    if (o > 0) {
      ctx.globalAlpha = 0.25 * o; rect(0, 0, W, H, '#2a0010'); ctx.globalAlpha = 1;
      for (let y = -h; y <= h; y++) { const half = Math.round(w * Math.sqrt(1 - (y / Math.max(1, h)) ** 2)); rect(cx - half, cy + y, half * 2, 1, '#f5f0ff'); }
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36 && Math.abs(y) <= h) rect(cx + x, cy + y, 1, 1, x * x + y * y <= 9 ? '#12091a' : '#ff3d9a');
    } else { rect(cx - w, cy, w * 2, 2, '#8a5cd6'); for (let i = -3; i <= 3; i++) rect(cx + i * 9, cy + 2, 1, 3, '#8a5cd6'); }
  }
  if (B.drops) for (const d of B.drops) for (const p of d.spots) {   // shadow grows, shard falls into it
    const [sx, sy] = SPOT[p], gx = HERO_C[0] + sx, gy = HERO_C[1] + sy;
    ctx.globalAlpha = 0.25 + d.k * 0.5; circlePx(gx, gy - 2, 3 + d.k * 9, d.k > 0.75 ? '#ff3d9a' : '#8a5cd6', d.k > 0.75 ? 1 : 2); ctx.globalAlpha = 1;
    const im = IMG['battle/shard'], fy = gy - 120 + d.k * d.k * 112;
    ctx.drawImage(im, Math.round(gx - im.width), Math.round(fy - im.height * 2), im.width * 2, im.height * 2);
  }
  if (B.ring) {
    const T = performance.now() / 1000, R = B.ring, cx = HERO_C[0], cy = HERO_C[1] - 28;
    circlePx(cx, cy, 12, '#ffffff', 2, 1);
    const col = R.fake ? (Math.floor(T * 20) % 2 ? '#ff2a2a' : '#ff3d9a') : R.res === 'ok' ? '#b8f0ff' : '#d9b8ff';
    const jit = R.fake ? (Math.random() * 3 - 1.5) : 0;
    circlePx(cx + jit, cy, R.r, col, 1, 1); circlePx(cx + jit, cy, R.r + 2, col, 3, 1);
  }
}
function drawGun() {
  const G = B.gun; if (!G) return;
  // heartbeat: background thump that quickens as the trigger is pulled; red pulse at the screen edges
  G.hb -= dt; if (G.hb <= 0) { G.hb = G.bpm; sfx('heart', Math.min(190, G.bpm * 450)); B.pulse = 1; }
  if (B.pulse > 0) B.pulse = Math.max(0, B.pulse - dt * 2.2);
  ctx.globalAlpha = 0.35 + (0.9 - G.bpm) * 0.4; rect(0, 0, W, H, '#000'); ctx.globalAlpha = 1;   // the room darkens as tension rises
  for (let i = 0; i < 10; i++) { ctx.globalAlpha = (B.pulse || 0) * 0.32 * (1 - i / 10); lineBox(i * 2, i * 2, W - i * 4, H - i * 4, '#ff1a3a'); lineBox(i * 2 + 1, i * 2 + 1, W - i * 4 - 2, H - i * 4 - 2, '#ff1a3a'); }
  ctx.globalAlpha = 1;
  // revolver cylinder seen from behind (black with white lines), rises from below; the top chamber is under the hammer
  const beat = 1 + (B.pulse || 0) * 0.06, R = 28 * beat, cx = 160, cy = 48 + Math.round(G.y || 0);
  // chamber size follows the count: fills the face, neighbours ~3px apart, just inside the flutes
  const NC = G.ch.length, step = Math.PI * 2 / NC, sn = Math.sin(Math.PI / NC), ring = 24.5 / (1 + sn) * beat, cr = (24.5 / (1 + sn) * sn - 1.5) * beat, cb = Math.ceil(cr) + 1;
  for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) {
    const d = Math.hypot(x, y); if (d > R) continue;
    const ang = Math.atan2(y, x) + Math.PI / 2 - G.rot * step, flute = Math.abs(((ang / step) % 1 + 1) % 1 - 0.5) < 0.07 && d > R - 4;
    rect(cx + x, cy + y, 1, 1, d > R - 1.3 ? '#ffffff' : flute ? '#ffffff' : '#000000');
  }
  for (let k = 0; k < NC; k++) {
    const a = -Math.PI / 2 + (k - G.rot) * step, hx = cx + Math.cos(a) * ring, hy = cy + Math.sin(a) * ring, st = G.shown[k];
    const rc = !st ? '#ffffff' : st === 'live' ? '#ff2a2a' : '#4a4458';
    for (let y = -cb; y <= cb; y++) for (let x = -cb; x <= cb; x++) {
      const d = Math.hypot(x, y); if (d > cr) continue;
      rect(Math.round(hx + x), Math.round(hy + y), 1, 1, d > cr - 1.2 ? rc : '#000000');
    }
  }
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y); if (d <= 3) rect(cx + x, cy + y, 1, 1, d > 2 ? '#ffffff' : '#000000'); }
  // hammer marker over the top chamber
  rect(cx - 3, cy - R - 6, 7, 2, '#ffffff'); rect(cx - 2, cy - R - 4, 5, 1, '#ffffff'); rect(cx - 1, cy - R - 3, 3, 1, '#ffffff'); rect(cx, cy - R - 2, 1, 1, '#ffffff');
  const left = G.ch.slice(G.i);
  if (!G.y) text(`실탄 ${left.filter(Boolean).length}  공포탄 ${left.length - left.filter(Boolean).length}`, cx, cy + 33, '#fff', 'center');
}
function hurtHero(mult = 1) {
  // the hit lands on a random party member who is still standing
  const alive = B.party.filter(p => p.hp > 0), m = alive[Math.floor(Math.random() * alive.length)];
  const d = Math.max(1, Math.round((B.setup.atk * (B.weak ? 0.7 : 1) + Math.floor(Math.random() * 2)) * mult));
  m.hp = Math.max(0, m.hp - d); m.flash = 0.4; B.shake = 0.15; B.hits++; sfx('hurt');
  let [sx, sy] = SPOT[B.hero.pos];
  if (B.run) { sx = 10 + B.run.lx * 0.65; sy = RUN_Y - HERO_C[1] + 16; }   // 2.5D run: pop above the runner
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
      if (m !== B.party[0]) continue;   // companions fight (HP, commands) but aren't drawn
      const x = 160 + (m.fx - 160) * e, step = B.entry < 1 ? Math.floor(T * 10) % 2 + 1 : 0;
      ctx.globalAlpha = m.hp <= 0 ? 0.45 : 1;
      sprFeet(`chars/${m.id}_right_${step}`, x, m.fy, 1);
      ctx.globalAlpha = 1;
    }
  } else {
    const [hx, hy] = SPOT[B.hero.pos];
    if (B.hero.flash > 0) B.hero.flash -= dt;
    if (!(B.hero.flash > 0 && Math.floor(B.hero.flash * 20) % 2)) sprFeet('chars/unk_down_0', HERO_C[0] + hx, HERO_C[1] + hy, 1);
    if (B.aims) for (const p of B.aims) { const [sx, sy] = SPOT[p]; drawFrame('ui2/aim', Math.floor(T * 10) % 2, 18, HERO_C[0] + sx - 18, HERO_C[1] + sy - 46, 2); }
  }
  // enemy + afterimages
  if (B.enemyAlpha > 0) {
    const ES = B.setup.sprite || 'battle/an_';
    const A = ANIMS[ES];
    const SC = (A && A.scale) || 2;
    for (const gh of B.ghosts) { ctx.globalAlpha = gh.a; const [dx, dy] = DODGE[gh.d]; if (A) { const f = A.dodge[gh.d]; sprFeet(ES + f[1], 252 + dx + f[2], 126 + dy, SC); } else sprFeet(ES + '1', 252 + dx, 126 + dy, SC); }
    ctx.globalAlpha = B.enemyAlpha * (enemyTurn ? 0.35 : 1);
    if (A) {
      const o = B.enemyOff, d = Object.keys(DODGE).find(k => DODGE[k][0] === o[0] && DODGE[k][1] === o[1]) || '';
      if (d !== anDir) { anDir = d; anDirT = T; }
      let f = animIdle(A, T), cx = 0, melt = false;
      if (d) { const D = A.dodge[d]; if (T - anDirT < 0.12) { f = D[0]; melt = true; } else { f = D[1]; cx = D[2]; } }
      const tick = Math.floor(T * 20), micro = hrand(tick, 3) < 0.035;   // rare one-tick flicker on idle frames too
      if (A.glitch.has(f) || melt) sprGlitch(ES + f, 252 + o[0] + cx, 126 + o[1], SC, 3);
      else if (micro) sprGlitch(ES + f, 252 + o[0] + cx, 126 + o[1], SC, 1);
      else sprFeet(ES + f, 252 + o[0] + cx, 126 + o[1], SC);
    } else sprFeet(ES + (Math.floor(T * 3) % 2), 252 + B.enemyOff[0], 126 + B.enemyOff[1], SC);
    ctx.globalAlpha = 1;
    // enemy HP (user's bar art, 30x5): floats above the enemy while the cursor is on 공격
    const bt = B.buttons;
    if (bt && B.phase === 'menu' && bt.sel === 0 && B.enemyHp > 0) {
      const im0 = IMG[ES + (A ? A.seq[0][0] : '1')], eh = im0 && im0.height ? im0.height * SC : 56;
      const k = Math.max(0, Math.min(1, B.enemyHp / B.enemyMax)), bx = 252 + B.enemyOff[0] - 30;
      const by = Math.round(126 + B.enemyOff[1] - eh - 16 + Math.sin(T * 2.6) * 2.5);
      spr('ui2/enemy_hp', bx, by, 2);
      const lost = 28 - Math.round(28 * k);
      if (lost > 0) rect(bx + 2 + (28 - lost) * 2, by + 2, lost * 2, 6, '#1a0a1e');
    }
  }
  drawRun();
  drawBossPat();
  drawShell();
  drawFxList();
  drawGun();
  drawEnemySay();
  // exit door, top right
  const doorSel = B.buttons && B.buttons.sel === 3;
  drawC(doorSel ? icon('doorO', '#ffffff') : icon('doorC', '#ff2a1a'), 298, 6);
  // keystroke UI (attack: middle of the screen)
  if (B.keyUI && !B.keyUI.hero) {
    const k = B.keyUI;
    drawCMid(keys(k.k, k.col), k.x, k.y);
    if (k.bang) hiBang = true;   // drawn on the hi-res layer (see drawHi) so the 64px art stays crisp at 48px   // user's "!" burst (2 frames, 90 ms)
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
    if (B.press && Math.floor(performance.now() / 250) % 2 === 0) text('PRESS', x0 + w + 6, y - 3, '#fff');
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
    if (!B.noSpace) drawCMid(IMG[spaceSprite(performance.now(), Hd('space') || spaceAnim > 0)], cx, y + 23 + 17);   // top edge meets the ASD row
  }
  // bottom panel (user's art: black with a purple top line); party name boxes sit on that line
  // bottom panel: slides down out of sight while dodging, back up afterwards (and up from below when the battle starts)
  const dodging = B.phase === 'enemy' && !B.talk;
  B.panOff += ((dodging ? 80 : 0) - B.panOff) * Math.min(1, dt * 9);
  const PY = PANEL_Y + Math.round(B.panOff);
  ctx.drawImage(IMG['ui2/sel_panel'], 0, PY, W, 73);
  // party HP boxes: slide down while dodging so only name + HP peek out at the bottom, slide back up afterwards
  if (B.boxOff === undefined) B.boxOff = 0;
  B.boxOff += ((dodging ? 72 : 0) - B.boxOff) * Math.min(1, dt * 9);
  if (B.phase === 'menu' || B.phase === 'enemy' || B.phase === 'roulette' || B.phase === 'shell') {
    B.party.forEach((m, i) => {
      const bx = i === 0 ? 24 : 168, by = PANEL_Y + 2 - 34 + Math.round(B.boxOff);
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
      const on = b === bt.sel, x = x0 + b * 18, y = PANEL_Y + 2 - 34 + 17 + Math.round(B.boxOff);
      const col = on ? (bt.chosen ? '#ffffff' : AXE_PULSE[Math.floor(bt.t / 0.1) % 14]) : '#1c5c63';
      drawC(icon(BTN[b], col), x, y);
      if (on) drawC(icon('brk', '#1c5c63'), x, y);
    }
  }
  // battle text sits in the black panel, in white
  if (B.text) { drawC(icon('arrow', '#fff'), 16, PY + 12); text(fitText(B.text), 26, PY + 8, '#fff'); }
  if (B.list) {
    const nc = B.list.opts.length > 8 ? 3 : 2, cw = nc === 3 ? 98 : 140;   // long lists (boss pattern picker) use 3 columns
    B.list.opts.forEach((o, k) => text(o, 32 + (k % nc) * cw, PANEL_Y + 12 + Math.floor(k / nc) * 14, k === B.list.sel ? C.name2 : '#fff'));
    spr('ui/ui_cursor', 20 + (B.list.sel % nc) * cw, PANEL_Y + 12 + Math.floor(B.list.sel / nc) * 14);
  }
  for (const p of B.pops) { p.t += dt; text(p.s, p.x, p.y - p.t * 20, p.col, 'center'); }
  B.pops = B.pops.filter(p => p.t < (p.life || 0.8));
  if (B.flashW > 0) { B.flashW -= dt; rect(0, 0, W, H, '#ffffff'); }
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
  if (fx.glitch > 0 && wlUsed && wl) { ctx.save(); ctx.globalCompositeOperation = 'destination-over'; ctx.drawImage(wl, 0, 0, W, H); ctx.restore(); }   // world layer joins the glitch slices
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
let testReq = false;   // title: P opens the test room
addEventListener('keydown', e => { if (titleMenu && titleMenu.mode === 'idle' && !optUI && e.code === 'KeyP') testReq = true; }, true);
async function title() {
  // design 5 (user): three save slots in the middle, bottom bar = part < n > on the left, gear bottom-right. No logo.
  testReq = false;
  titleMenu = { sel: 0, part: 0, mode: 'idle', f: 0, msg: '', msgT: 0 }; document.body.classList.add('title');
  await frame();
  while (true) {
    const m = titleMenu;
    if (m.msgT > 0) m.msgT -= dt;
    if (testReq) { sfx('select'); titleMenu = null; document.body.classList.remove('title'); overlays.length = 0; await wait(0.2); return 'test'; }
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
      if (k === 'bgm') { setBgm('bgm/first_battle.mp3'); BGM.currentTime = 0; applyBgmVol(); BGM.play().catch(() => {}); o.preview = 1.2; }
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
        if (list[m.sel].kind === 'key') { m.msg = list[m.sel].desc; m.held = null; await frame(); continue; }
        if (list[m.sel].kind === 'item' && (flags.battleDone || world.cave || world.house)) m.act = 0;   // after the first battle items can be used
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
          const it = list[m.held], id = pty[m.tgt || 0][0], h = HPS[id], heal = Math.min(it.heal, h.max - h.hp);
          if (heal <= 0) { m.msg = 'HP가 이미 가득하다.'; sfx('cancel'); }
          else { flags[it.id]--; h.hp += heal; sfx('heal'); m.msg = `${it.use} ${pty[m.tgt || 0][1]}의 HP가 ${heal} 회복됐다.`; }
          m.held = null; m.act = null; m.tgt = null; m.sel = Math.min(m.sel, Math.max(0, menuEntries().length - 1));
        }
      }
      else if (P('ok')) {
        const e = list[m.held];
        if (e.kind === 'item') { flags[e.id]--; m.msg = `${e.name.split(' x')[0]}을(를) 버렸다.`; sfx('hit'); m.act = null; }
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
function statusParty() { const p = [pcId() === 'hero' ? ['hero', '???', '#5a7fd0'] : ['unk', '???', '#7d93cc']]; if (flags.rio) p.push(['rio', '리오', '#c9a640']); return p; }
function menuEntries() {
  const l = [];
  if (flags.coffee > 0) l.push({ kind: 'item', id: 'coffee', name: `캔커피 x${flags.coffee}`, heal: 15, use: '캔커피를 마셨다.' });
  if (flags.fruit > 0) l.push({ kind: 'item', id: 'fruit', name: `열매 x${flags.fruit}`, heal: 10, use: '열매를 먹었다.' });
  if (flags.herb > 0) l.push({ kind: 'item', id: 'herb', name: `약초 x${flags.herb}`, heal: 25, use: '약초를 씹었다.' });
  const cs = caveSave;
  if (cs && (world.cave || world.house)) {   // Part 0 key items (can't be thrown away)
    if (cs.lighter) l.push({ kind: 'key', name: '라이터', desc: '불이 붙는 라이터. 얼음을 녹일 수 있을 것 같다.' });
    if (cs.feather) l.push({ kind: 'key', name: '깃털', desc: '햇빛 아래에서 주운 하얀 깃털.' });
    if (cs.key && !cs.doorOpen) l.push({ kind: 'key', name: '녹슨 열쇠', desc: '두더지가 내민 녹슨 열쇠.' });
    if (cs.planks > 0) l.push({ kind: 'key', name: `나무판 x${cs.planks}`, desc: '튼튼한 나무판. 끊어진 다리에 걸칠 수 있을 것 같다. (2장 필요)' });
  }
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
    sprFeet(`chars/${id}_down_0`, x + 23, y + 57, IMG[`chars/${id}_down_0`].height > 30 ? 1 : 2);   // 28x44 front sprites fit at 1x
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
  flags.rio = false; flags.battleDone = false; flags.coffee = 2; flags.heroDiscard = false; flags.pc = 'unk'; skipIntro = false; resetHP();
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
  const rio = actor('ext', Math.max(0, world.cam[0]) / Z - 24, 4 * 16 + 18); world.extra = [rio];   // a passerby (extra), always coming in along the middle of the road
  await say('낯선 목소리', '야, 뒤로 빠져!');
  closeDlg();
  // the anomaly lunges like a jump; ??? dodges it, backing away (still facing it)
  await wait(0.25);
  { const sx = civ.x, sy = civ.y, tx = p.x + 6, T = 0.5; let dodged = false; sfx('encounter');
    for (let t = 0; t < T; t += dt) {
      const k = t / T; civ.x = sx + (tx - sx) * k; civ.y = sy + (p.y - sy) * k - Math.sin(Math.PI * k) * 22;
      civ.over = 'anomaly_' + (Math.floor(t * 12) % 2);
      if (k > 0.35) { dodged = true; p.x -= 150 / Z * dt; p.dir = 'right'; p.walking = true; p.t += dt * 12; }
      await frame();
    }
    civ.x = tx; civ.y = p.y; civ.over = 'anomaly_0'; sfx('hit');
    if (!dodged) p.x -= 20;
    const bx = p.x - 14; while (p.x - bx > 0.5) { p.x -= Math.min(p.x - bx, 50 / Z * dt); p.walking = true; p.t += dt * 8; p.dir = 'right'; await frame(); }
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
  if (id === 'cavedoor') { await say(null, '낡은 문이다. 안쪽에서 차가운 동굴 바람이 분다.'); const c = await choose(['들어간다', '그만둔다'], 1); closeDlg(); if (c === 0) await enterCave(); return; }
  if (world.cave || world.house) return caveTalk(id);
  if (id === 'dummy') {
    await say('더미', '대화 확인용 더미야. 글자 속도, 줄바꿈, 이름 표시를 여기서 봐.');
    await say('더미', '조금 긴 문장도 테스트해 보자. 이 줄은 일부러 길게 써서 대화창 안에서 자동으로 줄이 바뀌는지 확인하는 용도야.');
    await say('더미', '선택지도 있어.');
    const c = await choose(['한 번 더', '그만'], 1);
    if (c === 0) await say('더미', '좋아, 다시 말 걸면 처음부터 할게.'); else await say('더미', '그래, 또 봐.');
    closeDlg(); return;
  }
  if (id === 'boss2') {
    await say(null, '보스 초안2가 서 있다. 싸울까?');
    const c = await choose(['싸운다', '그만둔다'], 1); closeDlg();
    if (c !== 0) return;
    const out = await battle(BOSS2);
    resetHP(); await fadeTo(0, 0.4);
    await say(null, out === 'exit' ? '도망쳤다.' : '보스 초안2를 멈췄다. (테스트용이라 다시 서 있다)'); closeDlg();
    return;
  }
  if (id === 'boss1') {
    await say(null, '보스 초안1이 서 있다. 싸울까?');
    const c = await choose(['싸운다', '그만둔다'], 1); closeDlg();
    if (c !== 0) return;
    const out = await battle(BOSS1);
    resetHP(); await fadeTo(0, 0.4);
    await say(null, out === 'exit' ? '도망쳤다.' : '보스 초안1을 멈췄다. (테스트용이라 다시 서 있다)'); closeDlg();
    return;
  }
  if (id === 'tanomaly') {
    await say(null, '이상체가 서 있다. 싸울까?');
    const c = await choose(['싸운다', '그만둔다'], 1); closeDlg();
    if (c !== 0) return;
    const out = await battle({ name: '이상체', hp: 60, atk: 6, tutorial: false, canExit: true, flavor: ['테스트 전투. 문(오른쪽 위)으로 도망칠 수 있다.', '이상체가 흔들리고 있다.'], lines: ['집으로…'] });
    resetHP(); await fadeTo(0, 0.4);
    await say(null, out === 'exit' ? '도망쳤다. (이상체는 그대로 있다)' : '이상체를 멈췄다. (테스트용이라 다시 서 있다)'); closeDlg();
    return;
  }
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
async function testRoom() {
  flags.rio = false; flags.battleDone = false; flags.coffee = 2; flags.heroDiscard = false; flags.pc = 'hero'; resetHP();
  buildWorld(false, TEST_MAP); world.player.dir = 'down'; world.player.skin = 'hero'; audioInit();   // test room shows the protagonist
  scene = 'world'; updateWorld(); await fadeTo(0, 0.3);
  world.canMove = true;
  while (!demoOver) await frame();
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
  if (location.hash === '#boss') { buildWorld(false, TEST_MAP); while (true) await battle(BOSS1); }
  if (location.hash.startsWith('#cave')) { resetHP(); caveSave = newCaveState(); flags.pc = 'hero'; const rm = location.hash.split(':')[1]; if (rm && ROOMS[rm]) { const l = Object.values(ROOMS).flatMap(r => r.links).find(l => l.to === rm); buildRoom(rm, l.at[0], l.at[1], l.dir); } else buildHouse(10 * 16 + 8, 7 * 16 + 10, 'down'); audioInit(); scene = 'world'; fade = 0; updateWorld(); world.canMove = true; while (true) await frame(); }   // dev shortcut: cave map
  if (location.hash === '#boss2') { buildWorld(false, TEST_MAP); while (true) await battle(BOSS2); }   // dev shortcut: boss draft 2   // dev shortcut: boss draft 1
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
    if (await title() === 'test') { await testRoom(); continue; }
    await ruins();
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
  if (scene === 'world' && world.mapCv) { ctx.clearRect(0, 0, W, H); drawWorld(); }
  else { ctx.fillStyle = scene === 'none' ? '#000' : C.bg; ctx.fillRect(0, 0, W, H); if (wlUsed && wl) { wctx.clearRect(0, 0, WV, HV); wlUsed = false; } }
  if (scene === 'battle' && B.on) drawBattle();
  if (scene === 'world' && hint) {
    const p = world.player;
    if (!p || Math.abs(p.x - hint.sx) > 96 || flags.rio) hint = null;
    else { sprMid('ui/wasd_' + wasdKey(), 30, 26); text('이동\nZ 조사 · X 달리기', 60, 12, C.lilac); }
  }
  if (scene !== 'battle') drawDialogue();
  if (scene !== 'none') drawSettings();
  drawFx();
  drawHi();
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
window.__keyUI = v => { B.keyUI = v; };   // headless test hook
window.__playFx = (n, x, y) => playFx(n, x, y);   // headless test hook
window.__run = () => B.run && { lane: B.run.lane, lx: B.run.lx, t: B.run.t, obs: B.run.obs.length };   // headless test hook
window.__roomImage = id => {   // headless test hook: whole-room picture (map + objects + pickups), 1 px = 1 world px
  caveSave = caveSave || newCaveState();
  if (id === 'house') buildHouse(10 * 16 + 8, 7 * 16 + 10, 'down'); else { const l = Object.values(ROOMS).flatMap(q => q.links).find(q => q.to === id); buildRoom(id, l.at[0], l.at[1], l.dir); }
  const c = document.createElement('canvas'); c.width = MW * 16; c.height = MH * 16; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(world.mapCv, -MX * 16, -MY * 16);
  const rs = world.cave && world.room ? world.cave.rooms[id] : null;
  if (rs) for (const h of rs.holes) { const im = IMG['cave/hole']; g.drawImage(im, Math.round(h.x - im.width / 2), Math.round(h.y + 4 - im.height + 3)); }
  for (const it of worldItems().filter(i => i.n && !i.n.startsWith('chars/hero'))) { const im = IMG[it.n]; if (!im || !im.width) continue; const s = it.n.startsWith('chars/') ? 1 : 1; g.drawImage(im, Math.round(it.x - im.width * s / 2), Math.round(it.y + 3 - im.height * s), im.width * s, im.height * s); }
  if (rs && rs.rabbit) { const im = IMG['cave/rabbit_0']; g.drawImage(im, rs.rabbit.x - 6, rs.rabbit.y - 9); }
  return c.toDataURL('image/png');
};
window.__roomCheck = id => { const r = ROOMS[id]; caveSave = caveSave || newCaveState(); const l = Object.values(ROOMS).flatMap(q => q.links).find(q => q.to === id); buildRoom(id, l.at[0], l.at[1], l.dir); const rs = caveSave.rooms[id]; return { map: MAP, things: world.things.map(t => ({ id: t.id, cells: t.cells })), links: r.links, items: rs.items.map(k => [k.kind, Math.floor(k.x / 16), Math.floor((k.y - 3) / 16)]), holes: rs.holes.map(h => [Math.floor(h.x / 16), Math.floor((h.y - 3) / 16)]), objs: r.objs.filter(o => !['tree','stalag','cliff','cliff2','cliff3','pillar','pillar2','pillar3'].includes(o.k)).map(o => [o.k, o.x, o.y]) }; };   // headless test hook: room connectivity
window.__tp = (x, y) => { if (world.player) { world.player.x = x; world.player.y = y; } };   // headless test hook: teleport
window.__dbg = () => ({ amb: !!AMB, ac: AC && AC.state, scene, title: !!titleMenu, p: world.player && [world.player.x, world.player.y, world.player.dir], d: world.npcs.dummy && [world.npcs.dummy.x, world.npcs.dummy.y], dlg: dlg.open, del: B.del && [B.del.t, B.del.p], ph: B.phase });   // headless test hook
window.__pat = { roulette: rouletteAttack, delete: deleteAttack, heart: heartAttack, rr: () => B.rr && { n: B.rr.ch.length, live: B.rr.ch.filter(Boolean).length } };   // headless test hook
main();
}
