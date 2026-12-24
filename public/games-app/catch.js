/* "Catch the order". Parts fall from the hatch; the bun catches only what is on the slip.
   With a real order the slip is that order, changes included. */
window.CatchGame = A => {
  const { g, S, clamp, calm } = A, PI2 = Math.PI * 2;
  const NAME = { patty: 'קציצה', veggie: 'קציצה צמחונית', chicken: "קריספי צ'יקן", lettuce: 'חסה', tomato: 'עגבנייה', onion: 'בצל', pickles: 'חמוצים', aioli: 'איולי', cheddar: "צ'דר טבעוני", egg: 'ביצת עין', roastbeef: 'רוסטביף', jam: 'ריבת בצל', pepperjam: 'ריבת פלפלים', maple: 'מייפל', garlic: 'קונפי שום', fried: 'בצל מטוגן', peanut: 'חמאת בוטנים', lotus: 'לוטוס', rings: 'טבעות בצל', jalapeno: 'חלפניו' };
  const THICK = { patty: 26, veggie: 26, chicken: 30, lettuce: 15, rings: 22, fried: 14, egg: 14, roastbeef: 17, garlic: 14, pickles: 14, jalapeno: 18 };
  const TRAPS = ['lettuce', 'tomato', 'onion', 'pickles', 'egg', 'rings', 'jalapeno', 'cheddar'], JUNK = ['boot', 'tire'];
  let list = [{ name: 'קלאסי', parts: ['patty', 'lettuce', 'tomato', 'onion', 'pickles', 'aioli'] }];
  let W = 780, H = 0, k = 1, left = 0, base = 0;
  let t, bx, want, items, stack, need, idx, done, lives, wait, closing, over, note, noteT, bump, bits, since;

  function view() { const v = A.view(); k = Math.min(v.W / 780, v.H / 1150); W = 780; H = v.H / k; left = (v.W / k - 780) / 2; base = H - (H > 1250 ? 250 : 190); }
  const recipe = () => list[idx % list.length];
  function next() { stack = []; need = recipe().parts.slice(); closing = 0; items = items.filter(i => i.out); wait = .5; since = 0; }
  function begin() { view(); t = 0; bx = want = 390; items = []; idx = done = 0; lives = 3; over = 0; note = ''; noteT = 0; bump = 0; bits = []; next(); }
  const move = X => { want = clamp(X / k - left, 80, 700); }, down = move, up = () => {};
  const nudge = d => { want = clamp(want + d * 90, 80, 700); };
  const top = () => base - 40 - stack.reduce((s, p) => s + (THICK[p.k] || 11), 0);

  function spawn() {
    const falling = items.filter(i => !i.out).map(i => i.k), open = need.filter(q => !falling.includes(q));
    let q;
    if (open.length && (Math.random() < .56 || since > 2)) { q = open[Math.random() * open.length | 0]; since = 0; }
    else { const no = TRAPS.filter(z => !recipe().parts.includes(z)); q = !no.length || Math.random() < .3 ? JUNK[Math.random() * 2 | 0] : no[Math.random() * no.length | 0]; since++; }
    let X; do X = 110 + Math.random() * 560; while (items.some(i => !i.out && i.y < 640 && Math.abs(i.x - X) < 150) && Math.random() < .9);
    items.push({ k: q, x: X, y: 500, a: (Math.random() - .5) * .5, w: (Math.random() - .5) * 1.6, v: Math.min(760, 330 + done * 34 + t * 2) * (.9 + Math.random() * .2) });
    wait = Math.max(.42, .95 - done * .06 - t * .003);
  }
  const say = s => { note = s; noteT = 1.1; };
  function tick(dt) {
    t += dt; noteT -= dt; bump *= Math.exp(-6 * dt); bx = want;                       // glued to the finger, no easing
    if (over) { over += dt; if (over > 1.2) return A.finish(done); }
    else if (closing) { closing += dt; if (closing > 1) { idx++; next(); } }
    else if ((wait -= dt) <= 0) spawn();
    const T = top();
    for (const i of items) {
      if (i.out) { i.vy += 2200 * dt; i.x += i.vx * dt; i.y += i.vy * dt; i.a += i.w * dt * 4; continue; }
      const was = i.y; i.y += i.v * dt; i.a += i.w * dt;
      if (closing || over || was > T + 24 || i.y < T - 14 || Math.abs(i.x - bx) > 98) continue;
      const at = need.indexOf(i.k);
      if (at >= 0) {
        need.splice(at, 1); stack.push({ k: i.k, dx: clamp((i.x - bx) * .22, -14, 14) }); i.gone = 1; S.pop(4 + stack.length * 5);
        if (!need.length) { closing = .001; done++; [523, 659, 784].forEach((f, z) => setTimeout(() => S.bell(f, .14), 260 + z * 90)); if (!calm) for (let z = 0; z < 26; z++) { const a = Math.random() * PI2, p = 200 + Math.random() * 420; bits.push({ x: bx, y: T, vx: Math.cos(a) * p, vy: Math.sin(a) * p - 380, l: 1, c: ['#ffd23c', '#ff8a1f', '#6fae3a', '#fff'][z % 4], a }); } }
      } else {
        i.out = 1; i.vx = (i.x < bx ? -1 : 1) * (220 + Math.random() * 160); i.vy = -620; i.w = 5;
        if (JUNK.includes(i.k)) say('זה לא אוכל!'); else if (recipe().parts.includes(i.k)) { continue; } else say(`בלי ${NAME[i.k]}!`);
        lives--; bump = 1; S.tone(190, 80, .3, .28, 'square'); if (lives <= 0) { over = .001; S.boom(); }
      }
    }
    items = items.filter(i => !i.gone && i.y < H + 120);
    for (const b of bits) { b.vy += 1300 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt; } bits = bits.filter(b => b.l > 0);
  }

  const O = '#2a1508';
  const el = (X, Y, a, b, f, s = O, w = 3) => { g.beginPath(); g.ellipse(X, Y, a, b, 0, 0, PI2); g.fillStyle = f; g.fill(); if (w) { g.strokeStyle = s; g.lineWidth = w; g.stroke(); } };
  const blob = (f, hi) => { g.beginPath(); g.moveTo(-62, 0); g.bezierCurveTo(-66, -13, -30, -9, 0, -10); g.bezierCurveTo(34, -13, 68, -9, 62, 2); g.bezierCurveTo(58, 13, 40, 4, 28, 9); g.bezierCurveTo(12, 17, -4, 5, -20, 10); g.bezierCurveTo(-40, 16, -58, 10, -62, 0); g.fillStyle = f; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); g.strokeStyle = hi; g.lineWidth = 3; g.beginPath(); g.moveTo(-44, -3); g.quadraticCurveTo(-20, -7, 6, -4); g.stroke(); };
  const slab = (f, d, h) => { g.beginPath(); g.roundRect(-70, -h / 2, 140, h, h * .45); g.fillStyle = f; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); g.fillStyle = d; for (const [a, b] of [[-48, 2], [-22, -4], [4, 4], [30, -3], [52, 3]]) { g.beginPath(); g.ellipse(a, b, 6, 2.6, .3, 0, PI2); g.fill(); } };
  const DRAW = {
    patty: () => slab('#5b3a2e', '#3c241b', 28), veggie: () => slab('#8a6a35', '#5f7a33', 28),
    chicken: () => { g.beginPath(); for (let i = 0; i <= 30; i++) { const a = i / 30 * PI2, q = 1 + .07 * Math.sin(i * 4.7); g.lineTo(Math.cos(a) * 70 * q, Math.sin(a) * 17 * q); } g.closePath(); g.fillStyle = '#d98f32'; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); g.fillStyle = '#f3bd66'; for (const q of [-44, -18, 10, 38]) { g.beginPath(); g.ellipse(q, -4, 9, 3.5, .2, 0, PI2); g.fill(); } },
    lettuce: () => { g.beginPath(); g.moveTo(-76, -4); for (let i = 0; i < 8; i++) g.quadraticCurveTo(-76 + i * 19 + 9.500, i % 2 ? -17 : -12, -76 + (i + 1) * 19, -4); for (let i = 8; i > 0; i--) g.quadraticCurveTo(-76 + i * 19 - 9.500, 17, -76 + (i - 1) * 19, 3); g.closePath(); g.fillStyle = '#6fae3a'; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#a6d86f'; g.beginPath(); g.moveTo(-56, -2); g.quadraticCurveTo(0, -9, 56, -2); g.stroke(); },
    tomato: () => { el(0, 2, 60, 15, '#b8281c'); el(0, -2, 60, 14, '#e2392b'); for (const q of [-34, -12, 12, 34]) el(q, -2, 8, 5, '#ff8f6b', '', 0); },
    onion: () => { el(0, 0, 58, 14, '#f4e6f2', '#7b3f73'); el(0, 0, 42, 9, '#f4e6f2', '#b073a8'); el(0, 0, 24, 5, '#f4e6f2', '#b073a8'); },
    // three round slices with a crinkled edge and seeds
    pickles: () => { for (const q of [-44, 0, 44]) {
      g.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * PI2, z = i % 2 ? 1.08 : .94; g.lineTo(q + Math.cos(a) * 23 * z, Math.sin(a) * 12 * z); } g.closePath(); g.fillStyle = '#8f9a2a'; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke();
      el(q, -1, 16, 7.500, '#dcd977', '', 0); for (const [a, b] of [[-8, -1], [0, -4], [8, -1], [-3, 3], [5, 3]]) el(q + a, b, 2, 1.300, '#8f8a2c', '', 0); } },
    // one whole pepper: dark green, shiny, with a stem and a red tip
    jalapeno: () => {
      const body = () => { g.beginPath(); g.moveTo(-46, -11); g.bezierCurveTo(-10, -19, 34, -14, 72, 12); g.bezierCurveTo(34, 17, -8, 16, -46, 9); g.quadraticCurveTo(-54, -1, -46, -11); g.closePath(); };
      g.lineCap = 'round'; for (const [w, c] of [[11, O], [5, '#8fbf4a']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(-50, -2); g.quadraticCurveTo(-64, -3, -70, -13); g.stroke(); }
      body(); g.fillStyle = '#0f7a35'; g.fill(); g.save(); g.clip(); g.fillStyle = '#d3301f'; g.beginPath(); g.ellipse(74, 12, 30, 24, 0, 0, PI2); g.fill(); g.restore();
      body(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#7fe08a'; g.lineWidth = 4; g.beginPath(); g.moveTo(-34, -7); g.quadraticCurveTo(-2, -12, 28, -4); g.stroke(); },
    rings: () => { for (const q of [-30, 30]) { g.lineWidth = 17; g.strokeStyle = O; g.beginPath(); g.ellipse(q, 0, 28, 10, 0, 0, PI2); g.stroke(); g.lineWidth = 11; g.strokeStyle = '#eaa040'; g.beginPath(); g.ellipse(q, 0, 28, 10, 0, 0, PI2); g.stroke(); } },
    fried: () => { g.lineCap = 'round'; for (const [w, c] of [[11, O], [6, '#c98a3a']]) { g.lineWidth = w; g.strokeStyle = c; for (const q of [-46, -18, 12, 40]) { g.beginPath(); g.moveTo(q - 18, 4); g.quadraticCurveTo(q, -14, q + 20, 3); g.stroke(); } } },
    cheddar: () => { g.beginPath(); g.moveTo(-72, -5); g.lineTo(72, -5); g.lineTo(66, 4); g.lineTo(38, 5); g.lineTo(18, 19); g.lineTo(-4, 5); g.lineTo(-66, 4); g.closePath(); g.fillStyle = '#ffc22e'; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); },
    egg: () => { g.beginPath(); g.moveTo(-64, 2); g.bezierCurveTo(-60, -16, -20, -12, 6, -13); g.bezierCurveTo(50, -15, 72, -2, 58, 8); g.bezierCurveTo(30, 18, -50, 18, -64, 2); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); el(0, -5, 21, 11, '#ffb52e', '#d98a12'); },
    roastbeef: () => { for (const [q, c] of [[-34, '#a8453f'], [2, '#bf5a50'], [36, '#a8453f']]) { g.beginPath(); g.moveTo(q - 32, 7); g.quadraticCurveTo(q - 16, -17, q, 1); g.quadraticCurveTo(q + 14, 13, q + 30, -5); g.lineTo(q + 30, 7); g.quadraticCurveTo(q, 17, q - 32, 7); g.fillStyle = c; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); } },
    garlic: () => { for (const q of [-40, -8, 24, 48]) { g.beginPath(); g.moveTo(q - 14, 6); g.quadraticCurveTo(q - 4, -16, q + 14, 4); g.quadraticCurveTo(q, 13, q - 14, 6); g.fillStyle = '#f0dba6'; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); } },
    aioli: () => blob('#fff6df', '#fff'), jam: () => blob('#7a3140', '#c07585'), pepperjam: () => blob('#d3341f', '#ff9a80'), maple: () => blob('#b5651d', '#f0b060'), peanut: () => blob('#c9954f', '#f0cd95'), lotus: () => blob('#9a5a24', '#dba066'),
    boot: () => { g.beginPath(); g.moveTo(-26, -46); g.lineTo(14, -46); g.lineTo(14, -2); g.quadraticCurveTo(52, 2, 52, 26); g.lineTo(-28, 26); g.closePath(); g.fillStyle = '#6b4a2b'; g.fill(); g.strokeStyle = O; g.lineWidth = 4; g.stroke(); g.fillStyle = '#1c120b'; g.fillRect(-31, 25, 86, 10); g.strokeStyle = '#e9d9a8'; g.lineWidth = 4; for (const q of [-34, -22, -10]) { g.beginPath(); g.moveTo(-4, q); g.lineTo(13, q + 3); g.stroke(); } },
    tire: () => { el(0, 0, 44, 44, '#1d1916', '#000'); g.strokeStyle = '#4a423b'; g.lineWidth = 7; for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; g.beginPath(); g.moveTo(Math.cos(a) * 33, Math.sin(a) * 33); g.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); g.stroke(); } el(0, 0, 22, 22, '#ff8a1f', '#fff', 4); el(0, 0, 7, 7, '#1d1916', '', 0); }
  };
  const part = (q, X, Y, s = 1, a = 0) => { g.save(); g.translate(X, Y); g.rotate(a); g.scale(s, s); (DRAW[q] || DRAW.aioli)(); g.restore(); };
  function bun(X, Y, up_) {
    g.save(); g.translate(X, Y); g.strokeStyle = O; g.lineWidth = 4;
    if (up_) { g.beginPath(); g.moveTo(-78, 0); g.bezierCurveTo(-84, -46, -46, -66, 0, -66); g.bezierCurveTo(46, -66, 84, -46, 78, 0); g.closePath(); g.fillStyle = '#e2a653'; g.fill(); g.stroke(); g.fillStyle = '#f8d58d'; for (const [a, b, c] of [[-46, -30, -.5], [-20, -48, -.2], [10, -38, .1], [34, -48, .4], [54, -24, .7], [-6, -20, 0]]) { g.beginPath(); g.ellipse(a, b, 6, 3.4, c, 0, PI2); g.fill(); } }
    else { g.beginPath(); g.roundRect(-78, -30, 156, 34, [5, 5, 17, 17]); g.fillStyle = '#dd9d4b'; g.fill(); g.stroke(); g.fillStyle = '#f3cd8f'; g.fillRect(-72, -28, 144, 7); }
    g.restore();
  }
  function scene() {                                        // inside the truck: planks, awning, the logo as the sign
    g.fillStyle = '#3a2214'; g.fillRect(-left, 0, W + left * 2, H); g.fillStyle = '#2e1a0f'; for (let Y = 0; Y < H; Y += 74) g.fillRect(-left, Y, W + left * 2, 5);
    g.fillStyle = '#4a2d1b'; for (let i = 0; i < H / 74; i++) g.fillRect(((i * 317) % 780), i * 74 + 30, 90, 4);
    const r = Math.min(165, (base - 720) * .45), Y = (base + 560) / 2 - 20; if (r > 60) { g.fillStyle = '#00000055'; g.beginPath(); g.arc(390, Y + 10, r + 6, 0, PI2); g.fill(); A.logo(390, Y, r); }
    for (let i = -Math.ceil(left / 78); i < 10 + left / 78; i++) { g.fillStyle = i % 2 ? '#ff8a1f' : '#fff7ec'; g.beginPath(); g.moveTo(i * 78, 440); g.lineTo(i * 78 + 78, 440); g.lineTo(i * 78 + 78, 482); g.arc(i * 78 + 39, 482, 39, 0, Math.PI); g.fill(); }
    g.fillStyle = '#00000040'; g.fillRect(-left, 432, W + left * 2, 9);
    g.fillStyle = '#c9803a'; g.fillRect(-left, base + 22, W + left * 2, H); g.fillStyle = '#e0a058'; g.fillRect(-left, base + 22, W + left * 2, 16); g.fillStyle = '#a8662a'; for (let Y2 = base + 78; Y2 < H; Y2 += 52) g.fillRect(-left, Y2, W + left * 2, 4);
  }
  function slip() {
    const p = recipe().parts, left_ = need.slice(), m = p.length, w = Math.min(716, Math.max(420, m * 104 + 50)), s = Math.min(.62, (w - 40) / m / 150), st = (w - 40) / m, X0 = 390 - w / 2;
    g.fillStyle = '#fff7e6'; g.beginPath(); g.roundRect(X0, 296, w, 122, 12); g.fill();
    g.fillStyle = '#2a1508'; g.font = '400 31px "Secular One",Heebo,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(recipe().name, 390, 320, w - 40);
    p.forEach((q, i) => {                                   // right to left, ticked off once caught
      const X = X0 + w - 20 - st * (i + .5), z = left_.indexOf(q), got = z < 0; if (!got) left_.splice(z, 1);
      g.globalAlpha = got ? .28 : 1; part(q, X, 370, s); g.globalAlpha = 1;
      if (got) { g.strokeStyle = '#2f8a2c'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(X - 13, 370); g.lineTo(X - 3, 381); g.lineTo(X + 16, 356); g.stroke(); }
    });
  }
  function draw(mode) {
    view(); g.save(); g.scale(k, k); g.translate(left, 0); if (bump > .02 && !calm) g.translate((Math.random() - .5) * 20 * bump, 0);
    scene();
    g.fillStyle = '#5b5f63'; g.beginPath(); g.roundRect(bx - 104, base + 4, 208, 15, 7); g.fill(); g.fillStyle = '#aab0b5'; g.fillRect(bx - 98, base + 4, 196, 5);     // tray
    const fly = closing > .55 ? (closing - .55) / .45 : 0, oy = -fly * fly * 900; bun(bx, base + oy);
    let Y = base - 30 + oy; for (const p of stack) { const h = THICK[p.k] || 11; Y -= h / 2; part(p.k, bx + p.dx, Y); Y -= h / 2; }
    if (closing) bun(bx, Y + 4 - Math.max(0, .28 - closing) * 900, true);
    for (const i of items) if (i.y > 455) part(i.k, i.x, i.y, 1, i.a);
    // the awning again, so parts come out from behind it
    g.save(); g.beginPath(); g.rect(-left, 432, W + left * 2, 90); g.clip(); for (let i = -Math.ceil(left / 78); i < 10 + left / 78; i++) { g.fillStyle = i % 2 ? '#ff8a1f' : '#fff7ec'; g.beginPath(); g.moveTo(i * 78, 440); g.lineTo(i * 78 + 78, 440); g.lineTo(i * 78 + 78, 482); g.arc(i * 78 + 39, 482, 39, 0, Math.PI); g.fill(); } g.restore();
    if (mode !== 'done') slip();
    for (const b of bits) { g.globalAlpha = clamp(b.l * 2); g.fillStyle = b.c; g.save(); g.translate(b.x, b.y); g.rotate(b.a + b.l * 6); g.fillRect(-8, -5, 16, 10); g.restore(); g.globalAlpha = 1; }
    if (noteT > 0) { g.globalAlpha = clamp(noteT * 3); g.font = '400 58px "Secular One",Heebo,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#1a0d02'; g.strokeText(note, 390, base - 330); g.fillStyle = '#ffd23c'; g.fillText(note, 390, base - 330); g.globalAlpha = 1; }
    if (mode === 'play') A.hearts(lives, 58, 205);
    g.restore();
  }
  const setRecipes = r => { const ok = (r || []).filter(q => q?.name && Array.isArray(q.parts) && q.parts.length).slice(0, 12).map(q => ({ name: String(q.name).slice(0, 40), parts: q.parts.filter(p => NAME[p]) })).filter(q => q.parts.length); if (ok.length) list = ok; };
  return { begin, tick, draw, down, up, move, nudge, setRecipes, score: () => done, part, bun, hint: 'מזיזים באצבע, תופסים רק מה שברשימה', info: () => ({ done, lives, t, items, need, bx, top: top(), closing }) };
};
