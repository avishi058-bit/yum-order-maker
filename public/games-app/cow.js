/* "The crazy cow". She runs away along the road between the fields, seen from behind; a finger steers her.
   Food makes her crazier and faster. Once the bar is full (or after a chili) nothing can stop her for a while.
   `art` is what she shares with the tractor game: the obstacles from הבקתה and the skies. */
window.CowGame = (A, art) => {
  const { g, S, clamp, calm } = A, PI2 = Math.PI * 2, O = '#1c1410';
  const LEN = 20, FULL = 22, LANES = [-.68, 0, .68], ROAD = 330, DEPTH = 6, FAR = 64;
  const STAGES = [
    { name: 'בורחת מהרפת', tip: 'אוכלים הכול, לא נתקעים בכלום' },
    { name: 'כל הלילה', tip: 'זהירות, טרקטורים חוצים' },
    { name: 'בוץ', tip: 'בשלולית היא מחליקה' },
    { name: 'על הבוקר', tip: 'גדר? מחפשים את הפתח' },
    { name: 'שעת צהריים', tip: 'יותר מהר, יותר רעב' },
    { name: 'השתגעה לגמרי', tip: 'עכשיו הכול ביחד' },
  ];
  let W = 800, H = 0, k = 1, side = 0, base = 0, hor = 0;
  let t, dist, speed, x, want, count, lives, safe, mad, bar, slip, level, lt, card, extra, chili, things, food, fx, nextAt, over, bump, moo, lean;

  function view() { const v = A.view(); k = Math.min(v.W / 800, v.H / 1150); side = (v.W / k - W) / 2; H = v.H / k; base = H - (H > 1250 ? 250 : 170); hor = base - Math.min(760, H * .5); }
  function begin() {
    view(); t = dist = 0; speed = 15; x = want = 0; count = 0; lives = 3; safe = 0; mad = 0; bar = 0; slip = 0; level = 1; lt = 0; card = 1.9; extra = 0; chili = true;
    things = []; food = []; fx = []; nextAt = 18; over = 0; bump = 0; moo = 5; lean = 0;
  }
  const near = z => DEPTH / (DEPTH + z), sy = p => hor + (base - hor) * p, sx = (X, p) => W / 2 + X * ROAD * p;
  const sky = l => art.skies[(l - 1) % art.skies.length], stage = () => STAGES[Math.min(level, STAGES.length) - 1];
  const move = X => { want = clamp((X / k - side - W / 2) / ROAD, -.92, .92); }, down = move, up = () => {};
  const nudge = d => { want = clamp(want + d * .34, -.92, .92); };
  const any = l => l[Math.random() * l.length | 0];

  /* One row of the road. There is always an open lane, and the food shows where it is. */
  function plan() {
    const open = Math.random() * 3 | 0, others = [0, 1, 2].filter(i => i !== open), kinds = ['one'];
    if (level > 1) kinds.push('tractor', 'two'); if (level > 2) kinds.push('mud', 'mud'); if (level > 3) kinds.push('fence', 'fence', 'two'); if (level > 5) kinds.push('tractor', 'fence');
    const kind = any(kinds), looks = ['box', 'hay', 'box', 'shesh', 'crate', 'tyre'];
    if (kind === 'one' || kind === 'mud') { const l = any(others); things.push({ kind: kind === 'mud' ? 'mud' : 'block', look: any(looks), x: LANES[l], z: FAR, r: .3 }); if (kind === 'mud' && level > 4) things.push({ kind: 'block', look: any(looks), x: LANES[others.find(o => o !== l)], z: FAR, r: .3 }); }
    if (kind === 'two') for (const l of others) things.push({ kind: 'block', look: any(looks), x: LANES[l], z: FAR, r: .3 });
    if (kind === 'fence') for (const l of others) things.push({ kind: 'fence', x: LANES[l], z: FAR, r: .33 });
    if (kind === 'tractor') { const l = any(others.filter(o => o !== 1).length ? others.filter(o => o !== 1) : others), d = LANES[l] <= 0 ? -1 : 1; things.push({ kind: 'tractor', to: LANES[l], d, x: 0, z: FAR, r: .4 }); }
    const n = 3 + (Math.random() * 3 | 0), sort = Math.random();
    for (let i = 0; i < n; i++) food.push({ k: sort < .62 ? 'burger' : sort < .82 ? 'fries' : 'cola', x: LANES[open], z: FAR - 3 + i * 3 });
    if (Math.random() < .55) { const l = LANES[Math.random() * 3 | 0]; for (let i = 0; i < 3; i++) food.push({ k: 'burger', x: l, z: FAR + 15 + i * 3 }); }
    if (chili && lt > 6) { chili = false; food.push({ k: 'chili', x: LANES[open], z: FAR + n * 3 }); }
    nextAt = dist + Math.max(17, speed * (1.02 - Math.min(.3, level * .04)) + Math.random() * 7);
  }
  function crazy() { mad = 5.5; bar = 0; S.tone(150, 420, .5, .22, 'sawtooth'); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => S.bell(f, .16), i * 70)); say('השתגעה!', 1.3); }
  const say = (s, l = 1) => fx.push({ say: s, x: W / 2, y: base - 330, l, m: l });
  function hit(o) {
    lives--; safe = 1.6; bump = 1; o.gone = 1; toss(o); S.tone(230, 120, .55, .3, 'sawtooth'); setTimeout(() => S.tone(120, 60, .3, .25, 'square'), 60);
    if (lives <= 0) { over = .001; S.boom(); }
  }
  const toss = o => { const p = near(Math.max(0, o.z)); fx.push({ o, x: sx(o.x, p), y: sy(p), vx: (o.x < x ? -1 : 1) * (380 + Math.random() * 260), vy: -900 - Math.random() * 300, a: 0, w: (Math.random() - .5) * 14, l: 1.2, m: 1.2 }); };
  function next() {
    level++; lt = 0; card = 2.2; chili = true; extra = level % 3 === 1 && lives < 3 ? 1 : 0; lives += extra; nextAt = Math.max(nextAt, dist + speed * 1.3);
    [392, 523, 659].forEach((f, i) => setTimeout(() => S.bell(f, .16), i * 90));
  }
  function tick(dt) {
    t += dt; bump *= Math.exp(-5 * dt); safe -= dt; slip -= dt; card -= dt;
    if (over) { over += dt; speed *= Math.exp(-4 * dt); if (over > 1.4) return A.finish(count); }
    else {
      lt += dt; if (lt > LEN) next(); if (mad > 0 && (mad -= dt) <= 0) { mad = 0; safe = Math.max(safe, .9); }
      const go = Math.min(44, 15 + (level - 1) * 3.4 + lt * .16) * (mad > 0 ? 1.35 : 1); speed += (go - speed) * Math.min(1, 3 * dt);
      if ((moo -= dt) < 0) { moo = 7 + Math.random() * 6; S.tone(175, 120, .55, .1, 'sawtooth'); }
      if (dist > nextAt) plan();
    }
    const was = x; x += (want - x) * Math.min(1, (slip > 0 ? 2.2 : 15) * dt); if (slip > 0) x = clamp(x + Math.sin(t * 13) * .9 * dt, -.95, .95);
    lean += (clamp((x - was) / Math.max(dt, .001) * .09, -.32, .32) - lean) * Math.min(1, 12 * dt);
    const go = speed * dt; dist += go;
    for (const o of things) { o.z -= go; if (o.kind === 'tractor') o.x = o.to + o.d * Math.max(0, o.z) * .075; }
    for (const f of food) { f.z -= go; if (mad > 0 && f.z < 16 && f.z > 0) f.x += (x - f.x) * Math.min(1, 7 * dt); }
    if (!over) {
      for (const o of things) {
        if (o.gone || o.z > .7 || o.z < -1.2 || Math.abs(o.x - x) > o.r + .13) continue;
        if (o.kind === 'mud') { if (!o.done && mad <= 0) { o.done = 1; slip = 1.1; S.tone(300, 90, .35, .2, 'triangle'); say('מחליקה!', .8); splash(); } }
        else if (mad > 0) { o.gone = 1; toss(o); count += 2; bump = Math.max(bump, .35); S.tone(140, 60, .16, .25, 'square'); fx.push({ say: '+2', x: sx(o.x, 1), y: base - 190, l: .8, m: .8 }); }
        else if (safe <= 0) { hit(o); break; }
      }
      for (const f of food) if (!f.got && f.z < .9 && f.z > -1.2 && Math.abs(f.x - x) < .3) {
        f.got = 1; if (f.k === 'chili') { crazy(); continue; }
        count++; S.pop(3 + count % 40); fx.push({ eat: f.k, x: sx(f.x, 1), y: base - 60, l: .22, m: .22 });
        if (mad <= 0 && ++bar >= FULL) crazy();
      }
    }
    things = things.filter(o => o.z > -2.6 && !o.gone); food = food.filter(f => f.z > -2.6 && !f.got);
    for (const f of fx) { f.l -= dt; if (f.vy !== undefined) { f.vy += 2300 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += (f.w || 0) * dt; } } fx = fx.filter(f => f.l > 0);
  }
  const splash = () => { for (let i = 0; i < (calm ? 0 : 14); i++) fx.push({ drop: 1, x: sx(x, 1) + (Math.random() - .5) * 90, y: base - 10, vx: (Math.random() - .5) * 700, vy: -300 - Math.random() * 500, a: 0, l: .6, m: .6 }); };

  /* ---- pictures ---- */
  const oval = (X, Y, a, b, f, r = 0, s, w = 4) => { g.beginPath(); g.ellipse(X, Y, a, b, r, 0, PI2); g.fillStyle = f; g.fill(); if (s) { g.strokeStyle = s; g.lineWidth = w; g.stroke(); } };
  const pepper = (X, Y, z) => {
    g.save(); g.translate(X, Y); g.scale(z / 100, z / 100); g.lineJoin = g.lineCap = 'round';
    const w = g.createRadialGradient(0, 0, 10, 0, 0, 80); w.addColorStop(0, '#ffd23cdd'); w.addColorStop(1, '#ff5a1f00'); g.fillStyle = w; g.fillRect(-80, -80, 160, 160);
    g.beginPath(); g.moveTo(14, -30); g.bezierCurveTo(48, -26, 40, 30, -42, 44); g.bezierCurveTo(-8, 20, -16, -22, 14, -30); g.closePath(); g.fillStyle = '#e3261a'; g.fill(); g.strokeStyle = O; g.lineWidth = 5; g.stroke();
    g.strokeStyle = '#ff9a86'; g.lineWidth = 5; g.beginPath(); g.moveTo(24, -14); g.quadraticCurveTo(26, 8, 6, 22); g.stroke(); g.strokeStyle = O; g.lineWidth = 13; g.beginPath(); g.moveTo(17, -30); g.quadraticCurveTo(18, -44, 32, -48); g.stroke(); g.strokeStyle = '#3f9a35'; g.lineWidth = 7; g.stroke(); g.restore();
  };
  function eye(X, Y, r, d) {
    oval(X, Y, r, r, '#fff', 0, O, 4);
    if (mad > 0) { g.strokeStyle = '#d8261c'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 26; i++) { const a = i * .55 + t * 10 * d, q = i / 26 * (r - 3); g.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } g.stroke(); }
    else { const a = calm ? 1 : t * 3 * d; oval(X + Math.cos(a) * r * .38, Y + Math.sin(a) * r * .38, r * .36, r * .36, O); }
  }
  /** The cow from behind, looking back at us. `z` is her size, `m` where in the gallop she is. */
  function cow(X, Y, z, m, turn) {
    const s = Math.sin(m), hop = Math.abs(s) * 13, w = '#fff';
    g.save(); g.translate(X, Y); oval(0, 2, 72 * z, 15 * z, '#00000050'); g.scale(z, z); g.rotate(turn); g.translate(0, -hop); g.lineCap = g.lineJoin = 'round';
    const leg = (q, u, thin) => { const Y_ = -6 + hop - Math.max(0, u) * 26; for (const [a, c] of [[thin + 7, O], [thin, w]]) { g.strokeStyle = c; g.lineWidth = a; g.beginPath(); g.moveTo(q * .86, -56); g.lineTo(q * 1.08, Y_ - 6); g.stroke(); } g.fillStyle = O; g.beginPath(); g.roundRect(q * 1.08 - 13, Y_ - 9, 26, 16, 5); g.fill(); };
    leg(-22, -s, 13); leg(22, s, 13);                       // the front pair, further away
    // the head, turned back
    g.save(); g.translate(0, -152 + s * 4); g.rotate(Math.sin(m * .5) * .13 - turn * 1.3);
    oval(-46, -14, 21, 10, O, .35 + s * .22, w, 3); oval(46, -14, 21, 10, w, -.35 - s * .22, O, 4);
    for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 17, -32); g.quadraticCurveTo(q * 40, -42, q * 33, -66); g.quadraticCurveTo(q * 22, -50, q * 6, -38); g.closePath(); g.fillStyle = '#e9d9a8'; g.fill(); g.strokeStyle = O; g.lineWidth = 4; g.stroke(); }
    g.beginPath(); g.roundRect(-34, -40, 68, 72, 28); g.fillStyle = w; g.fill(); g.save(); g.clip(); oval(22, -20, 22, 27, O, .2); g.restore(); g.strokeStyle = O; g.lineWidth = 4; g.stroke();
    g.strokeStyle = O; g.lineWidth = 5; g.beginPath(); for (const q of [-9, 0, 9]) { g.moveTo(q * .5, -38); g.lineTo(q * 1.3, -54 - (q ? 0 : 5)); } g.stroke();
    { const u = Math.sin(m * 1.3) * 9; g.beginPath(); g.moveTo(10, 32); g.quadraticCurveTo(44, 36 + u, 56, 56 + u); g.quadraticCurveTo(42, 68 + u, 24, 40); g.closePath(); g.fillStyle = '#ff6f7d'; g.fill(); g.lineWidth = 3.5; g.stroke(); }
    g.beginPath(); g.roundRect(-39, 6, 78, 38, 18); g.fillStyle = '#f2a3a0'; g.fill(); g.lineWidth = 4; g.stroke(); oval(-14, 22, 5, 6, '#8c4a48'); oval(14, 22, 5, 6, '#8c4a48');
    eye(-16, -10, 15, 1); eye(17, -12, 18, -1); g.restore();
    // the rump, the kerchief of הבקתה, the udder and the tail
    g.beginPath(); g.moveTo(-40, -118); g.lineTo(40, -118); g.lineTo(0, -86); g.closePath(); g.fillStyle = '#ff8a1f'; g.fill(); g.strokeStyle = O; g.lineWidth = 4; g.stroke();
    leg(-40, s, 17); leg(40, -s, 17);
    g.beginPath(); g.ellipse(0, -74, 60, 47, 0, 0, PI2); g.fillStyle = w; g.fill(); g.save(); g.clip(); for (const [a, b, c, d, r] of [[-42, -94, 26, 22, .4], [36, -58, 24, 30, .3], [6, -122, 26, 12, 0], [-26, -40, 14, 11, 0]]) oval(a, b, c, d, O, r); g.restore(); g.strokeStyle = O; g.lineWidth = 5; g.stroke();
    oval(0, -35, 19, 14, '#f2a3a0', 0, O, 4); for (const q of [-8, 8]) { g.strokeStyle = O; g.lineWidth = 9; g.beginPath(); g.moveTo(q, -24); g.lineTo(q, -17); g.stroke(); g.strokeStyle = '#f2a3a0'; g.lineWidth = 4; g.stroke(); }
    { const u = Math.sin(m * .8) * 34; for (const [a, c] of [[12, O], [5, w]]) { g.strokeStyle = c; g.lineWidth = a; g.beginPath(); g.moveTo(0, -112); g.bezierCurveTo(u * .3, -96, u * 1.3, -92, u, -56); g.stroke(); } oval(u, -48, 9, 14, O, -u * .012); }
    g.restore();
  }
  function fence() {                                        // one lane wide, 200 units
    for (const q of [-84, 0, 84]) { g.fillStyle = '#6b3f1d'; g.strokeStyle = O; g.lineWidth = 4; g.beginPath(); g.moveTo(q - 11, 4); g.lineTo(q - 11, -96); g.lineTo(q, -112); g.lineTo(q + 11, -96); g.lineTo(q + 11, 4); g.closePath(); g.fill(); g.stroke(); }
    for (const q of [-78, -40]) { g.beginPath(); g.roundRect(-112, q, 224, 20, 4); g.fillStyle = '#c98d4e'; g.fill(); g.stroke(); }
  }
  function thing(o, X, Y, p, a = 0) {
    g.save(); g.translate(X, Y); if (a) { g.translate(0, -60 * p); g.rotate(a); g.translate(0, 60 * p); }
    if (o.kind === 'mud') { g.scale(p, p); oval(0, 0, 112, 25, '#3a2010'); oval(-8, -2, 92, 18, '#5f3a1e'); oval(-30, -6, 30, 5, '#a87a4c'); oval(34, 3, 16, 3, '#a87a4c'); }
    else {
      g.scale(p * 1.5, p * 1.5); if (!a) oval(0, 1, o.kind === 'tractor' ? 92 : 56, 9, '#00000048');
      if (o.kind === 'block') art.draw[o.look](0, 0);
      else if (o.kind === 'fence') { g.scale(.68, .68); fence(); }
      else { if (o.d > 0) g.scale(-1, 1); if (!calm) g.translate(0, -Math.abs(Math.sin(t * 16)) * 3); art.draw.tractor(-95, 0); }
    }
    g.restore();
  }
  function scene() {
    const L = sky(level), P = sky(Math.max(1, level - 1)), u = level === 1 ? 1 : clamp(lt / 1.4), l = g.createLinearGradient(0, 0, 0, hor), c = i => art.mix(P.sky[i], L.sky[i], u);
    [0, .45, .8, 1].forEach((q, i) => l.addColorStop(q, c(i))); g.fillStyle = l; g.fillRect(0, 0, W, hor + 2);
    if (L.stars) { g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { g.globalAlpha = .35 + .5 * Math.abs(Math.sin(i * 7 + (calm ? 0 : t * 1.4))); g.beginPath(); g.arc((i * 197.3) % W, (i * 131.7) % (hor * .85), 1.6 + i % 3, 0, PI2); g.fill(); } g.globalAlpha = 1; }
    const r = Math.min(112, hor * .22), Y = hor - r * 1.12, w = g.createRadialGradient(W / 2, Y, r * .8, W / 2, Y, r * 2.4); w.addColorStop(0, L.sun + 'cc'); w.addColorStop(1, L.sun + '00'); g.fillStyle = w; g.fillRect(0, 0, W, hor); A.logo(W / 2, Y, r);   // the logo is the sun she runs to
    for (const [col, amp, q, up_] of [[L.far, 46, 1.9, 34], [L.near, 24, 2.7, 14]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, hor + 2); for (let X = 0; X <= W; X += 40) g.lineTo(X, hor - up_ - amp * .5 * (1 + Math.sin(X * .011 * q + q * 3 - x * .35))); g.lineTo(W, hor + 2); g.fill(); }
    // the ground: stripes of field and road that come closer
    const step = 5, rows = 22, off = dist % (step * 2), dark = L.dark || 0; g.fillStyle = '#c98524'; g.fillRect(0, hor, W, H - hor);
    for (let i = rows; i >= -1; i--) {
      const z1 = i * step - off, z2 = z1 + step; if (z2 < -4) continue; const p1 = near(Math.max(z1, -4)), p2 = near(z2), a = sy(p1), b = sy(p2), o = i & 1;
      g.fillStyle = o ? '#d9982f' : '#c5831f'; g.fillRect(0, b, W, a - b + 1);
      const quad = (l_, r_, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(sx(l_, p2), b); g.lineTo(sx(r_, p2), b); g.lineTo(sx(r_, p1), a + 1); g.lineTo(sx(l_, p1), a + 1); g.fill(); };
      quad(-1.24, 1.24, o ? '#5f8a34' : '#52792b'); quad(-1.08, 1.08, o ? '#94613a' : '#8a5832'); quad(-.42, -.3, o ? '#7b4c2a' : '#734626'); quad(.3, .42, o ? '#7b4c2a' : '#734626');
    }
    // along the road: cypresses, bales, and the signs of הבקתה
    const gap = 9, first = Math.ceil((dist - 3) / gap);
    for (let i = first + 7; i >= first; i--) for (const d of [-1, 1]) {
      const z = i * gap - dist, p = near(z), X = sx(d * (1.62 + (i * 37 % 5) * .09), p), Y_ = sy(p), kind = (i * 7 + (d > 0 ? 3 : 0)) % 5; if (z < -3 || X < -190 || X > W + 190) continue;
      g.save(); g.translate(X, Y_); g.scale(p * 1.5, p * 1.5);
      if (kind < 2) { oval(0, 0, 40, 9, '#00000040'); g.fillStyle = '#4a2f1a'; g.fillRect(-6, -30, 12, 32); g.beginPath(); g.moveTo(0, -250); g.bezierCurveTo(52, -130, 44, -26, 0, -20); g.bezierCurveTo(-44, -26, -52, -130, 0, -250); g.fillStyle = '#28502c'; g.fill(); g.beginPath(); g.moveTo(-4, -226); g.bezierCurveTo(-34, -130, -32, -50, -8, -34); g.bezierCurveTo(-20, -100, -14, -160, -4, -226); g.fillStyle = '#3f7540'; g.fill(); }
      else if (kind === 2) art.draw.hay(0, 0);
      else { g.fillStyle = O; g.fillRect(-5, -120, 10, 122); art.sign[kind === 3 ? 'diamond' : (i & 1) ? 'round' : 'vinyl'](0, -146, 40); }
      g.restore();
    }
    if (dark) { g.fillStyle = `rgba(6,8,26,${dark * u})`; g.fillRect(0, hor, W, H - hor); }
  }
  const text = (s, X, Y, z, f = '#ffd23c') => { g.font = `400 ${z}px "Secular One",Heebo,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = s[0] === '+' ? 'ltr' : 'rtl'; g.lineJoin = 'round'; g.lineWidth = z * .2; g.strokeStyle = '#1a0d02'; g.strokeText(s, X, Y, W - 50); g.fillStyle = f; g.fillText(s, X, Y, W - 50); };
  function draw(mode) {
    view(); g.save(); g.scale(k, k); if (side > .5) { g.fillStyle = '#0b0908'; g.fillRect(0, 0, W + side * 2, H); g.translate(side, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); }
    if (bump > .02 && !calm) g.translate((Math.random() - .5) * 24 * bump, (Math.random() - .5) * 24 * bump);
    scene();
    const list = [...things, ...food].sort((a, b) => b.z - a.z), m = dist * 1.15, X = sx(x, 1); let done = false;
    const me = () => {
      done = true;
      if (mad > 0) { const w = g.createRadialGradient(X, base - 90, 30, X, base - 90, 210); w.addColorStop(0, '#ffb020cc'); w.addColorStop(1, '#ff3b2200'); g.fillStyle = w; g.fillRect(X - 210, base - 300, 420, 420);
        if (!calm) for (let i = 0; i < 9; i++) { const u = (t * 2.4 + i / 9) % 1, a = Math.sin(i * 5) * 62; oval(X + a, base - 8 + u * 70, 17 * (1 - u), 24 * (1 - u), i % 2 ? '#ff5a1f' : '#ffc928'); } }
      else if (!calm && mode === 'play') for (let i = 0; i < 4; i++) { const u = (t * 2 + i / 4) % 1; oval(X + (i % 2 ? 44 : -44) + (i - 1.5) * 8, base + u * 34, 9 + u * 18, 6 + u * 10, `rgba(226,190,140,${.45 * (1 - u)})`); }
      if (safe <= 0 || over || mad > 0 || (safe * 12 | 0) % 2) cow(X, base, 1.12, mode === 'play' ? m : (calm ? 0 : t * 9), over ? Math.min(1.4, over * 2) : lean + (slip > 0 ? Math.sin(t * 14) * .3 : 0));
    };
    for (const o of list) {
      if (!done && o.z < 0) me();
      const p = near(o.z), a = sx(o.x, p), b = sy(p); g.globalAlpha = clamp((FAR + 18 - o.z) / 10);
      if (o.k) { oval(a, b + 2, 34 * p, 8 * p, '#00000045'); const Y = b - (50 + (calm ? 0 : Math.sin(t * 5 + o.z) * 6)) * p; o.k === 'chili' ? pepper(a, Y, 118 * p) : A.food(o.k, a, Y, 98 * p, 0); }
      else thing(o, a, b, p);
      g.globalAlpha = 1;
    }
    if (!done) me();
    if (mad > 0 && !calm) { g.strokeStyle = '#ffffff70'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 14; i++) { const a = i / 14 * PI2 + (t * 9 | 0), q = 430 + (i * 53 + t * 900) % 190; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * q * .8, hor + 160 + Math.sin(a) * q * 1.25); g.lineTo(W / 2 + Math.cos(a) * (q + 70) * .8, hor + 160 + Math.sin(a) * (q + 70) * 1.25); g.stroke(); } }
    for (const f of fx) { const u = clamp(f.l / f.m); if (f.o) thing(f.o, f.x, f.y, 1, f.a || .001); else if (f.drop) oval(f.x, f.y, 9 * u + 2, 9 * u + 2, '#5f3a1e'); else if (f.eat) A.food(f.eat, f.x + (X - f.x) * (1 - u), f.y - (1 - u) * 90, 98 * u + 8, (1 - u) * 3); else { g.globalAlpha = clamp(f.l * 3); text(f.say, f.x, f.y - (1 - u) * 60, f.say[0] === '+' ? 60 : 84); g.globalAlpha = 1; } }
    if (mode === 'play') {
      A.hearts(lives, 58, 205); g.textBaseline = 'middle'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = '700 28px Heebo,Arial,sans-serif'; g.fillStyle = '#fff'; g.fillText(`שלב ${level}`, W - 80, 205);
      const w = 300, part = mad > 0 ? mad / 5.5 : bar / FULL; g.fillStyle = '#0b0908a6'; g.beginPath(); g.roundRect(W / 2 - w / 2 - 6, 306, w + 12, 42, 21); g.fill();       // how crazy she is
      if (part > .02) { const l = g.createLinearGradient(W / 2 + w / 2, 0, W / 2 - w / 2, 0); l.addColorStop(0, '#ffc928'); l.addColorStop(1, '#e3261a'); g.fillStyle = l; const q = Math.max(30, w * part); g.beginPath(); g.roundRect(W / 2 + w / 2 - q, 312, q, 30, 15); g.fill(); }
      g.fillStyle = '#fff'; g.font = '700 23px Heebo,Arial,sans-serif'; g.fillText(mad > 0 ? 'משוגעת!' : 'מד השיגעון', W / 2, 328);
      if (card > 0) { const Y = hor - 90; g.globalAlpha = clamp(card * 3); g.fillStyle = '#0b0908c4'; g.beginPath(); g.roundRect(W / 2 - 300, Y - 88, 600, 176 + extra * 48, 30); g.fill(); g.font = '400 62px "Secular One",Heebo,sans-serif'; g.fillStyle = '#ff8a1f'; g.fillText(level > STAGES.length ? `שלב ${level}` : stage().name, W / 2, Y - 34, 560); g.font = '700 36px Heebo,Arial,sans-serif'; g.fillStyle = '#fff'; g.fillText(stage().tip, W / 2, Y + 40, 560); if (extra) { g.fillStyle = '#ffd23c'; g.fillText('קיבלת לב נוסף', W / 2, Y + 94, 560); } g.globalAlpha = 1; }
    }
    g.restore();
  }
  /** Her picture for the menu. */
  const portrait = (X, Y, z) => { const a = [t, mad]; t = .35; mad = 1; cow(X, Y, z, 1.1, -.12); [t, mad] = a; };
  t = mad = 0;
  return { begin, tick, draw, down, up, move, nudge, portrait, pepper, score: () => count, hint: 'מזיזים את הפרה באצבע ואוכלים הכול', info: () => ({ count, lives, t, x, things, food, speed, level, mad, bar, slip }) };
};
