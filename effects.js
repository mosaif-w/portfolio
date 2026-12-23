// Visual effects only. Without this file the page still shows everything.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

// ---- Hero: lines from the answer to each document ----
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

function play() {
  scene.classList.remove('play');
  void scene.offsetWidth; // restarts the CSS animations
  scene.classList.add('play');
  countUp($('.figure'), 1700);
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
  const top = main.getBoundingClientRect().top;
  const ys = heads.map(h => h.getBoundingClientRect().top - top + 20);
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
  $('.replay').hidden = false;
  $('.replay').addEventListener('click', play);

  // On a phone the scene starts below the fold, so wait until it is in view.
  new IntersectionObserver(([entry], watcher) => {
    if (entry.isIntersecting) { play(); watcher.disconnect(); }
  }, { threshold: 0.35 }).observe(scene);

  if (mouse) hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--x', e.clientX + 'px');
    hero.style.setProperty('--y', e.clientY - r.top + 90 + 'px');
    scene.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 9 + 'deg');
    scene.style.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 7 + 'deg');
  });

  const seen = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    seen.unobserve(target);
    if (target.matches('dd')) return countUp(target);
    target.classList.add('shown');
    target.classList.remove('wait');
  }), { rootMargin: '0px 0px -8% 0px' });

  $$('.card, .skills > div').forEach(el => {
    if (el.getBoundingClientRect().top > innerHeight) el.classList.add('wait');
    seen.observe(el);
  });
  $$('.stats dd').filter(dd => parseInt(dd.textContent, 10) >= 20).forEach(dd => seen.observe(dd));
}
