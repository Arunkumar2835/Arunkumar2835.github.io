// Menu, current section, reveal, tilt, copy email, skill lookup, architecture graphic, background pulses.
(() => {
  const $ = id => document.getElementById(id);
  const all = (q, from = document) => [...from.querySelectorAll(q)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover)').matches;
  const nav = document.querySelector('.site-nav'), menu = $('menu'), menuBtn = $('menu-btn');

  // Phone menu
  const setMenu = open => {
    menu.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', e => { if (!nav.contains(e.target)) setMenu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });

  // Current section
  const links = all('a', menu), targets = links.map(a => document.querySelector(a.hash));
  let queued = false;
  function update() {
    queued = false;
    nav.classList.toggle('stuck', scrollY > 8);
    let now = targets.findLastIndex(t => t.getBoundingClientRect().top < innerHeight * .4);
    if (innerHeight + scrollY >= document.body.scrollHeight - 4) now = targets.length - 1;
    links.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();

  // Scroll reveal
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  all('.rise').forEach(el => seen.observe(el));

  // Pointer tilt
  if (canHover && !still) all('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--tx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(2));
      el.style.setProperty('--ty', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(2));
    });
    el.addEventListener('pointerleave', () => { el.style.removeProperty('--tx'); el.style.removeProperty('--ty'); });
  });

  // SVG motion runs only while it is on screen
  const movers = new IntersectionObserver(entries => entries.forEach(e => {
    const run = !still && e.isIntersecting;
    e.target.classList.toggle('idle', !run);
    run ? e.target.unpauseAnimations() : e.target.pauseAnimations();
  }));
  all('svg[data-moves]').forEach(s => movers.observe(s));

  // Copy email
  const copy = $('copy');
  copy.addEventListener('click', async () => {
    const label = copy.querySelector('span');
    try {
      await navigator.clipboard.writeText(copy.dataset.email);
      label.textContent = 'Email copied';
    } catch {
      getSelection().selectAllChildren(document.querySelector('.mail'));
      label.textContent = 'Selected, press Ctrl+C';
    }
    setTimeout(() => { label.textContent = 'Copy email'; }, 2500);
  });

  // Architecture graphic: pick a part to see what it does
  const arch = $('arch'), readout = $('readout'), hint = readout.innerHTML;
  function pick(node) {
    arch.classList.toggle('focus', !!node);
    all('.node, .route', arch).forEach(n => n.classList.toggle('on', !!node && (node.dataset.id === 'core' || n.dataset.id === node.dataset.id || n.dataset.id === 'core')));
    if (!node) { readout.innerHTML = hint; return; }
    const name = document.createElement('b');
    name.textContent = node.dataset.name + '. ';
    readout.replaceChildren(name, node.dataset.text);
  }
  all('.node', arch).forEach(n => {
    if (canHover) { n.addEventListener('pointerenter', () => pick(n)); n.addEventListener('pointerleave', () => pick(null)); }
    n.addEventListener('focus', () => pick(n));
    n.addEventListener('blur', () => pick(null));
    n.addEventListener('click', () => pick(n));
    n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(n); } });
  });

  // Skills: pick one to light up the projects that use it
  const chips = all('button.chip'), usedText = $('used-text'), usedItems = all('#used li');
  chips.forEach(chip => chip.addEventListener('click', () => {
    const on = chip.getAttribute('aria-pressed') !== 'true', names = chip.dataset.used.split('|');
    chips.forEach(c => c.setAttribute('aria-pressed', on && c === chip));
    usedItems.forEach(li => li.classList.toggle('on', on && names.includes(li.textContent)));
    usedText.textContent = on ? `I used ${chip.textContent.trim()} in ${new Intl.ListFormat('en').format(names)}.` : usedText.dataset.hint;
  }));

  // Background: light pulses that travel along the grid lines
  const canvas = $('pulses'), ctx = canvas.getContext('2d');
  if (still) return;
  const STEP = 48, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], COLORS = ['34,211,245', '75,139,255', '155,112,255', '255,79,195'];
  let W, H, pulses = [];
  function size() {
    const d = Math.min(devicePixelRatio, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * d; canvas.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.min(16, Math.round(W * H / 80000));
    pulses = Array.from({ length: n }, spawn);
  }
  const cell = max => Math.floor(Math.random() * max / STEP) * STEP;
  const spawn = () => ({ x: cell(W), y: cell(H), dir: Math.floor(Math.random() * 4), left: STEP, trail: [], color: COLORS[Math.floor(Math.random() * 4)] });
  let last = 0;
  function draw(now) {
    requestAnimationFrame(draw);
    if (document.hidden || now - last < 32) return;
    last = now;
    ctx.clearRect(0, 0, W, H);
    pulses.forEach((p, i) => {
      p.x += DIRS[p.dir][0] * 3; p.y += DIRS[p.dir][1] * 3; p.left -= 3;
      p.trail.push([p.x, p.y]);
      if (p.trail.length > 26) p.trail.shift();
      if (p.left <= 0) { p.left = STEP; if (Math.random() < .35) p.dir = (p.dir + (Math.random() < .5 ? 1 : 3)) % 4; }
      if (p.x < -90 || p.y < -90 || p.x > W + 90 || p.y > H + 90) { pulses[i] = spawn(); return; }
      for (let k = 1; k < p.trail.length; k++) {
        ctx.strokeStyle = `rgba(${p.color},${k / p.trail.length * .5})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(...p.trail[k - 1]); ctx.lineTo(...p.trail[k]); ctx.stroke();
      }
      ctx.fillStyle = `rgba(${p.color},.8)`;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    });
  }
  addEventListener('resize', size);
  size();
  requestAnimationFrame(draw);
})();
