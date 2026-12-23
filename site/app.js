const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const SVG = 'http://www.w3.org/2000/svg';

/* A hand-drawn loop: slightly off-round, and it overshoots where it closes. */
function loop(cx, cy, rx, ry) {
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const a = -2.2 + (i / 24) * Math.PI * 2;
    const k = 1 + 0.03 * Math.sin(a * 2 + 1) + i * 0.0045;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smooth(pts);
}
function smooth(p) {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
    d += `Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return d;
}

/* ---------- Hero board: circle an answer ---------- */
const board = $('#board'), ink = $('#ink'), answer = $('#board-a'), wipe = $('#wipe');
const cells = $$('.cell');
const hint = answer.textContent;
const replies = {
  eukaryote: 'Yes, a eukaryote. Its DNA sits inside that nucleus.',
  prokaryote: 'Not quite. This one’s DNA floats loose. Try the other.',
};
let stroke = null, choice = null;

const at = e => { const r = board.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function addPath(d, animate) {
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', d);
  if (animate) { p.setAttribute('pathLength', '1'); p.classList.add('draws'); }
  ink.append(p);
  return p;
}
function box(cell) {
  const b = board.getBoundingClientRect(), r = $('svg', cell).getBoundingClientRect();
  const size = Math.min(r.width / 320, r.height / 280);
  return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, rx: 158 * size, ry: 138 * size };
}
function clearInk() { ink.replaceChildren(); }
function reply(name) {
  choice = name;
  answer.textContent = replies[name];
  answer.classList.add('said');
  answer.classList.toggle('yes', name === 'eukaryote');
  wipe.hidden = false;
}
function autoCircle(cell, animate = true) {
  clearInk();
  const b = box(cell);
  addPath(loop(b.x, b.y, b.rx, b.ry), animate);
  reply(cell.dataset.cell);
}

board.addEventListener('pointerdown', e => {
  if (e.button || e.target.closest('.wipe')) return;
  const cell = e.target.closest('.cell');
  // On touch, strokes start on a cell so the rest of the board still scrolls the page.
  if (e.pointerType === 'touch' && !cell) return;
  if (e.pointerType !== 'touch') e.preventDefault();
  clearInk();
  const start = at(e);
  stroke = { id: e.pointerId, pts: [start], path: addPath(`M${start.join(' ')}`), cell };
  board.setPointerCapture(e.pointerId);
});
board.addEventListener('pointermove', e => {
  if (!stroke || e.pointerId !== stroke.id) return;
  const p = at(e), last = stroke.pts.at(-1);
  if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 3) return;
  stroke.pts.push(p);
  if (stroke.pts.length > 2) stroke.path.setAttribute('d', smooth(stroke.pts));
});
function endStroke(e) {
  if (!stroke || e.pointerId !== stroke.id) return;
  const { pts, cell } = stroke;
  stroke = null;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  if (w < 14 && h < 14) { cell ? autoCircle(cell) : resetBoard(); return; }
  const cx = Math.min(...xs) + w / 2, cy = Math.min(...ys) + h / 2;
  const hit = cells.find(c => { const b = box(c); return Math.abs(cx - b.x) < b.rx * .8 && Math.abs(cy - b.y) < b.ry * .8; });
  if (hit) return reply(hit.dataset.cell);
  choice = null;
  answer.textContent = 'I can’t tell which one you mean. Draw a loop around one cell.';
  answer.classList.remove('yes');
  answer.classList.add('said');
  wipe.hidden = false;
}
board.addEventListener('pointerup', endStroke);
board.addEventListener('pointercancel', endStroke);
// Keyboard and assistive tech arrive as clicks with no pointer detail.
cells.forEach(c => c.addEventListener('click', e => { if (e.detail === 0) autoCircle(c); }));

function resetBoard() {
  clearInk();
  choice = null;
  answer.textContent = hint;
  answer.classList.remove('said', 'yes');
  wipe.hidden = true;
}
wipe.addEventListener('click', () => { resetBoard(); cells[0].focus({ preventScroll: true }); });

let boardWidth = board.clientWidth;
new ResizeObserver(() => {
  if (board.clientWidth === boardWidth) return;
  boardWidth = board.clientWidth;
  const cell = cells.find(c => c.dataset.cell === choice);
  cell ? autoCircle(cell, false) : clearInk();
}).observe(board);

/* ---------- Explain another way ---------- */
const explain = $('#explain');
const ways = [
  explain.textContent,
  'Picture two homes. One is a studio, where everything shares a single room, DNA included. The other has a separate study just for the DNA. That study is the nucleus.',
  'Ask one question: is the DNA in its own compartment? If yes, it’s a eukaryote, like your cells. If no, it’s a prokaryote, like bacteria.',
];
let way = 0;
$('#another').addEventListener('click', () => { way = (way + 1) % ways.length; explain.classList.add('swap');
  setTimeout(() => { explain.textContent = ways[way]; explain.classList.remove('swap'); }, 240);
});

/* ---------- Cell diagram ---------- */
const ring = $('#ring');
const rings = {
  membrane: [358, 312, 346, 302], cytoplasm: [372, 108, 108, 40], nucleus: [340, 284, 140, 138],
  er: [548, 283, 92, 142], golgi: [250, 472, 122, 62], mito: [452, 478, 96, 66],
};
const parts = {
  membrane: { name: 'Cell membrane', view: [110, 210, 2.1], text: 'A thin, flexible double layer of lipids. Small molecules like oxygen slip straight through, while proteins act as gates for things like glucose and ions.' },
  nucleus: { name: 'Nucleus', view: [340, 284, 1.75], text: 'It holds the DNA. Instructions are copied from DNA into RNA here, and the RNA leaves through pores to tell the cell which proteins to make.' },
  golgi: { name: 'Golgi apparatus', view: [250, 472, 2.3], text: 'A stack of flattened sacs. Proteins arrive from the rough ER, get finished and labeled, then leave in small bubbles called vesicles.' },
  cytoplasm: { name: 'Cytoplasm', view: [372, 112, 2.1], text: 'Everything between the membrane and the nucleus: a watery gel and the organelles sitting in it. Many of the cell’s reactions happen here.' },
  er: { name: 'Rough ER', view: [552, 283, 1.9], text: 'Folded membranes dotted with ribosomes, which make it look rough. The ribosomes build proteins, and the ER folds them and sends many on to the Golgi.' },
  mito: { name: 'Mitochondrion', view: [452, 478, 2.4], text: 'It uses oxygen to release energy from food and stores that energy as ATP, which powers the cell. Hard-working cells, like muscle, have lots of them.' },
};
const diagram = $('#diagram'), card = $('.diagram-card'), panel = $('#part-panel'), whole = $('#whole'), tag = $('#tag');
const FULL = [0, 0, 720, 620];
let view = FULL, zoom = 0, picked = null;

function zoomTo(target) {
  cancelAnimationFrame(zoom);
  const from = view, start = performance.now();
  const step = now => {
    const t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, Math.max(0, now - start) / 750);
    const k = 1 - (1 - t) ** 4;
    view = from.map((v, i) => v + (target[i] - v) * k);
    diagram.setAttribute('viewBox', view.join(' '));
    if (t < 1) zoom = requestAnimationFrame(step);
  };
  zoom = requestAnimationFrame(step);
}
function pick(name) {
  if (name === picked) name = null; // a second click steps back out
  picked = name;
  card.classList.toggle('open', !!name);
  whole.hidden = !name;
  tag.classList.remove('on');
  $$('[data-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pick === name));
  $$('[data-part]', diagram).forEach(g => g.classList.toggle('dim', !!name && g.dataset.part !== name));
  ring.classList.remove('draws');
  if (!name) { ring.removeAttribute('d'); return zoomTo(FULL); }
  ring.setAttribute('d', loop(...rings[name]));
  ring.getBoundingClientRect();
  ring.classList.add('draws');
  const { name: title, text, view: [cx, cy, k] } = parts[name];
  $('#part-name').textContent = title;
  $('#part-text').textContent = text;
  panel.classList.remove('swap');
  panel.getBoundingClientRect();
  panel.classList.add('swap');
  // On wide screens the explanation floats over the lower part of the card, so aim higher.
  const w = 720 / k, h = 620 / k, lift = getComputedStyle(panel).position === 'absolute' ? .37 : .5;
  zoomTo([cx - w / 2, cy - h * lift, w, h]);
}
$('#parts').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) pick(b.dataset.pick); });
diagram.addEventListener('click', e => { const g = e.target.closest('[data-part]'); if (g) pick(g.dataset.part); });
whole.addEventListener('click', () => { const b = $(`[data-pick="${picked}"]`); pick(picked); b?.focus({ preventScroll: true }); });

// With a mouse, the part's name follows the pointer before you click.
diagram.addEventListener('pointermove', e => {
  const g = e.pointerType === 'mouse' && e.target.closest('[data-part]');
  $$('[data-part]', diagram).forEach(p => p.classList.toggle('hover', !!g && p.dataset.part === g.dataset.part));
  tag.classList.toggle('on', !!g && g.dataset.part !== picked);
  if (!g) return;
  const r = card.getBoundingClientRect();
  tag.textContent = parts[g.dataset.part].name;
  tag.style.translate = `${e.clientX - r.left + 16}px ${e.clientY - r.top - 44}px`;
});
diagram.addEventListener('pointerleave', () => { tag.classList.remove('on'); $$('.hover', diagram).forEach(p => p.classList.remove('hover')); });

/* ---------- Practice question ---------- */
const options = $$('.options button');
options.forEach(b => b.addEventListener('click', () => {
  const right = 'right' in b.dataset;
  if (right) options.forEach(o => o.classList.remove('wrong'));
  else options.forEach(o => o.classList.remove('right'));
  b.classList.add(right ? 'right' : 'wrong');
  $('#quiz-a').textContent = b.dataset.note;
}));

/* ---------- Waitlist: stored by Netlify Forms under the form name "waitlist" ---------- */
const form = $('#join-form'), result = $('#join-result');
const isPreview = ['localhost', '127.0.0.1', ''].includes(location.hostname);
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (isPreview) { result.textContent = 'This is a preview, so nothing was sent.'; return; }
  const button = $('button', form);
  button.disabled = true;
  result.textContent = 'Joining…';
  try {
    const response = await fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(form)).toString(),
    });
    if (!response.ok) throw new Error('Could not join. Please try again.');
    result.textContent = 'You’re on the list! We’ll be in touch.';
    form.reset();
  } catch (error) {
    result.textContent = 'Could not join. Please try again.';
  } finally {
    button.disabled = false;
  }
});

/* ---------- Film: shots woven through the page ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* Play one shot from the film, slightly slowed, then hold on its last frame. */
async function playShot(video, from, to) {
  const run = video.run = (video.run || 0) + 1;
  if (!video.src) video.src = video.dataset.src;
  if (video.readyState < 1) {
    video.preload = 'auto';
    await new Promise(r => video.addEventListener('loadedmetadata', r, { once: true }));
    if (video.run !== run) return;
  }
  video.currentTime = from;
  if (calm.matches) return video.pause();
  video.playbackRate = .6;
  video.play().catch(() => {}); // blocked autoplay leaves a still frame
  const stop = () => {
    if (video.run !== run) return video.removeEventListener('timeupdate', stop);
    if (!video.seeking && video.currentTime >= to) { video.pause(); video.removeEventListener('timeupdate', stop); }
    else if (!video.paused) requestAnimationFrame(stop);
  };
  video.addEventListener('timeupdate', stop);
}

const prologue = $('#prologue'), stage = $('.stage'), stageShot = $('.shot', stage), beats = $$('.beat');
const acts = [[0.1, 3.05], [7.95, 10.25]];
const scenes = $$('.scene');
let beat = -1;

function frame() {
  queued = false;
  const vh = innerHeight, r = prologue.getBoundingClientRect();
  const enter = clamp(1 - r.top / vh), p = clamp(-r.top / (r.height - vh));
  if (!calm.matches) {
    stage.style.setProperty('--clip-y', `${(1 - enter) * 14}%`);
    stage.style.setProperty('--clip-x', `${(1 - enter) * 9}%`);
    stage.style.setProperty('--clip-r', `${(1 - enter) * 90}px`);
    stageShot.style.setProperty('--push', 1 + p * .16);
  }
  const near = r.top < vh * .7 && r.bottom > 0;
  const next = !near ? -1 : p < .36 ? 0 : p < .7 ? 1 : 2;
  if (next !== beat) {
    beat = next;
    if (beat >= 0) beats.forEach((b, i) => b.classList.toggle('on', i === beat));
    stage.classList.toggle('black', beat === 2);
    if (acts[beat]) playShot(stageShot, ...acts[beat]); else stageShot.pause();
  }
  for (const s of scenes) {
    const b = s.getBoundingClientRect(), shot = $('.shot', s);
    if (!calm.matches) shot.style.setProperty('--push', 1 + clamp((vh - b.top) / (vh + b.height)) * .14);
    const on = b.top < vh * .65 && b.bottom > vh * .2;
    if (on && !s.playing) playShot(shot, ...s.dataset.shot.split(',').map(Number));
    if (!on && s.playing) shot.pause();
    s.playing = on;
  }
}
let queued = false;
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
frame();

// Fetch footage only once a scene is about a screen away, and show its first frame early.
const early = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
  if (!isIntersecting) return;
  early.unobserve(target);
  const shot = $('.shot', target);
  if (shot.src) return;
  shot.preload = 'auto';
  shot.src = `${shot.dataset.src}#t=${target.dataset.shot?.split(',')[0] ?? acts[0][0]}`;
}), { rootMargin: '100% 0px' });
[prologue, ...scenes].forEach(s => early.observe(s));

// Tabbing to the film button brings its beat on screen.
$('.beat [data-film]').addEventListener('focus', () => {
  if (beat !== 2) scrollTo({ top: prologue.offsetTop + (prologue.offsetHeight - innerHeight) * .85, behavior: 'instant' });
});

const filmDialog = $('#film-dialog'), film = $('video', filmDialog);
$$('[data-film]').forEach(b => b.addEventListener('click', () => { filmDialog.showModal(); film.currentTime = 0; film.play().catch(() => {}); }));
filmDialog.addEventListener('close', () => film.pause());

/* ---------- Dialogs ---------- */
$$('[data-dialog]').forEach(b => b.addEventListener('click', () => document.getElementById(b.dataset.dialog).showModal()));
$$('.dialog-close').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

/* ---------- Light that follows the pointer across glass ---------- */
if (matchMedia('(hover: hover)').matches) {
  $$('.glass').forEach(g => g.addEventListener('pointermove', e => {
    const r = g.getBoundingClientRect();
    g.style.setProperty('--mx', `${e.clientX - r.left}px`);
    g.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));
}
