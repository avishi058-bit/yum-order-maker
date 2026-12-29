/* "The crazy cow". She breaks out of the yard of הבקתה and runs away along the road between the fields, seen from behind; a finger steers her.
   Food makes her crazier and faster. Once the bar is full (or after a chili) nothing can stop her for a while.
   `art` is what she shares with the tractor game: the obstacles from הבקתה and the skies. */
window.CowGame = (A, art) => {
  const { g, S, clamp, calm } = A, PI2 = Math.PI * 2, O = '#1c1410';
  const LEN = 20, RAMP = 4.5, FULL = 22, LANES = [-.68, 0, .68], SPOTS = [-.68, -.34, 0, .34, .68], ROAD = 330, DEPTH = 6, FAR = 64;
  const STAGES = [
    { name: 'בורחת מהבקתה', tip: 'אוכלים הכול, לא נתקעים בכלום' },
    { name: 'כל הלילה', tip: 'תרנגולות, בוץ ואוכל שמטעה' },
    { name: 'חציר מתגלגל', tip: 'גדר, ודברים נופלים מהשמיים' },
    { name: 'על הבוקר', tip: 'לא הכול נשאר במקום' },
    { name: 'שעת צהריים', tip: 'יותר מהר, יותר רעב' },
    { name: 'השתגעה לגמרי', tip: 'כמה רחוק היא תגיע?' },
  ];
  let W = 800, H = 0, k = 1, side = 0, base = 0, hor = 0;
  let t, dist, speed, x, want, count, lives, safe, mad, bar, slip, level, lt, card, extra, chili, things, food, fx, nextAt, last, lastX, lastT, fresh, surAt, surT, surNew, surWas, zigs, zig, zigLen, easy, burst, over, bump, moo, lean, out;

  function view() { const v = A.view(); k = Math.min(v.W / 800, v.H / 1150); side = (v.W / k - W) / 2; H = v.H / k; base = H - (H > 1250 ? 250 : 170); hor = base - Math.min(760, H * .5); }
  function begin() {
    view(); t = dist = 0; speed = 15; x = want = 0; count = 0; lives = 3; safe = 0; mad = 0; bar = 0; slip = 0; level = 1; lt = 0; card = 0; extra = 0; chili = true;
    things = [{ kind: 'gate', x: 0, z: 21, r: 0 }]; food = []; fx = []; nextAt = 1e9; last = 0; lastX = 0; lastT = 1; fresh = surNew = surWas = null; surAt = 1e9; surT = -9; zigs = []; zig = 0; easy = false; burst = -1; out = false; music.beat = 0; music.at = 0; over = 0; bump = 0; moo = 5; lean = 0;
  }
  const near = z => DEPTH / (DEPTH + z), sy = p => hor + (base - hor) * p, sx = (X, p) => W / 2 + X * ROAD * p;
  const sky = l => art.skies[(l - 1) % art.skies.length], stage = () => STAGES[Math.min(level, STAGES.length) - 1];
  const move = X => { want = clamp((X / k - side - W / 2) / ROAD, -.92, .92); }, down = move, up = () => {};
  const nudge = d => { want = clamp(want + d * .34, -.92, .92); };
  const any = l => l[Math.random() * l.length | 0];
  // the first level is the gentle one; the second one starts at its pace and picks up over RAMP seconds
  const ramp = s => level === 1 ? 0 : level === 2 ? Math.min(1, s / RAMP) : 1;
  const cruise = s => { const slow = 15 + (level === 1 ? s : LEN) * .16, u = ramp(s); return u ? slow + (Math.min(52, 19 + (level - 1) * 4 + s * .2) - slow) * u : slow; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  // half the width of each thing on the road, in road units: what is drawn is what hits
  const HALF = { shesh: 47 * 1.5 / ROAD, crate: 44 * 1.5 / ROAD, box: 44 * 1.5 / ROAD, tyre: 44 * 1.5 / ROAD }, EDGE = 1.15;

  /* ---- sound: a runaway little oom-pah band, in time with her legs, and her own voice ---- */
  const live = () => S.on && S.ac && S.ac.state === 'running' ? S.ac : null;
  function play(f, at, len, vol, type, f2) {
    const a = S.ac, o = a.createOscillator(), q = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + len);
    q.gain.setValueAtTime(.0001, at); q.gain.exponentialRampToValueAtTime(vol, at + .008); q.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(q).connect(a.destination); o.start(at); o.stop(at + len + .02);
  }
  let hiss = null;
  function noise(at, len, vol, freq, type = 'highpass') {
    const a = S.ac; if (!hiss) { hiss = a.createBuffer(1, a.sampleRate * .6, a.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), b = a.createBiquadFilter(), q = a.createGain(); s.buffer = hiss; b.type = type; b.frequency.value = freq; q.gain.setValueAtTime(vol, at); q.gain.exponentialRampToValueAtTime(.0001, at + len); s.connect(b).connect(q).connect(a.destination); s.start(at); s.stop(at + len);
  }
  const music = {
    beat: 0, at: 0,
    // sixteen bars of eighths, 0 = rest; the numbers are notes (60 = C)
    tune: [[67, 0, 64, 65, 67, 0, 72, 0], [71, 69, 67, 0, 65, 0, 62, 0], [65, 0, 62, 64, 65, 0, 71, 0], [69, 67, 66, 67, 64, 0, 0, 0],
      [67, 0, 64, 65, 67, 0, 72, 0], [74, 72, 71, 72, 76, 0, 72, 0], [71, 74, 71, 67, 69, 71, 72, 74], [72, 0, 67, 0, 72, 0, 0, 0],
      [76, 76, 75, 76, 79, 0, 76, 0], [74, 74, 73, 74, 77, 0, 74, 0], [71, 72, 74, 71, 67, 69, 71, 67], [72, 76, 79, 76, 72, 0, 0, 0],
      [76, 76, 75, 76, 79, 0, 76, 0], [77, 76, 74, 72, 71, 0, 67, 0], [68, 69, 70, 71, 72, 73, 74, 75], [76, 0, 79, 0, 72, 0, 60, 0]],
    chords: [48, 43, 43, 48, 48, 48, 43, 48, 48, 50, 43, 48, 48, 43, 43, 48],
    step() {
      const a = live(); if (!a) { this.at = 0; return; } if (this.at < a.currentTime - .05) this.at = a.currentTime + .03;
      while (this.at < a.currentTime + .12) {
        const i = this.beat % 128, bar = i >> 3, n = i & 7, len = 60 / (Math.min(262, 158 + (speed - 15 - 4 * ramp(lt)) * 2.6) * (mad > 0 ? 1.12 : 1)) / 2, up_ = mad > 0 ? 2 + (this.beat >> 4 & 1) : 0, hz = q => 440 * 2 ** ((q + up_ - 69) / 12), at = this.at, q = this.tune[bar][n], c = this.chords[bar];
        if (q) { play(hz(q), at, len * 1.25, .05, 'square', mad > 0 ? hz(q) * (n % 4 === 3 ? 1.12 : .97) : 0); if (mad > 0 || level > 2) play(hz(q + 12), at, len * .8, .018, 'sawtooth'); }
        if (n % 4 === 0) play(hz(n ? c - 5 : c), at, len * 1.6, .16, 'triangle'); else if (n % 2 === 0) for (const z of c === 43 ? [55, 59, 65] : c === 50 ? [57, 62, 65] : [55, 60, 64]) play(hz(z), at, len * .55, .02, 'square');
        noise(at, .03, n % 2 ? .02 : .035, 7000); if (n % 4 === 2) noise(at, .09, .07, 1800); if (mad > 0 && n % 2) play(845, at, .07, .05, 'square');   // and a cowbell when she is crazy
        this.at += len; this.beat++;
      }
    },
  };
  /** "Mooo": a buzz through a mouth that opens and closes. `hurt` is short, high and shaky. */
  function mooing(vol = .3, hurt = false) {
    const a = live(); if (!a) return; const at = a.currentTime, len = hurt ? .75 : 1.15, o = a.createOscillator(), m = a.createBiquadFilter(), m2 = a.createBiquadFilter(), q = a.createGain(), w = a.createOscillator(), wg = a.createGain(), b = hurt ? 235 : 128 + Math.random() * 22;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(b * .86, at); o.frequency.linearRampToValueAtTime(b * 1.25, at + len * .3); o.frequency.linearRampToValueAtTime(b * (hurt ? .7 : .82), at + len);
    w.frequency.value = hurt ? 13 : 6; wg.gain.value = hurt ? 16 : 4; w.connect(wg).connect(o.frequency);
    m.type = 'lowpass'; m.Q.value = 5; m.frequency.setValueAtTime(230, at); m.frequency.linearRampToValueAtTime(230, at + len * .16); m.frequency.linearRampToValueAtTime(hurt ? 1100 : 760, at + len * .42); m.frequency.linearRampToValueAtTime(330, at + len);
    m2.type = 'peaking'; m2.frequency.value = 520; m2.gain.value = 9; q.gain.setValueAtTime(.0001, at); q.gain.exponentialRampToValueAtTime(vol, at + .09); q.gain.setValueAtTime(vol, at + len * .65); q.gain.exponentialRampToValueAtTime(.0001, at + len);
    o.connect(m).connect(m2).connect(q).connect(a.destination); for (const z of [o, w]) { z.start(at); z.stop(at + len + .05); }
  }
  /** What she ran into: wood, tin or rubber. */
  function crash(o, soft) {
    const a = live(); if (!a) return; const at = a.currentTime, v = soft ? .5 : 1;
    if (o.kind === 'chick') { for (const [d, f] of [[0, 900], [.07, 1250], [.16, 1040]]) play(f, at + d, .11, .2 * v, 'sawtooth', f * 1.5); noise(at, .2, .12 * v, 3000); return; }
    noise(at, .22, .34 * v, 700, 'lowpass'); play(150, at, .2, .34 * v, 'sine', 48);
    if (o.kind === 'fence' || o.kind === 'gate' || o.look === 'shesh' || o.look === 'bales') for (const [d, f] of [[0, 330], [.05, 245], [.11, 410]]) play(f, at + d, .07, .22 * v, 'square', f * .6);
    else if (o.kind === 'tractor' || o.look === 'box' || o.look === 'crate') for (const [d, f] of [[0, 940], [.03, 1310], [.09, 720], [.16, 1130]]) play(f, at + d, .3, .1 * v, 'triangle', f * .97);
    else play(110, at, .35, .3 * v, 'sine', 240);           // boing
  }
  /* She breaks the gate, and the game begins. */
  function escape(o) {
    out = true; o.broken = true; bump = .8; card = 2.1; nextAt = dist + 4; last = dist; crash(o); mooing(.3); say('ברחה!', 1.1);
    for (let i = 0; i < (calm ? 6 : 13); i++) fx.push({ plank: 1, x: W / 2 + (Math.random() - .5) * 460, y: base - 40 - Math.random() * 130, vx: (Math.random() - .5) * 1300, vy: -500 - Math.random() * 900, a: Math.random() * 3, w: (Math.random() - .5) * 16, l: 1.4, m: 1.4, s: 70 + Math.random() * 90 });
  }

  /* One row of the road, always with a way through. A walled row leaves one narrow gap, somewhere across the road, that
     gets tighter from level to level. Surprises leave that gap too, and are settled well before she is there. Food usually
     leads through, but sometimes it is bait. A zigzag is a few walled rows in a quick beat, with nothing else around it. */
  const block = (kind, a, b, more) => { if (b - a > .02) things.push({ kind, x: (a + b) / 2, r: (b - a) / 2, z: FAR, ...more }); };
  const walls = (a, b, look) => { const more = look === 'rails' ? { kind: 'fence' } : { look }; block('wall', -EDGE, a, more); block('wall', b, EDGE, more); };
  /* A gentle row, all of the first level and the first one of the second: a single thing to get around, and the food shows
     the open lane. Now and then there is more food further on, so the next row leaves that lane alone. */
  function gentle() {
    const open = any([0, 1, 2]), l = any([0, 1, 2].filter(i => i !== open && i !== burst)), look = any(['box', 'box', 'shesh', 'crate', 'tyre']);
    block('block', LANES[l] - HALF[look], LANES[l] + HALF[look], { look });
    const n = 3 + (Math.random() * 3 | 0), k = Math.random(), what = k < .62 ? 'burger' : k < .82 ? 'fries' : 'cola';
    for (let i = 0; i < n; i++) food.push({ k: what, x: LANES[open], z: FAR - 3 + i * 3 });
    burst = -1; if (level === 1 && Math.random() < .55) { burst = Math.random() * 3 | 0; for (let i = 0; i < 3; i++) food.push({ k: 'burger', x: LANES[burst], z: FAR + 15 + i * 3 }); }
    if (chili && lt > 6) { chili = false; food.push({ k: 'chili', x: LANES[open], z: FAR + n * 3 }); }
    easy = false; lastX = LANES[open]; lastT = 1; last = dist + FAR; nextAt = dist + Math.max(17, (level === 1 ? speed : cruise(RAMP)) * .98 + Math.random() * 7);
  }
  function plan() {
    if (level === 1 || easy) return gentle();
    // in the second level rows are spaced for the pace she is about to reach
    const v = mad > 0 ? speed : Math.max(speed, cruise(level === 2 ? Math.max(RAMP, lt + 1.5) : lt + 1.5)), deep = level - 1 + Math.min(1, lt / LEN), hw = .13 + Math.max(.16, .3 - deep * .035) / 2;
    if (!zig && zigs.length && t >= zigs[0] && lt < LEN - 6) { zigs.shift(); zigLen = Math.min(4, 2 + (level - 2 >> 1)); zig = zigLen + 2; }   // the rows, and an easy one before and after
    const inZig = zig > 1 && zig < zigLen + 2, calmRow = zig && !inZig, beat = zig > 2;
    let sur = null;
    if (!zig && t >= surAt) {
      const can = ['chick', 'fall', 'jump'].slice(0, Math.max(0, level - 1)).filter(q => q !== surWas);
      if (can.length) { sur = can.includes(surNew) ? surNew : any(can); surWas = sur; surNew = null; surT = t; surAt = t + rnd(6, 10) - Math.min(1.5, (level - 2) * .5); }
    }
    const kinds = ['one', 'two', 'two', 'tractor', 'mud']; if (level > 2) kinds.push('fence', 'hay', 'hay'); if (level > 3) kinds.push('two', 'fence', 'tractor');
    let kind = calmRow ? 'one' : inZig ? 'zig' : sur ? 'sur' : fresh || any(kinds); if (!zig && !sur) fresh = null;
    const T = beat ? Math.max(.75, 1.02 - (deep - 1) * .05) : Math.max(.76, .9 - deep * .05) + Math.random() * .08 + (kind === 'mud' ? .7 : 0);   // more room after mud, she slides
    const gap = v * T, lead = v * .5, prev = last - dist;
    // where the gap is: away from the last one, so she has to aim; in a zigzag from one side to the other only if there is time
    let gx = lastX + rnd(.35, .9) * (Math.random() < .5 ? -1 : 1); if (Math.abs(gx) > .7) gx = clamp(2 * lastX - gx, -.7, .7);
    if (kind === 'zig') gx = any(SPOTS.filter(q => { const d = Math.abs(q - lastX); return d > .5 && (d < .8 || lastT >= .9); })) ?? (lastX > 0 ? -.34 : .34);
    const shut = [], looks = ['shesh', 'crate', 'box', 'tyre'], stacks = ['shesh', 'crate', 'box'];
    if (kind === 'two' || kind === 'fence' || kind === 'zig') walls(gx - hw, gx + hw, kind === 'fence' ? 'rails' : any(stacks));
    if (kind === 'hay') {                                   // the bale is the end of one wall, and rolls there from across the gap
      const d = gx > 0 ? -1 : 1, R = 45 * 1.5 / ROAD, to = gx + d * (hw + R), look = any(stacks);
      block('wall', d > 0 ? -EDGE : gx + hw, d > 0 ? gx - hw : EDGE, { look }); block('wall', d > 0 ? to + R : -EDGE, d > 0 ? EDGE : to - R, { look });
      things.push({ kind: 'hay', from: to - d * .55, to, x: to - d * .55, z1: v, z2: v * .45, z: FAR, r: R });
    }
    if (kind === 'sur') {
      const d = Math.abs(gx) > .3 ? -Math.sign(gx) : Math.random() < .5 ? -1 : 1, R = sur === 'chick' ? .25 : HALF.crate, to = gx + d * (hw + R), from = sur === 'chick' ? d * 1.5 : sur === 'jump' ? gx - d * (hw - R) : to;
      walls(gx - hw - (d < 0 ? 2 * R : 0), gx + hw + (d > 0 ? 2 * R : 0), any(stacks));
      const z0 = Math.min(FAR, v * 1.25); things.push({ kind: sur, look: any(['crate', 'shesh', 'box']), d, from, to, x: from, z0, z1: sur === 'chick' ? v * 1.1 : sur === 'fall' ? z0 : v * .9, z2: v * .65, z: FAR, r: R });
    }
    if (kind === 'one' || kind === 'mud' || kind === 'tractor') {
      const l = kind === 'tractor' ? any([0, 2]) : Math.random() * 3 | 0, others = [0, 1, 2].filter(i => i !== l); let free = any(others);
      if (kind === 'one') { const look = any(looks); block('block', LANES[l] - HALF[look], LANES[l] + HALF[look], { look }); shut.push(LANES[l]); }
      if (kind === 'mud') { block('mud', LANES[l] - 112 / ROAD, LANES[l] + 112 / ROAD); if (level > 4) { const m = any(others), look = any(looks); block('block', LANES[m] - HALF[look], LANES[m] + HALF[look], { look }); shut.push(LANES[m]); free = others.find(i => i !== m); } }
      if (kind === 'tractor') { things.push({ kind: 'tractor', to: LANES[l], d: l ? 1 : -1, x: 0, z: FAR, r: 95 * 1.5 / ROAD }); shut.push(LANES[l]); }
      gx = LANES[free];
    } else { const side = [-1, 1].map(q => gx + q * (hw + .3)).filter(q => Math.abs(q) <= .9); shut.push(...side); }
    // the food: through the gap, from where the last row's food ends until it is time to leave for the next one
    const k = Math.random(), what = k < .62 ? 'burger' : k < .82 ? 'fries' : 'cola', put = (X, z) => food.push({ k: what, x: X, z, born: t });
    let from = FAR - lead + 1;
    if (!zig && shut.length && Math.random() < .55) {     // bait instead of the end of the last trail
      const bx = any(shut), cut = FAR - lead - 10, gone = food.filter(f => f.z > cut && f.k !== 'chili').length; food = food.filter(f => f.z <= cut || f.k === 'chili');
      for (let i = 0, z = FAR - lead; i < clamp(gone, 2, 4) && z > prev + 4; i++, z -= 3) put(bx, z);
      from = FAR + 2;
    }
    let n = 3 + (Math.random() * 3 | 0) + (Math.random() < .35 ? 3 : 0); const room = Math.max(0, FAR + gap - lead - from), step = clamp(room / (n - 1), 1.2, 3); n = Math.min(n, Math.floor(room / step) + 1);
    for (let i = 0; i < n; i++) put(gx, from + i * step);
    if (chili && lt > 6) { chili = false; food.push({ k: 'chili', x: gx, z: from + n * step, born: t }); }
    if (zig) zig--;
    lastX = gx; lastT = T; last = dist + FAR; nextAt = dist + gap;
  }
  function crazy() { mad = 5.5; bar = 0; mooing(.27); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => S.bell(f, .16), i * 70)); say('השתגעה!', 1.3); }
  /** The short call of a surprise, as it shows itself. */
  function warn(o) {
    const a = live(); if (!a) return; const at = a.currentTime;
    if (o.kind === 'chick') for (const [d, f] of [[0, 620], [.09, 560], [.2, 830]]) play(f, at + d, .07, .11, 'square', f * .65);
    else if (o.kind === 'fall') play(1600, at, .5, .09, 'sine', 320);
    else play(200, at, .3, .16, 'triangle', 700);
  }
  const say = (s, l = 1) => fx.push({ say: s, x: W / 2, y: base - 330, l, m: l });
  function hit(o) {
    lives--; safe = 1.6; bump = 1; o.gone = 1; toss(o); crash(o); mooing(.3, true);
    if (lives <= 0) { over = .001; S.boom(); }
  }
  const toss = o => { const p = near(Math.max(0, o.z)); fx.push({ o, x: sx(o.x, p), y: sy(p), vx: (o.x < x ? -1 : 1) * (380 + Math.random() * 260), vy: -900 - Math.random() * 300, a: 0, w: calm && o.kind === 'chick' ? 0 : (Math.random() - .5) * 14, l: 1.2, m: 1.2 }); };
  function next() {
    level++; lt = 0; card = 2.2; chili = true; extra = level % 4 === 1 && lives < 3 ? 1 : 0; lives += extra; if (!zig) nextAt = Math.max(nextAt, dist + speed * 1.3); easy = level === 2;
    fresh = { 2: 'tractor', 3: 'hay', 4: 'fence' }[level]; surNew = { 2: 'chick', 3: 'fall', 4: 'jump' }[level]; if (level < 5) surAt = Math.max(surT + 5, t + rnd(1, 3));   // what is new comes early
    zigs = [t + rnd(4, 8)]; if (Math.random() < .5) zigs.push(t + rnd(11, 13.5));
    [392, 523, 659].forEach((f, i) => setTimeout(() => S.bell(f, .16), i * 90));
  }
  function tick(dt) {
    t += dt; if (!over) music.step(); bump *= Math.exp(-5 * dt); safe -= dt; slip -= dt; card -= dt;
    if (over) { over += dt; speed *= Math.exp(-4 * dt); if (over > 1.4) return A.finish(count); }
    else {
      if (out) lt += dt; if (lt > LEN) next(); if (mad > 0 && (mad -= dt) <= 0) { mad = 0; safe = Math.max(safe, .9); }
      const go = cruise(lt) * (mad > 0 ? 1.35 : 1); speed += (go - speed) * Math.min(1, 3 * dt);
      if ((moo -= dt) < 0) { moo = 6 + Math.random() * 6; mooing(.2); }
      if (dist > nextAt) plan();
    }
    const was = x; x += (want - x) * Math.min(1, (slip > 0 ? 2.2 : 15) * dt); if (slip > 0) x = clamp(x + Math.sin(t * 13) * .9 * dt, -.95, .95);
    lean += (clamp((x - was) / Math.max(dt, .001) * .09, -.32, .32) - lean) * Math.min(1, 12 * dt);
    const go = speed * dt; dist += go;
    for (const o of things) { o.z -= go; if (o.kind === 'tractor') o.x = o.to + o.d * Math.max(0, o.z) * .075; if (o.z2 !== undefined) { const u = clamp((o.z1 - o.z) / (o.z1 - o.z2)); o.u = u; o.x = o.from + (o.to - o.from) * (o.kind === 'chick' ? u : u * u * (3 - 2 * u)); if (o.z0 && !o.cued && o.z <= o.z0) { o.cued = 1; warn(o); } } }
    for (const f of food) { f.z -= go; if (mad > 0 && f.z < 16 && f.z > 0) f.x += (x - f.x) * Math.min(1, 7 * dt); }
    if (!over) {
      for (const o of things) {
        if (o.kind === 'gate') { if (!o.broken && o.z < .9) escape(o); continue; }
        if (o.gone || o.z > .7 || o.z < -1.2 || Math.abs(o.x - x) > o.r + .13) continue;
        if (o.kind === 'mud') { if (!o.done && mad <= 0) { o.done = 1; slip = 1.1; S.tone(520, 130, .5, .2, 'sine'); if (live()) noise(S.ac.currentTime, .3, .25, 900, 'bandpass'); say('מחליקה!', .8); splash(); } }
        else if (mad > 0) { o.gone = 1; toss(o); count += 2; bump = Math.max(bump, .35); crash(o, true); fx.push({ say: '+2', x: sx(o.x, 1), y: base - 190, l: .8, m: .8 }); }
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
  /* The owner's cow: four steps of the gallop in one picture, all with the head at the same place. */
  const herd = new Image(), FW = 371, FH = 497, EYES = [[99, 94, 20, 21], [148, 109, 27, 26]]; herd.onload = () => A.redraw?.(); herd.src = 'cow.webp';
  function cow(X, Y, z, m, turn) {
    if (!herd.complete || !herd.naturalWidth) return drawn(X, Y, z, m, turn);
    const u = m * .72 / (Math.PI / 2), i = Math.floor(u) % 4, e = z * .5, air = i % 2 ? 1 : 0;
    g.save(); g.translate(X, Y); oval(6 * z, 3, (air ? 58 : 74) * z, 14 * z, '#00000050'); g.rotate(turn); g.translate(-212 * e, (-484 - air * 14) * e); g.scale(e, e);
    g.drawImage(herd, i * FW, 0, FW, FH, 0, 0, FW, FH);
    if (mad > 0) for (const [a, b, rx, ry] of EYES) { g.save(); g.translate(a, b); g.scale(rx / 20, ry / 20); oval(0, 0, 20, 20, '#fff', 0, O, 3); g.strokeStyle = '#d8261c'; g.lineWidth = 4; g.beginPath(); for (let j = 0; j < 30; j++) { const w = j * .55 + (calm ? 0 : t * 11), q = j / 30 * 17; g.lineTo(Math.cos(w) * q, Math.sin(w) * q); } g.stroke(); g.restore(); }
    if (mad > 0 && !calm) for (let j = 0; j < 4; j++) { const v = (t * 1.7 + j / 4) % 1; oval(52 - v * 70 - (j % 2) * 14, 122 - v * 46, 7 + v * 20, 7 + v * 16, `rgba(255,255,255,${.75 * (1 - v)})`); }   // steam from her nose
    g.restore();
  }
  /** Drawn by hand, until the picture is here. From behind, looking back at us; `z` is her size, `m` where in the gallop she is. */
  function drawn(X, Y, z, m, turn) {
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
  function fence(w) {                                       // exactly as wide as what it blocks
    const n = Math.max(1, Math.round(w / 90));
    for (let i = 0; i <= n; i++) { const q = -w / 2 + 11 + (w - 22) * i / n; g.fillStyle = '#6b3f1d'; g.strokeStyle = O; g.lineWidth = 4; g.beginPath(); g.moveTo(q - 9, 4); g.lineTo(q - 9, -96); g.lineTo(q, -112); g.lineTo(q + 9, -96); g.lineTo(q + 9, 4); g.closePath(); g.fill(); g.stroke(); }
    for (const q of [-78, -40]) { g.beginPath(); g.roundRect(-w / 2, q, w, 20, 4); g.fillStyle = '#c98d4e'; g.fill(); g.stroke(); }
  }
  /** A row of things from הבקתה, side by side, filling exactly the width that hits. */
  function stack(look, w) {
    const half = look === 'shesh' ? 47 : 44, n = Math.max(1, Math.round(w / 135)), q = w / n;
    for (let i = 0; i < n; i++) { g.save(); g.translate(-w / 2 + q * (i + .5), 0); g.scale(q / (half * 2), 1.5); art.draw[look](0, 0); g.restore(); }
  }
  function hen(d, m) {                                      // running towards -d
    g.save(); g.scale(-d, 1); g.lineCap = g.lineJoin = 'round'; const hop = calm ? 0 : Math.abs(Math.sin(m)) * 10, s = calm ? 0 : Math.sin(m);
    g.strokeStyle = '#e8871e'; g.lineWidth = 5; g.beginPath(); g.moveTo(-6, -22 - hop); g.lineTo(-10 - s * 9, 0); g.moveTo(6, -22 - hop); g.lineTo(10 + s * 9, 0); g.stroke();
    g.translate(0, -hop);
    g.beginPath(); g.moveTo(-18, -44); g.lineTo(-34, -72); g.lineTo(-22, -66); g.lineTo(-20, -78); g.lineTo(-6, -52); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = O; g.lineWidth = 4; g.stroke();
    oval(-2, -36, 25, 20, '#fff', 0, O, 4); oval(-6, -36 - s * 5, 13, 9, '#e8dcc8', -.3 - s * .5, O, 3);
    for (const q of [8, 15, 22]) oval(q, -77 + (q === 15 ? -3 : 0), 5, 6, '#e3261a', 0, O, 2.5);
    oval(15, -62, 14, 15, '#fff', 0, O, 4); g.beginPath(); g.moveTo(26, -66); g.lineTo(42, -60); g.lineTo(26, -54); g.closePath(); g.fillStyle = '#ffb020'; g.fill(); g.lineWidth = 3; g.stroke(); oval(19, -65, 3, 3, O);
    g.restore();
  }
  /** "Look out": a sign that stays big enough to read from far away. */
  function alarm(X, Y, q) {
    g.save(); g.translate(X, Y); g.scale(q, q); oval(0, 0, 30, 30, '#ffd23c', 0, O, 7); g.fillStyle = '#d8261c'; g.beginPath(); g.roundRect(-5, -19, 10, 23, 5); g.fill(); g.beginPath(); g.arc(0, 14, 6, 0, PI2); g.fill(); g.restore();
  }
  function chevrons(Y, d, q) {
    g.save(); g.translate(0, Y); g.scale(d * q, q); g.lineJoin = g.lineCap = 'round';
    for (const X of [-6, 26]) { g.beginPath(); g.moveTo(X - 12, -20); g.lineTo(X + 12, 0); g.lineTo(X - 12, 20); g.strokeStyle = O; g.lineWidth = 17; g.stroke(); g.strokeStyle = '#ffd23c'; g.lineWidth = 9; g.stroke(); }
    g.restore();
  }
  /** The way out of הבקתה: two posts with a sign and bulbs over the road, and a wooden gate that will not hold her. */
  function gate(o, X, Y, p) {
    g.save(); g.translate(X, Y); g.scale(p, p); g.lineJoin = g.lineCap = 'round';
    const rail = (a, b, y) => { g.beginPath(); g.roundRect(a, y, b - a, 26, 5); g.fillStyle = '#c98d4e'; g.fill(); g.strokeStyle = O; g.lineWidth = 5; g.stroke(); };
    for (const d of [-1, 1]) { rail(d < 0 ? -1500 : 372, d < 0 ? -372 : 1500, -150); rail(d < 0 ? -1500 : 372, d < 0 ? -372 : 1500, -84); for (let i = 0; i < 6; i++) { const q = d * (520 + i * 170); g.fillStyle = '#6b3f1d'; g.beginPath(); g.roundRect(q - 13, -190, 26, 194, 6); g.fill(); g.stroke(); } }
    if (!o.broken) {
      for (let i = 0; i < 11; i++) { const q = -340 + i * 62; g.beginPath(); g.moveTo(q, 0); g.lineTo(q, -176); g.lineTo(q + 29, -200); g.lineTo(q + 58, -176); g.lineTo(q + 58, 0); g.closePath(); g.fillStyle = i % 2 ? '#c98d4e' : '#b87a3c'; g.fill(); g.strokeStyle = O; g.lineWidth = 5; g.stroke(); }
      rail(-345, 345, -158); rail(-345, 345, -52); g.strokeStyle = O; g.lineWidth = 34; g.beginPath(); g.moveTo(-325, -42); g.lineTo(325, -145); g.stroke(); g.strokeStyle = '#c98d4e'; g.lineWidth = 24; g.stroke();
      g.fillStyle = '#fff7ec'; g.beginPath(); g.roundRect(-92, -132, 184, 66, 8); g.fill(); g.strokeStyle = O; g.lineWidth = 5; g.stroke(); g.fillStyle = '#d8261c'; g.font = '400 42px "Secular One",Heebo,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('לא לברוח!', 0, -97, 168);
    }
    for (const d of [-1, 1]) { g.fillStyle = '#6b3f1d'; g.strokeStyle = O; g.lineWidth = 6; g.beginPath(); g.roundRect(d * 372 - 24, -560, 48, 566, 9); g.fill(); g.stroke(); }
    g.fillStyle = '#8a4b1a'; g.beginPath(); g.roundRect(-430, -600, 860, 62, 12); g.fill(); g.stroke();
    for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, q = -372 + 744 * u, y = -532 + 200 * u * (1 - u); g.fillStyle = '#ffd77a55'; g.beginPath(); g.arc(q, y + 18, 34, 0, PI2); g.fill(); g.fillStyle = O; g.fillRect(q - 5, y - 6, 10, 14); g.fillStyle = '#fff1bd'; g.beginPath(); g.ellipse(q, y + 20, 9, 13, 0, 0, PI2); g.fill(); }
    A.logo(0, -640, 128); g.strokeStyle = '#ff8a1f'; g.lineWidth = 8; g.beginPath(); g.arc(0, -640, 128, 0, PI2); g.stroke(); g.restore();
  }
  /** What moves by itself: the rolling bale and the surprises. `a` is set once it has been sent flying. */
  function alive(o, p, a) {
    const q = Math.max(1, .4 / p), aim = a ? 0 : (o.to - o.x) * ROAD;
    if (o.kind === 'hay') {
      g.save(); g.scale(1.5, 1.5); g.translate(0, -44); if (!calm) g.rotate((o.x - o.from) * ROAD / 68); art.draw.hay(0, 44); g.restore();
      if (!a && Math.abs(o.to - o.x) > .02) chevrons(-168, o.to > o.from ? 1 : -1, q);
      return;
    }
    if (!a && o.z > o.z0) { if (o.kind === 'jump') { g.scale(1.5, 1.5); art.draw[o.look](0, 0); } return; }
    if (o.kind === 'chick') {
      if (a || o.z <= o.z1) for (let i = 0; i < 3; i++) { g.save(); g.translate((i - 1) * o.r * ROAD * .55, i % 2 ? -8 : 0); g.scale(1, 1.35); hen(o.d, t * 22 + i * 2); g.restore(); }
    } else if (o.kind === 'fall') {
      const u = a ? 1 : o.u; if (!a && u < 1) oval(0, 0, o.r * ROAD * (.35 + .65 * u), 8 + 14 * u, '#000000a0', 0, '#ffd23c', 4);
      g.save(); g.translate(0, -(1 - u * u) * 520); g.scale(1.5, 1.5); art.draw[o.look](0, 0); g.restore();
    } else {
      const u = a ? 1 : o.u || 0, shake = !calm && !a && o.z > o.z1 ? Math.sin(t * 70) * 7 : 0;
      g.save(); g.translate(shake, -Math.sin(Math.PI * u) * 110); g.scale(1.5, 1.5); art.draw[o.look](0, 0); g.restore();
    }
    if (a || o.z < o.z2 * .7) return;
    alarm(o.kind === 'chick' ? (o.d - o.x) * ROAD : aim, o.kind === 'fall' && o.u < 1 ? -70 : -190, q);
    if (o.kind === 'jump' && calm && o.u < 1) chevrons(-120, o.to > o.from ? 1 : -1, q);
  }
  function thing(o, X, Y, p, a = 0) {
    if (o.kind === 'gate') return gate(o, X, Y, p);
    g.save(); g.translate(X, Y); if (a) { g.translate(0, -60 * p); g.rotate(a); g.translate(0, 60 * p); }
    if (o.kind === 'mud') { g.scale(p, p); oval(0, 0, 112, 25, '#3a2010'); oval(-8, -2, 92, 18, '#5f3a1e'); oval(-30, -6, 30, 5, '#a87a4c'); oval(34, 3, 16, 3, '#a87a4c'); }
    else {
      const w = o.r * 2 * ROAD; g.scale(p, p);
      if (!a && o.kind !== 'fall' && (o.kind !== 'chick' || o.z <= o.z1)) oval(0, 1, w / 2, 12, '#00000048');
      if (o.kind === 'wall') stack(o.look, w);
      else if (o.kind === 'fence') fence(w);
      else if (o.kind === 'block') { g.scale(1.5, 1.5); art.draw[o.look](0, 0); }
      else if (o.kind === 'tractor') { g.scale(1.5, 1.5); if (o.d > 0) g.scale(-1, 1); if (!calm) g.translate(0, -Math.abs(Math.sin(t * 16)) * 3); art.draw.tractor(-95, 0); }
      else alive(o, p, a);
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
      if (safe <= 0 || over || mad > 0 || (safe * 12 | 0) % 2) cow(X, base, 1.34, mode === 'play' ? m : (calm ? 0 : t * 9), over ? Math.min(1.4, over * 2) : lean + (slip > 0 ? Math.sin(t * 14) * .3 : 0));
    };
    for (const o of list) {
      if (!done && o.z < 0) me();
      const p = near(o.z), a = sx(o.x, p), b = sy(p); g.globalAlpha = clamp((FAR + 18 - o.z) / 10) * (o.born === undefined ? 1 : clamp((t - o.born) * 4));
      if (o.k) { oval(a, b + 2, 34 * p, 8 * p, '#00000045'); const Y = b - (50 + (calm ? 0 : Math.sin(t * 5 + o.z) * 6)) * p; o.k === 'chili' ? pepper(a, Y, 118 * p) : A.food(o.k, a, Y, 98 * p, 0); }
      else thing(o, a, b, p);
      g.globalAlpha = 1;
    }
    if (!done) me();
    if (mad > 0 && !calm) { g.strokeStyle = '#ffffff70'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 14; i++) { const a = i / 14 * PI2 + (t * 9 | 0), q = 430 + (i * 53 + t * 900) % 190; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * q * .8, hor + 160 + Math.sin(a) * q * 1.25); g.lineTo(W / 2 + Math.cos(a) * (q + 70) * .8, hor + 160 + Math.sin(a) * (q + 70) * 1.25); g.stroke(); } }
    for (const f of fx) { const u = clamp(f.l / f.m); if (f.o) thing(f.o, f.x, f.y, 1, f.a || .001); else if (f.plank) { g.save(); g.translate(f.x, f.y); g.rotate(f.a); g.beginPath(); g.roundRect(-f.s / 2, -12, f.s, 24, 4); g.fillStyle = '#c98d4e'; g.fill(); g.strokeStyle = O; g.lineWidth = 4; g.stroke(); g.restore(); } else if (f.drop) oval(f.x, f.y, 9 * u + 2, 9 * u + 2, '#5f3a1e'); else if (f.eat) A.food(f.eat, f.x + (X - f.x) * (1 - u), f.y - (1 - u) * 90, 98 * u + 8, (1 - u) * 3); else { g.globalAlpha = clamp(f.l * 3); text(f.say, f.x, f.y - (1 - u) * 60, f.say[0] === '+' ? 60 : 84); g.globalAlpha = 1; } }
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
  const portrait = (X, Y, z) => { const a = [t, mad]; t = .35; mad = 1; cow(X, Y, z, .5, -.06); [t, mad] = a; };
  t = mad = 0;
  return { begin, tick, draw, down, up, move, nudge, portrait, pepper, score: () => count, hint: 'מזיזים את הפרה באצבע ואוכלים הכול', info: () => ({ count, lives, t, x, things, food, speed, level, mad, bar, slip }) };
};
