// Robot demo: events queue on the belt and the arm saves them one by one.
(() => {
  const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Scene units. Shoulder position, arm lengths, box size.
  const SX = 360, SY = 292, L1 = 150, L2 = 135, HANG = 47, SIZE = 38;
  const PICK = { x: 215, y: 271 }, GAP = 43, MAX = 4;
  const boxes = $('boxes'), stacked = $('stacked');
  let line = [], coming = 0, saved = 0, onPallet = 0, paused = false, busy = false, touched = false;
  const say = t => {
    // Screen readers hear updates only once the visitor uses the demo.
    if (touched) $('log').setAttribute('role', 'status');
    $('log').textContent = t;
  };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function tween(ms, step) {
    if (still) { step(1); return Promise.resolve(); }
    return new Promise(done => {
      let t0;
      requestAnimationFrame(function f(now) {
        t0 ??= now;
        const t = Math.min(1, (now - t0) / ms);
        step(ease(t));
        t < 1 ? requestAnimationFrame(f) : done();
      });
    });
  }

  // Inverse kinematics: joint angles that put the wrist at x, y with the elbow up.
  function solve(x, y) {
    const dx = x - SX, dy = y - SY, d = Math.min(Math.hypot(dx, dy), L1 + L2 - .1);
    const reach = Math.atan2(dy, dx) < Math.PI / 2 && Math.atan2(dy, dx) > -Math.PI ? Math.atan2(dy, dx) : -Math.PI;
    const bend = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
    const fore = Math.acos((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d));
    const side = dx > 0 ? -1 : 1;
    return { a: reach + side * bend, b: reach - side * fore };
  }
  const deg = r => r * 180 / Math.PI;
  let pose, held = null;
  function draw(p) {
    pose = p;
    const ex = SX + L1 * Math.cos(p.a), ey = SY + L1 * Math.sin(p.a);
    const wx = ex + L2 * Math.cos(p.b), wy = ey + L2 * Math.sin(p.b);
    $('upper').setAttribute('transform', `translate(${SX} ${SY}) rotate(${deg(p.a)})`);
    $('fore').setAttribute('transform', `translate(${ex} ${ey}) rotate(${deg(p.b)})`);
    $('hand').setAttribute('transform', `translate(${wx} ${wy})`);
    if (held) place(held, wx, wy + HANG);
  }
  function move(x, y, ms) {
    const from = pose, to = solve(x, y - HANG);
    return tween(ms, t => draw({ a: from.a + (to.a - from.a) * t, b: from.b + (to.b - from.b) * t }));
  }
  function grip(open) {
    const g = open ? 5 : 0;
    $('jawL').setAttribute('transform', `translate(${-g} 0)`);
    $('jawR').setAttribute('transform', `translate(${g} 0)`);
  }

  function place(b, x, y) { b.x = x; b.y = y; b.el.setAttribute('transform', `translate(${x} ${y})`); }
  function makeBox() {
    const el = document.createElementNS(NS, 'g');
    el.innerHTML = `<rect x="-19" y="-19" width="${SIZE}" height="${SIZE}" rx="2" class="bx"/><rect x="-4" y="-19" width="8" height="${SIZE}" class="tape"/>`;
    boxes.append(el);
    const b = { el };
    place(b, -30, PICK.y);
    return b;
  }
  const slide = (b, x, ms) => { const from = b.x; return tween(ms, t => place(b, from + (x - from) * t, b.y)); };
  function lamp(id, cls) { $(id).setAttribute('class', cls); }
  function counts() {
    const n = line.length;
    $('qtext').textContent = n === 0 ? 'Empty' : n + ' waiting';
    $('dbtext').textContent = saved + ' saved';
    $('robottext').textContent = paused ? 'Paused' : 'Working';
  }

  async function send(auto) {
    if (line.length + coming >= MAX) {
      if (!auto) say('The queue in this demo is full. ' + (paused ? 'Start the robot to clear it.' : 'Give the robot a moment.'));
      return;
    }
    coming++;
    const b = makeBox();
    await slide(b, 36, 500);
    lamp('scan', 'ok');
    if (!auto) say(paused ? 'Token is valid. The event waits safely in the queue.' : 'Token is valid. The event joins the queue.');
    coming--;
    line.push(b);
    counts();
    const spot = PICK.x - (line.length - 1) * GAP;
    await slide(b, spot, 450);
    b.ready = true;
    setTimeout(() => lamp('scan', ''), 300);
    work();
  }
  async function reject() {
    const b = makeBox();
    await slide(b, 36, 500);
    lamp('scan', 'bad');
    b.el.classList.add('no');
    say('401 Unauthorized. No token, so the event never reaches the queue.');
    await tween(600, t => { place(b, 36 - 30 * t, PICK.y + 150 * t); b.el.style.opacity = 1 - t; });
    b.el.remove();
    lamp('scan', '');
  }

  async function work() {
    if (busy || paused) return;
    busy = true;
    while (!paused && line[0]?.ready) {
      const b = line[0];
      grip(true);
      await move(PICK.x, PICK.y - 40, 650);
      await move(PICK.x, PICK.y, 260);
      grip(false);
      line.shift();
      held = b;
      boxes.append(b.el);
      counts();
      line.forEach((o, i) => { if (o.ready) slide(o, PICK.x - i * GAP, 400); });
      await move(PICK.x, PICK.y - 40, 260);
      const x = 494 + (onPallet % 3) * 41, y = 354 - Math.floor(onPallet / 3) * 39;
      await move(x, y - 40, 900);
      await move(x, y, 280);
      held = null;
      grip(true);
      stacked.append(b.el);
      saved++; onPallet++;
      counts();
      say(line.length ? 'Saved to the database. The robot takes the next event.' : 'Saved to the database. The queue is empty.');
      await move(x, y - 40, 240);
      if (onPallet === 9) {
        await move(SX + 20, 130, 450);
        await tween(900, t => $('pallet').setAttribute('transform', `translate(${220 * t} 0)`));
        stacked.replaceChildren();
        onPallet = 0;
        await tween(700, t => $('pallet').setAttribute('transform', `translate(${220 * (1 - t)} 0)`));
      }
    }
    if (!line.length) await move(300, 190, 700);
    busy = false;
    if (!paused && line[0]?.ready) work();
  }

  $('send').onclick = () => { touched = true; send(); };
  $('bad').onclick = () => { touched = true; reject(); };
  $('toggle').onclick = () => {
    touched = true;
    paused = !paused;
    lamp('lamp', paused ? 'wait' : 'ok');
    $('toggle').textContent = paused ? 'Start robot' : 'Pause robot';
    counts();
    say(paused ? 'The robot is paused. Send a few events and watch them wait.' : 'The robot is back and works through the queue.');
    work();
  };

  draw(solve(300, 190 - HANG));
  grip(true);
  counts();
  // Plays by itself until the visitor takes over.
  if (!still) {
    let n = 0;
    const visible = () => !document.hidden && $('scene').getBoundingClientRect().bottom > 0;
    setTimeout(() => send(true), 500);
    setTimeout(() => { if (!touched) send(true); }, 1500);
    const timer = setInterval(() => {
      if (touched || ++n > 30) return clearInterval(timer);
      if (visible()) send(true);
    }, 3600);
  }
})();
