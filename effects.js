// Visual effects only. Without this file the page still shows everything.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, root = document) => root.querySelector(s);
let showParts = () => {}; // starts the pop-ups, once the opening has finished
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

// ---- Procurement card: lines from the answer to each document ----
const scene = $('.scene');
const hero = $('.hero');

// Position inside the scene, ignoring the 3D tilt.
function place(el) {
  let x = 0, y = 0;
  for (let e = el; e && e !== scene; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function drawWires() {
  const from = place($('.answer'));
  $('.wires').innerHTML = $$('.doc').map((doc, i) => {
    const to = place(doc);
    const x1 = from.x + from.w * (i ? 0.56 : 0.44), y1 = from.y + from.h;
    const x2 = to.x + to.w / 2, y2 = to.y;
    const mid = (y1 + y2) / 2;
    return `<path pathLength="1" d="M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}"/>` +
      `<circle cx="${x1}" cy="${y1}" r="4"/><circle cx="${x2}" cy="${y2}" r="5"/>`;
  }).join('');
}

function countUp(el, wait = 0) {
  const final = el.dataset.final ??= el.textContent;
  const target = parseInt(final, 10);
  const start = performance.now() + wait;
  const run = el.run = (el.run || 0) + 1; // a newer count replaces an older one
  const show = n => { el.textContent = final.replace(/\d+/, n); };
  show(0);
  requestAnimationFrame(function step(now) {
    if (el.run !== run) return;
    const t = Math.min(1, Math.max(0, (now - start) / 900));
    show(Math.round(target * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(step); else el.textContent = final;
  });
}

// The shelf label ticks from the old price to the suggested one.
function changePrice(el, from, to, wait) {
  const start = performance.now() + wait;
  const run = el.run = (el.run || 0) + 1;
  requestAnimationFrame(function step(now) {
    if (el.run !== run) return;
    const t = Math.min(1, Math.max(0, (now - start) / 1100));
    el.textContent = (from + (to - from) * (1 - (1 - t) ** 3)).toFixed(2);
    if (t < 1) requestAnimationFrame(step);
  });
}

function play(stage) {
  stage.classList.remove('play');
  void stage.offsetWidth; // restarts the CSS animations
  stage.classList.add('play');
  if (stage === scene) countUp($('.figure'), 1700);
  else changePrice($('.price b'), 35.35, 31.82, 3100);
}
new ResizeObserver(drawWires).observe(scene);

// ---- The trace beside the page ----
const main = $('main');
const trace = document.createElement('div');
trace.className = 'trace';
trace.setAttribute('aria-hidden', 'true');
main.append(trace);
const heads = $$('main h2');
trace.innerHTML = heads.map(() => '<b></b>').join('');

function layTrace() {
  const ys = heads.map(h => h.offsetTop + 20);
  trace.style.top = ys[0] + 'px';
  trace.style.height = ys.at(-1) - ys[0] + 'px';
  [...trace.children].forEach((dot, i) => { dot.style.top = ys[i] - ys[0] - 6 + 'px'; });
  moveTrace();
}

function moveTrace() {
  const box = trace.getBoundingClientRect();
  if (!box.height) return;
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const done = atEnd ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.6 - box.top) / box.height));
  trace.style.setProperty('--done', done);
  [...trace.children].forEach(dot => dot.classList.toggle('on', done * box.height >= parseFloat(dot.style.top)));
}

new ResizeObserver(layTrace).observe(main);
addEventListener('scroll', moveTrace, { passive: true });

// ---- Pointer light ----
if (mouse) {
  $$('.card').forEach(card => card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', e.clientX - r.left + 'px');
    card.style.setProperty('--my', e.clientY - r.top + 'px');
  }));
}

// ---- Movement, skipped for people who ask their device for less of it ----
if (!calm) {
  $$('.demo').forEach(demo => {
    const stage = demo.firstElementChild;
    const LENGTH = 4700, REST = 5000; // plays, stays readable for 5 seconds, then plays again
    let timer, inView = false, held = false;

    const next = () => { clearTimeout(timer); timer = setTimeout(again, LENGTH + REST); };
    function again() {
      if (!inView) return;
      if (held || document.hidden) { timer = setTimeout(again, 1000); return; }
      stage.classList.add('fade');
      timer = setTimeout(() => { play(stage); stage.classList.remove('fade'); next(); }, 450);
    }

    // Only runs while the scene is on screen.
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === inView) return;
      inView = entry.isIntersecting;
      clearTimeout(timer);
      stage.classList.remove('fade');
      if (inView) { play(stage); next(); }
    }, { threshold: 0.5 }).observe(stage);

    // Resting the mouse on a scene holds it still, for reading.
    if (mouse) {
      stage.addEventListener('pointerenter', () => { held = true; });
      stage.addEventListener('pointerleave', () => { held = false; });
    }
    if (mouse) demo.closest('.card').addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      const lean = (n, max) => Math.max(-max, Math.min(max, n * max * 2)) + 'deg';
      stage.style.setProperty('--ry', lean((e.clientX - r.left) / r.width - 0.5, 5));
      stage.style.setProperty('--rx', lean(0.5 - (e.clientY - r.top) / r.height, 4));
    });
  });
  // Each part pops up as it comes into view; parts that arrive together follow one another.
  const parts = $$('section > h2, .card, .card .text > *, .demo, .card video, .stats > div, .card > .note, .card > .buttons, .small > *, .skills > div, footer > *');
  parts.forEach(el => el.classList.add('wait'));
  const seen = new IntersectionObserver(entries => {
    entries.filter(e => e.isIntersecting).forEach(({ target }, i) => {
      seen.unobserve(target);
      target.style.setProperty('--after', Math.min(i, 8) * 0.09 + 's');
      target.classList.replace('wait', 'shown');
      const number = target.matches('.stats > div') && $('dd', target);
      if (number && parseInt(number.textContent, 10) >= 20) countUp(number, i * 90);
    });
  }, { rootMargin: '0px 0px -40px 0px' });
  showParts = () => parts.forEach(el => seen.observe(el));
}
// ---- Opening: numbers fly together to form the headline ----
// Afterwards the same canvas holds a quiet field of numbers that lights up near the pointer.
const root = document.documentElement;
const title = $('h1');
const canvas = document.createElement('canvas');
canvas.className = 'numbers';
canvas.setAttribute('aria-hidden', 'true');
document.body.append(canvas);
const ctx = canvas.getContext('2d');
const CELL = 28, SIZE = 12;
let width, height, sharp, light, field = 0, opening = false, queued = false;

// Each digit is drawn once per colour, then copied, which keeps the animation smooth.
const digits = ['#5EEAD4', '#E8EAED'].map(colour => [...'0123456789'].map(d => {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE * 3;
  const g = c.getContext('2d');
  g.scale(3, 3);
  g.font = '500 10px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = colour;
  g.fillText(d, SIZE / 2, SIZE / 2);
  return c;
}));

function put(colour, digit, x, y, alpha, size = SIZE) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(digits[colour][digit], x - size / 2, y - size / 2, size, size);
}

function fit() {
  sharp = Math.min(2, devicePixelRatio || 1);
  width = root.clientWidth;
  height = Math.round(hero.getBoundingClientRect().bottom + scrollY);
  canvas.width = width * sharp;
  canvas.height = height * sharp;
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  light = { x: width * 0.8, y: height * 0.45 };
}

function clear() {
  ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  ctx.clearRect(0, 0, width, height);
}

function drawField() {
  const reach = Math.min(340, width * 0.6);
  for (let x = CELL / 2, i = 0; x < width; x += CELL, i++) {
    for (let y = CELL / 2, k = 0; y < height; y += CELL, k++) {
      const near = 1 - Math.hypot(x - light.x, y - light.y) / reach;
      // The digit depends on the light too, so numbers tick over as the pointer passes.
      if (near > 0) put(0, (i * 7 + k * 13 + Math.floor(near * 6)) % 10, x, y, near * 0.5 * field);
    }
  }
}

function redraw() {
  if (queued || opening) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; clear(); drawField(); });
}

// Points that make up the headline, read from the words where the browser placed them.
function headlinePoints() {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d', { willReadFrequently: true });
  const style = getComputedStyle(title);
  g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if ('letterSpacing' in g) g.letterSpacing = style.letterSpacing;
  g.textBaseline = 'middle';
  const text = title.firstChild;
  for (const word of text.data.matchAll(/\S+/g)) {
    const range = document.createRange();
    range.setStart(text, word.index);
    range.setEnd(text, word.index + word[0].length);
    const r = range.getBoundingClientRect();
    g.fillText(word[0], r.left, r.top + scrollY + r.height / 2);
  }
  const pixels = g.getImageData(0, 0, width, height).data;
  const gap = parseFloat(style.fontSize) / 15;
  const points = [];
  for (let y = 0; y < height; y += gap) {
    for (let x = 0; x < width; x += gap) {
      if (pixels[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] > 120) points.push([x, y]);
    }
  }
  return points;
}

const clamp = n => Math.min(1, Math.max(0, n));
const ease = n => n * n * n * (n * (n * 6 - 15) + 10); // starts and stops gently

function assemble() {
  opening = true;
  const bits = headlinePoints().map(([x, y]) => {
    // Each number starts somewhere around its own letter, so paths flow instead of crossing.
    const angle = Math.random() * Math.PI * 2;
    const far = 0.25 + Math.random() * 0.75;
    return {
      x, y,
      fromX: x + (width / 2 - x) * 0.4 + Math.cos(angle) * far * width * 0.55,
      fromY: y + (height / 2 - y) * 0.6 + Math.sin(angle) * far * height * 0.55,
      bend: (Math.random() - 0.5) * 90,
      wait: (x / width) * 500 + Math.random() * 300,
      digit: Math.floor(Math.random() * 10),
    };
  });
  const FLY = 1700, LANDED = 2350, END = 3300;
  let t = 0, last, shown = false;
  requestAnimationFrame(function step(now) {
    // A slow moment while the page loads pauses the flight briefly instead of making it jump.
    t += Math.min(34, now - (last ?? now));
    last = now;
    const fade = ease(clamp(t / 500)) * (1 - ease(clamp((t - LANDED) / 800)));
    field = ease(clamp((t - LANDED) / 950));
    clear();
    if (field) drawField();
    for (const b of bits) {
      const e = ease(clamp((t - b.wait) / FLY));
      const swing = Math.sin(e * Math.PI) * b.bend;
      const x = b.fromX + (b.x - b.fromX) * e + swing;
      const y = b.fromY + (b.y - b.fromY) * e - swing / 2;
      const digit = (b.digit + Math.floor(e * 6)) % 10;
      const size = SIZE - 3 * e;
      const white = clamp((e - 0.6) / 0.4);
      const alpha = fade * (0.35 + 0.65 * e);
      if (white < 1) put(0, digit, x, y, alpha * (1 - white), size);
      if (white > 0) put(1, digit, x, y, alpha * white, size);
    }
    if (t >= LANDED && !shown) {
      shown = true;
      root.classList.replace('opening', 'opened');
      setTimeout(showParts, 700); // after the buttons
    }
    if (t < END) requestAnimationFrame(step); else { opening = false; field = 1; fit(); redraw(); }
  });
}
// Wait briefly for the real font, so the numbers land exactly on the letters.
Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))]).then(() => {
  fit();
  if (root.classList.contains('opening') && scrollY < height / 2) assemble();
  else { root.classList.remove('opening'); field = 1; redraw(); showParts(); }
  addEventListener('resize', () => {
    if (root.clientWidth === width) return; // phones resize when the address bar hides
    if (opening) return;
    fit();
    redraw();
  });
  if (mouse && !calm) hero.addEventListener('pointermove', e => {
    light = { x: e.clientX, y: e.clientY + scrollY };
    redraw();
  });
});