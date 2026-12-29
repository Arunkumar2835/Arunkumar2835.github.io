// Theme switch, phone menu, current section, scroll reveal, copy email.
(() => {
  const root = document.documentElement;
  const nav = document.querySelector('.site-nav');
  const menu = document.getElementById('menu');
  const menuBtn = document.getElementById('menu-btn');
  const themeBtn = document.getElementById('theme-btn');

  // Theme
  const nameTheme = () => themeBtn.setAttribute('aria-label',
    root.dataset.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    nameTheme();
  });
  nameTheme();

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

  // Line under the menu once the page moves, and the current section
  const links = [...menu.querySelectorAll('a')];
  const targets = links.map(a => document.querySelector(a.hash));
  let queued = false;
  function update() {
    queued = false;
    nav.classList.toggle('stuck', scrollY > 8);
    const atEnd = innerHeight + scrollY >= document.body.scrollHeight - 4;
    let now = targets.findLastIndex(t => t.getBoundingClientRect().top < innerHeight * .4);
    if (atEnd) now = targets.length - 1;
    links.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();

  // Scroll reveal
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rise').forEach(el => seen.observe(el));

  // Copy email
  const copy = document.getElementById('copy');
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
})();
