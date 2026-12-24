/* The press, after the reel the owner sent: two plates turn round a ring and slam
   together through its middle. Whatever they catch multiplies, until the ring is full
   and bursts. The customer does the pressing: the fewer presses, the better. */
const PressGame = A => {
  const { g, S, clamp, calm, view } = A, PI2 = Math.PI * 2;
  const R = 330, r = 13.5, HL = 104, TH = 30, FULL = 440, H = 1 / 120, CELL = 30, N = 23, HALF = N * CELL / 2;
  const x = new Float32Array(FULL), y = new Float32Array(FULL), vx = new Float32Array(FULL), vy = new Float32Array(FULL), an = new Float32Array(FULL), born = new Float32Array(FULL);
  const head = new Int16Array(N * N), next = new Int16Array(FULL);
  const OPEN = R - TH - 6;
  let n = 0, order = 3, t = 0, acc = 0, th = 0, s = OPEN, was = OPEN, phase = 'open', pt = 0, stop = 24, presses = 0, note = '', noteT = 0, hit = 0, full = 0, boom = 0, W = 0, HH = 0, k = 1, cx = 0, cy = 0, img = null, imgKey = '';

  function begin(o) {
    order = clamp(o || 3, 1, 12); n = order; t = acc = th = presses = noteT = hit = full = boom = 0; s = was = OPEN; phase = 'open';
    for (let i = 0; i < n; i++) { const a = i / n * PI2 + .5, q = n === 1 ? 0 : 130; x[i] = Math.cos(a) * q; y[i] = Math.sin(a) * q; const b = Math.random() * PI2; vx[i] = Math.cos(b) * 150; vy[i] = Math.sin(b) * 150; an[i] = b; born[i] = -9; }
  }
  /* what is between the plates right now */
  const caught = () => { const c = Math.cos(th), d = Math.sin(th), l = []; for (let i = 0; i < n; i++) if (Math.abs(-x[i] * d + y[i] * c) < HL + r * .5 && Math.abs(x[i] * c + y[i] * d) < s + r) l.push(i); return l; };
  function down() {
    if (phase !== 'open' || full) return;
    phase = 'in'; pt = 0; presses++; stop = clamp(caught().length * r * r * 3.1 / (4 * HL), 20, 190); S.tone(180, 70, .16, .2, 'triangle');
  }
  function squeeze() {
    const l = caught(); hit = 1; S.kick();
    const from = n, c = Math.cos(th), d = Math.sin(th);
    for (const i of l) {
      for (let z = 0; z < 2 && n < FULL; z++) { const a = Math.random() * PI2; x[n] = x[i] + Math.cos(a) * 5; y[n] = y[i] + Math.sin(a) * 5; an[n] = a; born[n] = t; vx[n] = vy[n] = 0; l.push(n); n++; if (l.length > 3 * FULL) break; }
      if (n >= FULL) break;
      if (n - from >= (l.length - (n - from)) * 2) break;
    }
    for (const i of l) { const side = -x[i] * d + y[i] * c >= 0 ? 1 : -1, a = th + side * Math.PI / 2 + (Math.random() - .5) * 2.2, v = 260 + Math.random() * 420; vx[i] = Math.cos(a) * v; vy[i] = Math.sin(a) * v; born[i] = t; }
    if (n > from) { note = `+${n - from}`; S.pop(n); S.bell(440 * 2 ** (Math.min(24, presses * 2) / 12), .1); } else { note = 'פספוס'; }
    noteT = .8;
    if (n >= FULL) { full = .001; S.groan(); }
  }
  function step() {
    t += H; pt += H; was = s;
    if (phase === 'in') { const q = clamp(pt / .15); s = OPEN + (stop - OPEN) * q * q; if (q >= 1) { squeeze(); phase = 'hold'; pt = 0; } }
    else if (phase === 'hold') { if (pt > .07) { phase = 'out'; pt = 0; } }
    else if (phase === 'out') { const q = clamp(pt / .34); s = stop + (OPEN - stop) * q * (2 - q); if (q >= 1) { phase = 'open'; s = OPEN; } }
    if (phase === 'open' && !full) th += (.95 + Math.min(.75, presses * .04)) * H;
    const drag = 1 - .25 * H;
    for (let i = 0; i < n; i++) {
      const v = Math.hypot(vx[i], vy[i]); if (v < 60) { const a = v ? Math.atan2(vy[i], vx[i]) : Math.random() * PI2; vx[i] += Math.cos(a) * 200 * H; vy[i] += Math.sin(a) * 200 * H; }
      vx[i] *= drag; vy[i] *= drag; x[i] += vx[i] * H; y[i] += vy[i] * H; an[i] += (vx[i] > 0 ? 1 : -1) * Math.min(3, v * .008) * H;
    }
    for (let z = 0; z < 2; z++) { pairs(z === 0); plates(); rim(); }
  }
  function pairs(bounce) {
    head.fill(-1);
    for (let i = 0; i < n; i++) { const c = clamp((x[i] + HALF) / CELL | 0, 0, N - 1) + N * clamp((y[i] + HALF) / CELL | 0, 0, N - 1); next[i] = head[c]; head[c] = i; }
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) for (let i = head[X + N * Y]; i >= 0; i = next[i])
      for (let b = 0; b < 5; b++) {
        const X2 = X + (b === 0 ? 0 : b === 1 ? 1 : b - 3), Y2 = Y + (b < 2 ? 0 : 1); if (X2 < 0 || X2 >= N || Y2 >= N) continue;
        for (let j = b ? head[X2 + N * Y2] : next[i]; j >= 0; j = next[j]) {
          const dx = x[i] - x[j], dy = y[i] - y[j], d2 = dx * dx + dy * dy; if (d2 >= 4 * r * r) continue;
          const d = Math.sqrt(d2) || .01, ux = d2 ? dx / d : 1, uy = d2 ? dy / d : 0, o = Math.min(3, (2 * r - d) * .45);
          x[i] += ux * o; y[i] += uy * o; x[j] -= ux * o; y[j] -= uy * o;
          if (bounce) { const v = (vx[i] - vx[j]) * ux + (vy[i] - vy[j]) * uy; if (v < 0) { const q = v * .9; vx[i] -= q * ux; vy[i] -= q * uy; vx[j] += q * ux; vy[j] += q * uy; } }
        }
      }
  }
  function plates() {
    const c = Math.cos(th), d = Math.sin(th);
    for (let i = 0; i < n; i++) {
      let u = x[i] * c + y[i] * d, w = -x[i] * d + y[i] * c; if (Math.abs(w) > HL + r) continue;
      const e = u < 0 ? -1 : 1, q = u * e; if (q <= s - r || q >= s + TH + r) continue;
      const inside = q < Math.max(s, was) + TH * .45, to = inside ? s - r : s + TH + r, nu = Math.max(0, to);
      u = nu * e; x[i] = u * c - w * d; y[i] = u * d + w * c;
      const v = (vx[i] * c + vy[i] * d) * e; if (inside ? v > 0 : v < 0) { vx[i] -= 1.7 * v * e * c; vy[i] -= 1.7 * v * e * d; }
    }
  }
  function rim() {
    for (let i = 0; i < n; i++) { const d2 = x[i] * x[i] + y[i] * y[i]; if (d2 <= (R - r) * (R - r)) continue; const d = Math.sqrt(d2), ux = x[i] / d, uy = y[i] / d; x[i] = ux * (R - r); y[i] = uy * (R - r); const v = vx[i] * ux + vy[i] * uy; if (v > 0) { vx[i] -= 1.8 * v * ux; vy[i] -= 1.8 * v * uy; } }
  }
  function tick(dt) {
    noteT -= dt; hit *= 1 - Math.min(1, 7 * dt);
    if (boom) {
      boom += dt; for (let i = 0; i < n; i++) { vy[i] += 900 * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; an[i] += 5 * dt; }
      if (boom > 1.5) { A.finish(presses); boom = 0; n = 0; } return;
    }
    if (full) { full += dt; if (full > 1.1) { boom = .001; S.boom(); for (let i = 0; i < n; i++) { const a = Math.atan2(y[i], x[i]) + (Math.random() - .5) * .5, v = 500 + Math.random() * 1300; vx[i] = Math.cos(a) * v; vy[i] = Math.sin(a) * v - 250; } return; } }
    acc += dt; let c = 0; while (acc >= H && c++ < 6) { step(); acc -= H; } if (c >= 6) acc = 0;
  }
  function plate(e, heat) {
    g.save(); g.rotate(th + (e < 0 ? Math.PI : 0));
    g.fillStyle = '#8d5a22'; g.fillRect(s + TH - 4, -9, Math.max(0, R - s - TH + 8), 18); g.fillStyle = '#e0a042'; g.fillRect(s + TH - 4, -5, Math.max(0, R - s - TH + 8), 7);
    g.fillStyle = '#c4cacf'; g.strokeStyle = '#4b5157'; g.lineWidth = 3; g.beginPath(); g.roundRect(s, -HL, TH, HL * 2, 8); g.fill(); g.stroke();
    g.fillStyle = '#23272b'; g.beginPath(); g.roundRect(s + 9, -HL + 16, 12, HL * 2 - 32, 6); g.fill();
    const on = Math.round(heat * 10); for (let i = 0; i < 10; i++) { g.fillStyle = i < on ? `hsl(${48 - i * 5} 100% 55%)` : '#454b50'; g.beginPath(); g.arc(s + 15, HL - 26 - i * (HL * 2 - 52) / 9, 4, 0, PI2); g.fill(); }
    g.restore();
  }
  function draw(mode) {
    ({ W, H: HH } = view()); const idle = mode === 'idle', top = idle ? 84 : 78 + Math.min(84, Math.max(52, W * .16)) + 8, bot = idle ? 250 : 74;
    k = Math.max(.2, Math.min((W - 24) / 2, (HH - top - bot) / 2, 360) / (R + 8)); cx = W / 2; cy = top + (HH - top - bot) / 2;
    g.fillStyle = '#0b0908'; g.fillRect(0, 0, W, HH); if (mode === 'done') return;
    const heat = clamp(n / FULL), z = r * 2.35, key = A.runner() + Math.ceil(z * k * 2.6); if (key !== imgKey) { img = A.art(A.runner(), Math.ceil(z * k * 2.6)); imgKey = key; }
    g.save(); g.translate(cx, cy); g.scale(k, k);
    const sh = calm ? 0 : hit * 9 + (full ? 5 : 0); if (sh > .3) g.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh);
    if (!boom) { g.fillStyle = '#17110d'; g.beginPath(); g.arc(0, 0, R, 0, PI2); g.fill();
      if (phase === 'open' && !full) { g.save(); g.rotate(th); g.fillStyle = '#ff8a1f1c'; g.fillRect(-s, -HL, s * 2, HL * 2); g.restore(); } }
    for (let i = 0; i < n; i++) { const p = 1 + .5 * Math.exp(-(t - born[i]) * 8), q = z * p; g.save(); g.translate(x[i], y[i]); g.rotate(an[i]); g.drawImage(img, -q / 2, -q / 2, q, q); g.restore(); }
    if (!boom) {
      plate(1, heat); plate(-1, heat);
      const f = full ? clamp(full / .7) : 0; g.lineWidth = 6 + hit * 5; g.strokeStyle = `rgb(255,${255 - 170 * f | 0},${255 - 210 * f | 0})`; g.beginPath(); g.arc(0, 0, R + 3, 0, PI2); g.stroke();
      if (full) { g.lineWidth = 3; g.strokeStyle = '#fff2c4'; for (let i = 0; i < 12 * f; i++) { const a = i * 2.4, q = R + 3; g.beginPath(); g.moveTo(Math.cos(a) * (q - 16), Math.sin(a) * (q - 16)); g.lineTo(Math.cos(a + .035) * q, Math.sin(a + .035) * q); g.lineTo(Math.cos(a - .02) * (q + 17), Math.sin(a - .02) * (q + 17)); g.stroke(); } }
    } else if (boom < .22 && !calm) { g.fillStyle = `rgba(255,225,180,${.8 * (1 - boom / .22)})`; g.fillRect(-2000, -2000, 4000, 4000); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = note.startsWith('+') ? 'ltr' : 'rtl';
    if (noteT > 0) { g.globalAlpha = clamp(noteT * 3); g.font = '400 92px "Secular One",Heebo,sans-serif'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#1a0d02'; const Y = -(.8 - noteT) * 60; g.strokeText(note, 0, Y); g.fillStyle = '#fff'; g.fillText(note, 0, Y); g.globalAlpha = 1; }
    g.restore();
    if (!idle) { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d9c9b6'; g.font = '400 19px Heebo,Arial,sans-serif'; g.fillText(presses ? `לחיצות: ${presses}` : 'נוגעים במסך כדי ללחוץ', cx, Math.min(HH - 34, cy + (R + 8) * k + 32)); }
  }
  return { begin, tick, draw, down, up() {}, move() {}, score: () => n, hint: 'נוגעים כשהם בין הזרועות, ומה שנתפס מתרבה', info: () => ({ n, presses, phase, full, boom, now: caught().length }) };
};
