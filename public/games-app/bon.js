/* "הבונים נכנסים". The player is the cook: order slips come in from the kitchen printer with real dishes from the menu,
   and he builds each burger by its slip before the time on it runs out.
   BonRules is the whole game without a screen (so bots can play it in the tests); BonGame draws it. */
(() => {
  /* ---- the menu. The pictures, their sizes and the order of the layers are the site's: src/lib/burgerStack.ts (kept in step by bonGame.test.ts) ---- */
  /* [how much it adds to the height, x, y, width, height of the picture]; the bun is 184 wide */
  const LAYERS = {
    bot: [31, -92.7, -46.1, 185.3, 46.4], aioli: [3, -96.1, -26.9, 192.1, 51.9], patty: [37, -98.5, -58.9, 196.2, 69.7], ched: [5, -99.2, -28.1, 198.3, 71.0],
    jam: [13, -95.6, -36.0, 191.2, 52.9], egg: [20, -99.7, -41.9, 199.6, 64.4], leaf: [7, -113.9, -27.0, 228.5, 50.4], tomato: [13, -95.6, -40.6, 190.6, 50.1],
    onion: [6, -88.2, -37.6, 175.8, 46.4], pickle: [9, -79.1, -30.5, 157.5, 40.3], top: [70, -95.8, -81.4, 192.0, 91.7], maple: [4, -96.2, -24.6, 192.6, 63.7],
    strips: [33, -103.8, -53.9, 207.3, 73.3], rings: [30, -104.6, -52.0, 209.4, 66.6], garlic: [19, -96.5, -38.8, 193.0, 54.3], pepper: [13, -97.7, -33.8, 195.6, 58.2],
    smash: [19, -105.4, -33.5, 210.5, 44.7], chicken: [46, -105.6, -65.3, 211.3, 78.0], veggie: [38, -96.1, -58.9, 192.1, 67.6],
  };
  /* what is in every tray; `row` counts from the bottom one, and a tray never moves from its place */
  const ITEMS = {
    bun: { name: 'לחמנייה', row: 1 }, patty: { name: 'קציצת בקר', many: 'קציצות בקר', row: 1 }, leaf: { name: 'חסה', row: 1 }, tomato: { name: 'עגבנייה', row: 1 }, onion: { name: 'בצל', row: 1 },
    pickle: { name: 'חמוצים', row: 2 }, aioli: { name: 'איולי', row: 2, sauce: '#f1e6c4' }, smash: { name: 'סמאש', full: 'קציצת סמאש', many: 'קציצות סמאש', row: 2 }, fries: { name: 'צ׳יפס', row: 2 }, drink: { name: 'שתייה', row: 2 },
    ched: { name: 'צ׳דר טבעוני', row: 3 }, pepper: { name: 'ריבת פלפלים', row: 3, sauce: '#c8301c' }, maple: { name: 'מייפל', row: 3, sauce: '#c4761a' }, strips: { name: 'רוסטביף', row: 3 }, egg: { name: 'ביצת עין', row: 3 },
    jam: { name: 'ריבת בצל', row: 4 }, garlic: { name: 'קונפי שום', row: 4 }, rings: { name: 'טבעות בצל', row: 4 }, chicken: { name: 'קריספי צ׳יקן', row: 4 }, veggie: { name: 'צמחונית', full: 'קציצה צמחונית', row: 4 },
  };
  const VEG = ['aioli', 'leaf', 'tomato', 'onion', 'pickle'];
  const DISHES = {
    classic: { name: 'קלאסי', veg: VEG, rest: ['patty'] },
    smash: { name: 'סמאש של מושבניקים', veg: ['aioli', 'leaf', 'pickle'], rest: ['smash', 'smash'], extra: ['onion', 'tomato'] },
    cheese: { name: 'סמאש דאבל צ׳יז', veg: ['aioli', 'leaf', 'pickle'], rest: ['smash', 'ched', 'smash', 'ched'], extra: ['onion', 'tomato'] },
    double: { name: 'כפולה', veg: VEG, rest: ['patty', 'patty'] },
    crazy: { name: 'קרייזי סמאש', veg: ['aioli', 'leaf', 'pickle'], rest: ['smash', 'smash', 'pepper', 'maple'], extra: ['onion', 'tomato'] },
    avishai: { name: 'אבישי שחוט לי פרה!', veg: VEG, rest: ['patty', 'strips', 'egg'] },
    special: { name: 'ספיישל הדגל', veg: VEG, rest: ['patty', 'jam', 'garlic', 'rings'] },
    chicken: { name: 'קריספי צ׳יקן', veg: ['aioli', 'leaf', 'onion', 'pickle'], rest: ['chicken'] },
    haf: { name: 'חף מפשע', veg: VEG, rest: ['veggie'] },
  };
  const MENU_ID = { classic: 'classic', smash: 'smash-moshavnikim', cheese: 'smash-double-cheese', double: 'double', crazy: 'crazy-smash', avishai: 'avishai', special: 'special-hadegel', chicken: 'crispy-chicken', haf: 'haf-mifsha' };
  /* the egg lies on top of everything, and in "אבישי" the roast beef right under it */
  function layersOf(id, has) {
    const d = DISHES[id], h = k => k === 'egg' ? 2 : k === 'strips' && id === 'avishai' ? 1 : 0;
    const fill = [...VEG.filter(has), ...d.rest];
    return [0, 1, 2].flatMap(n => fill.filter(k => h(k) === n));
  }

  /* ---- the rules ---- */
  /* seconds the kitchen allows for one tap, by the time played: this is the whole difficulty */
  const PACE = [[0,3.4],[20,2.3],[45, 1.4],[70,1.15],[100,1],[140,.82],[190,.68],[250,.56],[330,.46],[420,.4],[600,.34]];
  const pace = t => {
    for (let i = 1; i < PACE.length; i++) { const [b, y] = PACE[i], [a, x] = PACE[i - 1]; if (t < b) return x + (y - x) * (t - a) / (b - a); }
    return PACE[PACE.length - 1][1];
  };
  /* something new every 20 to 30 seconds. `first` is the dish that brings it */
  const NEWS = [
    { at: 18, dish: 'smash', say: 'מנה חדשה: סמאש של מושבניקים' },
    { at: 36, change: true, say: 'שינויים במנה: קוראים את האדום' },
    { at: 54, meal: true, say: 'ארוחות: צ׳יפס ושתייה' },
    { at: 72, max: 2, say: 'שני בונים ביחד' },
    { at: 92, dish: 'cheese', say: 'מנה חדשה: סמאש דאבל צ׳יז' },
    { at: 112, dish: 'crazy', say: 'מנה חדשה: קרייזי סמאש' },
    { at: 132, rush: true, say: 'לחץ של שישי!' },
    { at: 152, dish: 'avishai', say: 'מנה חדשה: אבישי שחוט לי פרה!' },
    { at: 174, max: 3, say: 'שלושה בונים ביחד' },
    { at: 196, dish: 'special', say: 'מנה חדשה: ספיישל הדגל' },
    { at: 220, dish: 'double', say: 'מנה חדשה: כפולה' },
    { at: 244, dish: 'chicken', say: 'מנה חדשה: קריספי צ׳יקן' },
    { at: 268, dish: 'haf', say: 'מנה חדשה: חף מפשע' },
  ];
  const RUSH_EVERY = 55, RUSH_FOR = 18, PENALTY = 1.5;
  /* the names on the bons: a fixed list of common Israeli first names, made up for the game (no family names) */
  const NAMES = ['נועם', 'שירה', 'איתי', 'מיכל', 'יוסי', 'רחל', 'אביגיל', 'מאור', 'סיוון', 'עומרי', 'דני', 'נועה', 'רועי', 'יעל', 'תומר', 'מור', 'אלון', 'הילה', 'גיא', 'דנה', 'ניר', 'ליהי', 'יונתן', 'שרון', 'אורי', 'שי', 'עידו', 'ערן', 'ליאור', 'בר', 'אריאל', 'שחר', 'רון', 'יואב', 'דוד', 'משה', 'אסף', 'מתן', 'נטע', 'תמר', 'מירב', 'קרן', 'לילך', 'ענבל', 'גלית', 'חגי', 'ירון', 'שלומי', 'הדס', 'יובל', 'עדי', 'ורד', 'אופיר', 'רז', 'אורן', 'צחי', 'זיו', 'נגה', 'עמית', 'אסתר'];

  function BonRules(rnd = Math.random) {
    let s;
    const any = l => l[rnd() * l.length | 0];
    const emit = (type, more) => s.events.push({ type, ...more });
    function start() {
      s = { t: 0, hearts: 3, served: 0, points: 0, combo: 0, bons: [], active: null, events: [], since: 0, lastTaps: 0, max: 1, meals: false, changes: false,
        dishes: ['classic'], names: [], next: 0, queue: [], rushTo: 0, rushAt: 1e9, over: false, no: 12 + (rnd() * 60 | 0), hold: .5, bad: { k: '', t: -9 }, put: { k: '', t: -9 } };
      return s;
    }
    /* taps left to finish a bon */
    const left = b => (b.bun ? 0 : 1) + (b.top ? 0 : 1) + b.placed.filter(p => !p).length + Object.values(b.sides).filter(p => !p).length;
    function makeBon() {
      const want = s.queue.shift() || {};
      const prev = s.bons.map(b => b.id);
      let id = want.dish || any(s.dishes);
      if (!want.dish && prev.includes(id)) id = any(s.dishes);
      if (!s.served && !s.bons.length && s.t < 5) id = 'classic';
      const d = DISHES[id], notes = [], veg = new Set(d.veg);
      if (want.change) { const k = d.veg.includes('onion') ? 'onion' : 'pickle'; veg.delete(k); notes.push({ k, text: 'בלי ' + ITEMS[k].name, off: true }); }
      else if (s.changes && rnd() < .38) {
        if (d.extra && rnd() < .35) { const k = any(d.extra); veg.add(k); notes.push({ k, text: 'להוסיף ' + ITEMS[k].name }); }
        else { const k = any(d.veg); veg.delete(k); notes.push({ k, text: 'בלי ' + ITEMS[k].name, off: true }); }
      }
      const fills = layersOf(id, k => veg.has(k)), meal = !!want.meal || (s.meals && rnd() < .32);
      // a name that is not on the rail now nor on the last ten bons
      const taken = new Set([...s.bons.map(o => o.who), ...s.names.slice(-10)]), pool = NAMES.filter(n => !taken.has(n));
      const who = any(pool.length ? pool : NAMES); s.names.push(who);
      const b = { no: ++s.no, who, id, name: (meal ? 'ארוחת ' : '') + d.name, fills, placed: fills.map(() => false), bun: false, top: false, sides: meal ? { fries: false, drink: false } : {}, notes, clean: true };
      const taps = left(b), queued = s.bons.reduce((n, o) => n + left(o), 0), slack = Math.max(1.5, 6 - s.t / 15);
      b.total = b.left = !s.served && !s.bons.length && s.t < 5 ? 45 : slack + pace(s.t) * (taps + queued);
      s.lastTaps = taps; s.since = 0; s.bons.push(b);
      if (!s.active) s.active = b;
      emit('bon', { bon: b });
    }
    const urgent = () => s.bons.reduce((m, b) => !m || b.left < m.left ? b : m, null);
    function drop(b) { s.bons = s.bons.filter(o => o !== b); if (s.active === b) s.active = urgent(); }
    function news() {
      const n = NEWS[s.next];
      if (n && s.t >= n.at) {
        s.next++;
        if (n.dish) { s.dishes.push(n.dish); s.queue.push({ dish: n.dish }); }
        if (n.change) { s.changes = true; s.queue.push({ dish: 'classic', change: true }); }
        if (n.meal) { s.meals = true; s.queue.push({ meal: true }); }
        if (n.max) s.max = n.max;
        if (n.rush) { s.rushTo = s.t + RUSH_FOR; s.rushAt = s.t + RUSH_EVERY; }
        emit('news', { say: n.say, rush: !!n.rush });
      } else if (s.t >= s.rushAt) { s.rushTo = s.t + RUSH_FOR; s.rushAt = s.t + RUSH_EVERY; emit('news', { say: 'לחץ של שישי!', rush: true }); }
    }
    function tick(dt) {
      if (s.over) return;
      s.t += dt; s.since += dt; s.hold -= dt; news();
      for (const b of [...s.bons]) {
        b.left -= dt; if (b.left > 0) continue;
        b.left = 0; drop(b); s.hearts--; s.combo = 0; emit('late', { bon: b });
        if (s.hearts <= 0) { s.over = true; emit('over'); return; }
        // a breath after a lost heart, so one slip does not take all three
        for (const o of s.bons) o.left = Math.max(o.left, 7); s.hold = 2;
      }
      const rush = s.t < s.rushTo, max = s.max + (rush && s.max > 1 && s.max < 3 ? 1 : 0);
      if (s.hold > 0) return;
      if (!s.bons.length) { s.empty = (s.empty || 0) + dt; if (s.empty > .7) { s.empty = 0; makeBon(); } }
      else if (s.bons.length < max && s.since >= pace(s.t) * s.lastTaps * (rush ? .75 : 1)) makeBon();
    }
    function wrong(b, k, msg) {
      // the same mistake again within a moment costs nothing more
      const again = s.bad.k === k + b.no && s.t - s.bad.t < 1.5;
      if (!again) { s.bad = { k: k + b.no, t: s.t }; b.left = Math.max(Math.min(b.left, .8), b.left - PENALTY); b.clean = false; s.combo = 0; }
      emit('wrong', { bon: b, k, msg, again }); return false;
    }
    const soft = (b, k, msg) => { emit('soft', { bon: b, k, msg }); return false; };
    const filled = b => b.placed.every(Boolean);
    function done(b) {
      if (!b.top || Object.values(b.sides).some(p => !p)) return;
      s.combo = b.clean ? s.combo + 1 : 0;
      const gain = Math.round((100 + 100 * b.left / b.total) * (1 + Math.min(10, Math.max(0, s.combo - 1)) * .1));
      s.served++; s.points += gain; drop(b); emit('served', { bon: b, gain, combo: s.combo });
    }
    function press(k) {
      const b = s.active; if (!b || s.over) return false;
      if (k in b.sides) {
        if (b.sides[k]) return soft(b, k, 'כבר על המגש');
        b.sides[k] = true; s.put = { k: k + b.no, t: s.t }; emit('put', { bon: b, k }); done(b); return true;
      }
      if (k === 'bun') {
        if (!b.bun) b.bun = true;
        else if (b.top) return soft(b, k, 'ההמבורגר כבר סגור');
        else if (!filled(b)) return soft(b, k, 'עוד חסר לפני שסוגרים');
        else b.top = true;
        s.put = { k: k + b.no, t: s.t }; emit('put', { bon: b, k: b.top ? 'top' : 'bot' }); done(b); return true;
      }
      const need = b.fills.includes(k), i = b.fills.findIndex((f, n) => f === k && !b.placed[n]);
      if (i < 0) {
        if (s.put.k === k + b.no && s.t - s.put.t < .6) return false;       // a finger that tapped twice
        return wrong(b, k, need ? 'כבר יש מספיק ' + ITEMS[k].name : 'בלי ' + ITEMS[k].name + ' במנה הזאת');
      }
      if (!b.bun) return soft(b, k, 'קודם לחמנייה');
      b.placed[i] = true; s.put = { k: k + b.no, t: s.t }; emit('put', { bon: b, k, i }); return true;
    }
    const select = no => { const b = s.bons.find(o => o.no === no); if (!b || b === s.active) return false; s.active = b; emit('select', { bon: b }); return true; };
    /* what the bon still wants, in the order a cook would put it */
    const nextFor = b => !b ? null : !b.bun ? 'bun' : b.fills.find((f, n) => !b.placed[n]) || (!b.top ? 'bun' : Object.keys(b.sides).find(k => !b.sides[k]) || null);
    return { start, tick, press, select, nextFor, left, state: () => s };
  }
  window.BonRules = BonRules;
  window.BonData = { LAYERS, ITEMS, DISHES, MENU_ID, NEWS, NAMES, layersOf, pace };

  /* ---- the screen ---- */
  window.BonGame = A => {
    const { g, S, calm } = A, R = BonRules(), pic = k => 'bon/' + k + '.webp', art = {};
    const img = k => { if (!art[k]) { art[k] = new Image(); art[k].src = pic(k); art[k].onload = () => { if (A.redraw && ['bot', 'patty', 'leaf', 'top', 'ched', 'tomato'].includes(k)) A.redraw(); }; } return art[k]; };
    const ALL = [...new Set([...Object.keys(LAYERS), 'fries', 'drink', 'hand'])];
    let root, E = {}, on = false, shown = 0, unlocked = new Set(), fresh = new Set(), bannerT = 0, noteT = 0, idle = 0, stackNo = 0, k_ = .6, dragged = null, built = false, result_ = ['', '', ''];
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const later = (f, ms) => setTimeout(() => { if (on) f(); }, ms);
    const anim = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };

    /* sounds: the kitchen printer, a drop, a squeeze, the pass bell */
    const printer = () => { for (let i = 0; i < 9; i++) later(() => S.tone(i % 2 ? 1750 : 2100, 1600, .025, .05, 'square'), i * 38); };
    const plop = n => { S.tone(190 + n * 14, 90, .12, .25); S.tone(520 + n * 30, 300, .05, .08, 'triangle'); };
    const squeeze = () => { S.tone(240, 620, .16, .1, 'sawtooth'); S.tone(160, 80, .14, .2); };
    const ding = () => { S.bell(1568, .2); later(() => S.bell(2093, .16), 90); };

    function build() {
      built = true;
      const css = el('style'); css.textContent = CSS; document.head.append(css);
      root = el('section'); root.id = 'bon'; root.hidden = true; root.setAttribute('aria-label', 'הבונים נכנסים');
      root.innerHTML = `<div class="bn-hud"><span class="bn-hearts" role="img"></span><b class="bn-combo" hidden></b><span class="bn-score"><b>0</b> נקודות</span></div>
        <div class="bn-rail"></div>
        <div class="bn-stage"><div class="bn-lid"><img alt="" src="logo.webp"><span>הבקתה</span></div><div class="bn-tray"></div><img class="bn-side bn-drink" alt="" src="${pic('drink')}"><div class="bn-stack"></div><img class="bn-side bn-fries" alt="" src="${pic('fries')}"><div class="bn-front"></div><img class="bn-hand" alt="" src="${pic('hand')}"><p class="bn-note" aria-hidden="true"></p></div>
        <div class="bn-trays" role="group" aria-label="מגשי המרכיבים"></div>
        <p class="bn-banner" aria-hidden="true" hidden></p><p class="bn-say" aria-live="polite"></p>`;
      document.body.append(root);
      for (const q of ['hearts', 'combo', 'score', 'rail', 'stage', 'stack', 'tray', 'front', 'lid', 'hand', 'note', 'trays', 'banner', 'say', 'drink', 'fries']) E[q] = root.querySelector('.bn-' + q);
      for (const [key, it] of Object.entries(ITEMS)) {
        const b = el('button', 'bn-item'); b.type = 'button'; b.dataset.k = key;
        b.style.gridRow = String(5 - it.row); b.style.gridColumn = String(Object.keys(ITEMS).filter(q => ITEMS[q].row === it.row).indexOf(key) + 1);
        const face = el('span', 'bn-face');
        if (it.sauce) { face.innerHTML = '<i class="bn-bottle"><i></i></i>'; face.firstChild.style.setProperty('--sauce', it.sauce); }
        else { const p = el('img'); p.alt = ''; p.draggable = false; p.src = pic(key === 'bun' ? 'top' : key); face.append(p); }
        b.append(face, el('span', 'bn-name', it.name)); E.trays.append(b);
        // a tap or a drag to the box; the click is only the keyboard's (or a screen reader's)
        b.addEventListener('pointerdown', e => { if (e.button) return; dragged = { b, key, x: e.clientX, y: e.clientY, id: e.pointerId, ghost: null }; try { b.setPointerCapture(e.pointerId); } catch {} });
        b.addEventListener('pointermove', e => {
          const d = dragged; if (!d || d.id !== e.pointerId) return;
          if (!d.ghost && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 18) { d.ghost = face.cloneNode(true); d.ghost.className = 'bn-face bn-ghost'; root.append(d.ghost); }
          if (d.ghost) { d.ghost.style.left = e.clientX + 'px'; d.ghost.style.top = e.clientY + 'px'; }
        });
        const drop = (e, cancel) => {
          const d = dragged; if (!d || d.id !== e.pointerId) return; dragged = null; d.ghost?.remove();
          if (cancel || (d.ghost && e.clientY > E.stage.getBoundingClientRect().bottom + 6)) return;       // dragged back to the trays
          tap(d.key);
        };
        b.addEventListener('pointerup', e => drop(e)); b.addEventListener('pointercancel', e => drop(e, true));
        b.addEventListener('click', e => { if (!e.detail) tap(key); });
      }
      // the page keeps Space for jumping; on these buttons it has to press them
      root.addEventListener('keydown', e => { if (e.code === 'Space') e.stopPropagation(); });
      addEventListener('keydown', e => { if (on && /^[123]$/.test(e.key)) { const b = R.state().bons[+e.key - 1]; if (b) { R.select(b.no); flush(); } } });
      addEventListener('resize', () => { if (on) { fit(); stack(true); } });
    }

    function tap(key) {
      if (!on) return; S.init(); idle = 0;
      if (ITEMS[key].sauce) anim(E.trays.querySelector(`[data-k="${key}"]`), 'squeeze');
      R.press(key); flush();
    }

    /* ---- the rail ---- */
        function rail() {
      const s = R.state(), had = document.activeElement?.closest?.('.bn-bon')?.dataset.no;
      E.rail.textContent = '';
      for (const b of s.bons) {
        const a = b === s.active, card = el(a ? 'div' : 'button', 'bn-bon' + (a ? ' on' : '') + (b.printed ? '' : ' in')); b.printed = true;
        card.dataset.no = b.no;
        const head = el('p', 'bn-head'); head.append(el('b', '', b.name), el('small', 'bn-who', b.who + ' · #' + b.no));
        const time = el('i', 'bn-time'); time.append(el('u'));
        if (a) {
          card.setAttribute('role', 'group'); card.setAttribute('aria-label', `בון ${b.no}, ${b.who}, ${b.name}`);
          const list = el('ul'), groups = new Map();
          const line = (key, name, have, need) => { const li = el('li', have >= need ? 'ok' : ''); if (need > 1) name = need + ' ' + name; li.append(el('i'), el('span', '', name)); if (need > 1 && have && have < need) li.append(el('small', '', `${have}/${need}`)); li.setAttribute('aria-label', `${name}, ${have >= need ? 'הונח' : 'חסר'}`); list.append(li); return li; };
          line('bun', ITEMS.bun.name, +b.bun, 1);
          b.fills.forEach((f, n) => { const q = groups.get(f) || [0, 0]; q[0] += +b.placed[n]; q[1]++; groups.set(f, q); });
          // the filling first (what tells the dishes apart), then the vegetables
          for (const [f, [have, need]] of [...groups].sort((x, y) => VEG.includes(x[0]) - VEG.includes(y[0]))) { const li = line(f, (need > 1 && ITEMS[f].many) || ITEMS[f].full || ITEMS[f].name, have, need); if (b.notes.some(q => q.k === f && !q.off)) li.classList.add('red'); }
          for (const [key, v] of Object.entries(b.sides)) line(key, ITEMS[key].name, +v, 1);
          card.append(head);
          for (const q of b.notes) card.append(el('p', 'bn-change', q.text));
          if (list.children.length + 2 * b.notes.length > 10) list.className = 'long';
          card.append(list, time);
        } else {
          card.type = 'button'; card.setAttribute('aria-label', `לעבור לבון ${b.no}, ${b.who}, ${b.name}`);
          const thumb = el('span', 'bn-thumb'), main = DISHES[b.id].rest.filter(q => q !== DISHES[b.id].rest[0]).pop() || DISHES[b.id].rest[0];
          const p = el('img'); p.alt = ''; p.src = pic(main); thumb.append(p);
          if (Object.keys(b.sides).length) { const f = el('img', 'bn-meal'); f.alt = ''; f.src = pic('fries'); thumb.append(f); }
          card.append(el('small', '', '#' + b.no), el('span', 'bn-who', b.who), thumb, el('b', '', DISHES[b.id].name));
          if (b.notes.length) card.append(el('em', '', 'שינוי!'));
          card.append(time);
          card.addEventListener('click', () => { R.select(b.no); flush(); });
        }
        E.rail.append(card);
        if (had === String(b.no) && card.tagName === 'BUTTON') card.focus({ preventScroll: true });
      }
      times();
    }
    function times() {
      const s = R.state();
      [...E.rail.children].forEach((c, i) => {
        const b = s.bons[i]; if (!b) return; const q = Math.max(0, b.left / b.total), u = c.querySelector('.bn-time u');
        u.style.transform = `scaleX(${q})`; u.style.background = q > .5 ? '#3f9b3a' : q > .25 ? '#e8890c' : '#d8261c';
        c.classList.toggle('hurry', b.left < 5);
      });
    }

    /* ---- the burger in the box ---- */
    function fit() {
      const h = E.stage.clientHeight, w = E.stage.clientWidth, b = R.state().active;
      // the height of the whole burger when it is closed, so it does not shrink while it is built
      const tall = b ? b.fills.reduce((a, f) => a + LAYERS[f][0], LAYERS.bot[0]) + 92 : 220;
      const side = b && Object.keys(b.sides).length;
      k_ = Math.max(.3, Math.min(1.15, (h - 22) / Math.max(215, tall), w * (side ? .47 : .7) / 230));
      E.stage.style.setProperty('--k', k_);
    }
    function piece(key, y, z, fall) {
      const [, x, py, w, h] = LAYERS[key], p = el('img', fall && !calm ? 'bn-fall' : ''); p.alt = ''; p.draggable = false; p.src = pic(key);
      p.style.cssText = `left:${x * k_}px;top:${(py - y) * k_}px;width:${w * k_}px;height:${h * k_}px;z-index:${z}`;
      return p;
    }
    /* the pieces, always in the site's order, whatever the order they were put in */
    function stack(all, newKey, newAt) {
      const b = R.state().active;
      if (!b) { E.stack.textContent = ''; stackNo = 0; E.fries.hidden = E.drink.hidden = true; return; }
      if (stackNo !== b.no) { all = true; stackNo = b.no; fit(); }
      if (all) E.stack.textContent = '';
      const parts = [...(b.bun ? [['bot', 'bot']] : []), ...b.fills.map((f, i) => b.placed[i] ? [f, 'f' + i] : null).filter(Boolean), ...(b.top ? [['top', 'top']] : [])];
      let y = 0, z = 1; const old = new Map([...E.stack.children].map(c => [c.dataset.id, c]));
      for (const [key, id] of parts) {
        let p = old.get(id);
        if (p) p.style.top = (LAYERS[key][2] - y) * k_ + 'px';
        else { p = piece(key, y, z, !all && (id === newAt || key === newKey)); p.dataset.id = id; E.stack.append(p); }
        p.style.zIndex = z++; y += LAYERS[key][0];
      }
      for (const q of ['fries', 'drink']) { E[q].hidden = !(q in b.sides); E[q].classList.toggle('got', !!b.sides[q]); }
    }
    function hand(key) {
      if (calm) return;
      const b = R.state().active, w = 110 * k_, up = b ? b.placed.reduce((a, p, i) => a + (p ? LAYERS[b.fills[i]][0] : 0), 70) * k_ : 0;
      E.hand.style.width = w + 'px'; E.hand.style.left = E.stage.clientWidth / 2 - 105 * k_ - w * .75 + 'px'; E.hand.style.top = Math.max(0, E.stage.clientHeight - up - w) + 'px'; anim(E.hand, 'go');
    }
    /* a finished dish: the box closes and leaves for the pass, while the next one is already open below */
    function send(b, gain, combo) {
      if (calm) return note(`הוגש! +${gain}`, true);
      const out = el('div', 'bn-out'); out.style.setProperty('--k', k_); out.setAttribute('aria-hidden', 'true');
      const burger = el('div', 'bn-stack'); let y = 0, z = 1;
      for (const key of ['bot', ...b.fills, 'top']) { burger.append(piece(key, y, z++)); y += LAYERS[key][0]; }
      const lid = el('div', 'bn-cover'); lid.innerHTML = '<img alt="" src="logo.webp">';
      lid.style.height = Math.min(E.stage.clientHeight - 6, (y + 40) * k_) + 'px';
      out.append(burger, lid); E.stage.append(out); setTimeout(() => out.remove(), 1150);
      note(`+${gain}${combo > 1 ? '  קומבו ' + combo : ''}`, true);
    }
    function note(text, good) { E.note.textContent = text; E.note.classList.toggle('good', !!good); anim(E.note, 'show'); noteT = 1.2; }
    function say(text) { E.say.textContent = ''; E.say.textContent = text; }

    /* ---- the trays: only what the game has brought so far ---- */
    function unlock(b) {
      const want = ['bun', ...b.fills, ...Object.keys(b.sides), ...b.notes.map(q => q.k)];
      for (const k of want) if (!unlocked.has(k)) { unlocked.add(k); if (b !== null && R.state().t > 3) fresh.add(k); }
      trays();
    }
    function trays() {
      let rows = 1; for (const k of unlocked) rows = Math.max(rows, ITEMS[k].row);
      E.trays.style.setProperty('--rows', rows);
      for (const c of E.trays.children) {
        const k = c.dataset.k; c.style.display = ITEMS[k].row > rows ? 'none' : ''; c.classList.toggle('off', !unlocked.has(k)); c.disabled = !unlocked.has(k);
        c.classList.toggle('new', fresh.has(k));
        c.setAttribute('aria-label', (ITEMS[k].full || ITEMS[k].name) + (fresh.has(k) ? ', חדש' : ''));
      }
      // rows are placed from the bottom: the first row is always under the thumb, new rows open above it
      for (const c of E.trays.children) c.style.gridRow = String(Math.max(1, rows + 1 - ITEMS[c.dataset.k].row));
    }
    /* the bun tray shows which half comes next, and while the game is young the next tray is marked */
    function mark() {
      const s = R.state(), b = s.active, bunB = E.trays.querySelector('[data-k="bun"]');
      const half = !b || !b.bun ? 'bot' : 'top', p = bunB.querySelector('img');
      if (p.getAttribute('src') !== pic(half)) p.src = pic(half);
      bunB.querySelector('.bn-name').textContent = half === 'bot' ? 'לחמנייה' : 'לסגור';
      const next = b && (s.served < 2 || (s.t < 50 && idle > 3.5) || idle > 9) ? R.nextFor(b) : null;
      for (const c of E.trays.children) c.classList.toggle('hint', c.dataset.k === next);
    }
    function hud() {
      const s = R.state();
      E.hearts.textContent = ''; E.hearts.setAttribute('aria-label', `${s.hearts} לבבות`);
      for (let i = 0; i < 3; i++) E.hearts.append(el('i', i < s.hearts ? '' : 'lost'));
      E.score.firstChild.textContent = s.points.toLocaleString('he-IL');
      E.combo.hidden = s.combo < 2; E.combo.textContent = 'קומבו ' + s.combo;
    }

    function flush() {
      const s = R.state(); if (!s.events.length) return;
      let redraw = false, hudIt = false, newKey = null, newAt = null;
      for (const e of s.events.splice(0)) {
        if (e.type === 'bon') {
          printer(); unlock(e.bon); redraw = true;
          say(`בון חדש: ${e.bon.who}, ${e.bon.name}. ${e.bon.notes.map(q => q.text).join(', ')}`);
        } else if (e.type === 'put') {
          const key = e.k; fresh.delete(key); redraw = true;
          if (e.bon === s.active) { newKey = key === 'fries' || key === 'drink' ? null : key; newAt = e.i != null ? 'f' + e.i : key; }
          if (ITEMS[key]?.sauce) squeeze(); else plop(e.bon.placed.filter(Boolean).length);
          hand(key); trays(); if (e.bon === s.active) say(`${ITEMS[key]?.name || 'לחמנייה'} הונח`);
        } else if (e.type === 'wrong') {
          anim(E.stage, 'shake'); anim(E.rail, 'shake'); if (!e.again) S.tone(170, 70, .25, .25, 'square');
          note(e.msg + (e.again ? '' : ' - ירד זמן')); say(e.msg);
          const back = E.trays.querySelector(`[data-k="${e.k}"]`); anim(back, 'back');
        } else if (e.type === 'soft') {
          anim(E.trays.querySelector(`[data-k="${e.k}"]`), 'back'); note(e.msg); say(e.msg); S.tone(240, 190, .1, .12, 'triangle');
        } else if (e.type === 'served') {
          ding(); if (e.combo > 2) later(() => S.bell(2637, .12), 190);
          send(e.bon, e.gain, e.combo); stackNo = 0; redraw = hudIt = true; say(`המנה הוגשה. ${e.gain} נקודות`);
        } else if (e.type === 'late') {
          S.tone(150, 55, .5, .35, 'sawtooth'); anim(root, 'red'); stackNo = 0; redraw = hudIt = true;
          note('נגמר הזמן!'); say(`נגמר הזמן לבון ${e.bon.no}, ${e.bon.who}. נשארו ${s.hearts} לבבות`);
        } else if (e.type === 'select') { redraw = true; S.tone(620, 760, .06, .1, 'triangle'); say(`בון ${e.bon.no}, ${e.bon.who}, ${e.bon.name}`); }
        else if (e.type === 'news') {
          E.banner.textContent = e.say; E.banner.hidden = false; E.banner.classList.toggle('rush', e.rush); anim(E.banner, 'show'); bannerT = 2.6; say(e.say);
          if (e.rush) [0, 140, 280].forEach(d => later(() => S.bell(880, .14), d));
        } else if (e.type === 'over') { A.finish(s.served); return; }
      }
      if (redraw) { rail(); stack(false, newKey, newAt); mark(); }
      if (hudIt) hud();
    }

    function begin() {
      if (!built) build();
      ALL.forEach(img);
      R.start(); unlocked = new Set(['bun', 'patty', 'leaf', 'tomato', 'onion', 'pickle', 'aioli']); fresh = new Set(); shown = 0; idle = 0; stackNo = 0; bannerT = noteT = 0; dragged = null;
      root.querySelectorAll('.bn-ghost,.bn-out').forEach(q => q.remove());
      E.rail.textContent = E.stack.textContent = E.say.textContent = ''; E.note.textContent = ''; E.note.classList.remove('show'); E.banner.hidden = true; E.fries.hidden = E.drink.hidden = true;
      trays(); hud(); mark();
    }
    function tick(dt) {
      const s = R.state();
      idle += dt; if (bannerT > 0 && (bannerT -= dt) <= 0) E.banner.hidden = true;
      R.tick(dt); flush();
      if (s.over) return;
      root.classList.toggle('rush', s.t < s.rushTo);
      times();
      if ((shown += dt) > .5) { shown = 0; mark(); }
      const q = s.active; if (q && q.left < 4 && Math.ceil(q.left) !== q.beep) { q.beep = Math.ceil(q.left); S.tone(1200, 1200, .05, .07, 'square'); }
    }
    /* called when the page moves between screens: the board is on the screen only while this game is played */
    function show(yes) {
      if (!built) return;
      const was = on; on = yes; root.hidden = !yes; document.body.classList.toggle('bn-on', yes);
      if (yes) { fit(); stack(true); if (!was) E.trays.querySelector('[data-k="bun"]').focus({ preventScroll: true }); }
    }
    /* what is behind the start and end screens: the walnut counter with a finished burger waiting */
    function draw(mode) {
      if (mode === 'play') return;
      const { W, H } = A.view();
      g.fillStyle = '#2b1a0e'; g.fillRect(0, 0, W, H);
      for (let y = 0, i = 0; y < H; y += 58, i++) { g.fillStyle = i % 2 ? '#342011' : '#2f1c0f'; g.fillRect(0, y, W, 56); g.fillStyle = '#ffffff0d'; g.fillRect((i * 137) % W, y + 18, W * .4, 2); g.fillRect((i * 291 + 60) % W, y + 40, W * .3, 1); }
      if (mode !== 'idle') return;
      // the slip with the rules, and a burger on the honey counter
      const top = 96, mid = H - 150, k = Math.min(1.05, W / 380, (H - top - 300) / 250);
      g.fillStyle = '#d99a3d'; g.fillRect(0, mid, W, 14); g.fillStyle = '#8a5520'; g.fillRect(0, mid + 14, W, H);
      g.fillStyle = '#c9cdd1'; g.fillRect(16, top, W - 32, 9);
      g.fillStyle = '#fff7e6'; g.beginPath(); const x = W / 2 - 130; g.moveTo(x, top + 6); g.lineTo(x + 260, top + 6); g.lineTo(x + 260, top + 140); for (let i = 26; i >= 0; i--) g.lineTo(x + i * 10, top + 140 + (i % 2 ? 7 : 0)); g.fill();
      g.fillStyle = '#1a0d02'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.font = '400 30px "Secular One",Heebo,sans-serif'; g.fillText('הבונים נכנסים', W / 2, top + 36);
      g.font = '400 17px Heebo,sans-serif'; ['מרכיבים כל מנה לפי הבון', 'לפני שנגמר לה הזמן', 'שלושה לבבות'].forEach((t, i) => g.fillText(t, W / 2, top + 70 + i * 24));
      if (k > .3) burger(g, W / 2, mid - 2, k, DEMO);
    }
    const DEMO = ['bot', 'aioli', 'leaf', 'tomato', 'onion', 'pickle', 'patty', 'ched', 'top'];
    function burger(q, x, y, k, keys) {
      let up = 0;
      for (const key of keys) { const [add, px, py, w, h] = LAYERS[key], p = img(key); if (p.complete && p.naturalWidth) q.drawImage(p, x + px * k, y + (py - up) * k, w * k, h * k); up += add; }
    }
    /* the card in the games menu */
    function card(q) {
      q.fillStyle = '#2b1a0e'; q.fillRect(0, 0, 720, 300); q.fillStyle = '#342011'; for (let i = 0; i < 6; i += 2) q.fillRect(0, i * 52, 720, 50);
      q.fillStyle = '#d99a3d'; q.fillRect(0, 262, 720, 10); q.fillStyle = '#8a5520'; q.fillRect(0, 272, 720, 30);
      q.fillStyle = '#c9cdd1'; q.fillRect(0, 14, 720, 8);
      for (const [x, y, a] of [[300, 18, -.04], [400, 18, .05]]) { q.save(); q.translate(x, y); q.rotate(a); q.fillStyle = '#fff7e6'; q.fillRect(0, 0, 84, 120); q.fillStyle = '#1a0d02'; q.fillRect(12, 16, 60, 9); q.fillStyle = '#8a7a63'; for (let i = 0; i < 4; i++) q.fillRect(14, 40 + i * 18, 56 - i * 7, 6); q.restore(); }
      burger(q, 150, 270, 1.15, DEMO);
    }
    /* the words of the end screen; the best result stays on this phone */
    function result() {
      const s = R.state(); let old = 0;
      try { old = +localStorage.getItem('habikta-best-bon') || 0; if (s.points > old) localStorage.setItem('habikta-best-bon', s.points); } catch {}
      const n = s.served, p = s.points.toLocaleString('he-IL');
      result_ = ['הגשת', n, `${n === 1 ? 'מנה אחת' : 'מנות'} · ${p} נקודות${s.points > old && s.points ? '. שיא חדש!' : old ? `. השיא שלך: ${old.toLocaleString('he-IL')}` : ''}`];
      return result_;
    }

    ['bot', 'aioli', 'leaf', 'tomato', 'onion', 'pickle', 'patty', 'ched', 'top'].forEach(img);
    return { begin, tick, draw, show, card, result, down() {}, up() {}, move() {}, score: () => (built ? R.state().served : 0), hint: 'מקישים או גוררים מרכיבים אל הקופסה',
      info: () => ({ ...R.state(), next: R.nextFor(R.state().active) }), rules: R };
  };

  const CSS = `
#bon{position:fixed;inset:76px 0 0;max-width:480px;margin:auto;display:flex;flex-direction:column;padding:0 8px 8px;background:repeating-linear-gradient(#342011 0 56px,#2b1a0e 56px 58px);color:#fff7ec}
.bn-on #num{display:none}
#bon p,#bon ul{margin:0;padding:0}
.bn-hud{display:flex;align-items:center;justify-content:space-between;height:28px;flex:none;gap:8px;font-size:15px}
.bn-hearts{display:flex;gap:5px}
.bn-hearts i{width:20px;height:18px;background:#ff3b22;clip-path:path("M10 18C-4 8 0 0 5.5 0 8 0 9.5 1.500 10 3c.5-1.500 2-3 4.500-3C20 0 24 8 10 18z")}
.bn-hearts i.lost{background:#ffffff2e}
.bn-score b{font:400 22px/1 "Secular One",Heebo,sans-serif;color:#ffd23c;font-variant-numeric:tabular-nums}
.bn-combo{background:#ff8a1f;color:#1a0d02;border-radius:10px;padding:1px 10px;font-size:14px}
.bn-rail{position:relative;display:flex;gap:6px;align-items:flex-start;height:184px;flex:none;padding-top:8px}
.bn-rail::before{content:"";position:absolute;inset:2px -8px auto;height:9px;background:linear-gradient(#eef1f3,#8b9298);box-shadow:0 3px 6px #0008}
.bn-bon{position:relative;background:#fff7e6;color:#1a0d02;border-radius:3px 3px 0 0;box-shadow:0 6px 14px #0007;min-width:0}
.bn-bon::before{content:"";position:absolute;inset:-7px 0 auto;margin:auto;width:26px;height:13px;border-radius:4px;background:#1c1714}
.bn-bon::after{content:"";position:absolute;inset:100% 0 auto;height:7px;background:linear-gradient(135deg,#fff7e6 25%,transparent 26%) 0 0/10px 14px,linear-gradient(225deg,#fff7e6 25%,transparent 26%) 0 0/10px 14px}
.bn-bon.on{flex:1;min-height:167px;z-index:5;display:flex;flex-direction:column;padding:8px 9px 5px;gap:2px}
button.bn-bon{width:74px;flex:none;height:128px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:8px 4px 5px;font-size:13px;line-height:1.1;text-align:center}
.bn-bon.in{animation:bn-print .45s cubic-bezier(.3,1.35,.5,1)}
.bn-bon.hurry{animation:bn-hurry .5s linear infinite}
.bn-head{display:flex;align-items:baseline;justify-content:space-between;gap:6px;border-bottom:2px dashed #1a0d0255;padding-bottom:2px!important}
.bn-head b{font:400 18px/1.15 "Secular One",Heebo,sans-serif;text-wrap:balance}
.bn-head small{color:#6d5c45;font-size:13px}
.bn-head .bn-who{color:#1a0d02;font-size:15px;font-weight:700;white-space:nowrap}
.bn-bon .bn-who{display:block;font-size:12px;font-weight:700;line-height:1.1;overflow-wrap:anywhere}
.bn-change{background:#d8261c;color:#fff;font-weight:700;font-size:15px;line-height:1.35;padding:0 7px!important;align-self:flex-start;border-radius:4px}
.bn-bon ul{list-style:none;flex:1 0 auto;display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:row;align-content:start;column-gap:6px;font-size:14px;font-weight:700;line-height:1.3}
.bn-bon ul.long{font-size:13px;line-height:1.2}
.bn-bon li{display:flex;align-items:center;gap:4px;min-width:0;line-height:1.15;padding-block:1px}
.bn-bon li i{width:13px;height:13px;border:2px solid #6d5c45;border-radius:3px;flex:none}
.bn-bon li.ok{color:#2c7a28;font-weight:400}
.bn-bon li.ok i{border-color:#2c7a28;background:#2c7a28;position:relative}
.bn-bon li.ok i::after{content:"";position:absolute;left:2.500px;top:0;width:3px;height:6px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}
.bn-bon li.red:not(.ok){color:#c11c12}
.bn-bon li small{color:#6d5c45}
.bn-time{display:block;height:7px;border-radius:4px;background:#1a0d0222;overflow:hidden;flex:none;align-self:stretch}
.bn-time u{display:block;height:100%;transform-origin:100% 50%}
.bn-thumb{display:grid;place-items:center;height:38px;width:100%}
.bn-thumb img{max-width:100%;max-height:38px;min-width:0}
.bn-thumb img.bn-meal{max-width:42%}
button.bn-bon b{font-weight:700;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
button.bn-bon em{position:absolute;top:22px;inset-inline-start:-3px;background:#d8261c;color:#fff;font:700 12px/1.3 Heebo,sans-serif;padding:0 5px;border-radius:4px;transform:rotate(8deg)}
.bn-stage{position:relative;flex:1;min-height:0;margin-top:4px}
.bn-lid{position:absolute;left:11%;right:11%;bottom:30px;height:min(74%,215px);background:radial-gradient(#0000 60%,#0002),linear-gradient(#e2b777,#b98448);border:2px solid #8a5a2b;border-bottom:0;border-radius:14px 14px 2px 2px;transform:perspective(500px) rotateX(14deg);transform-origin:50% 100%;box-shadow:0 -2px 16px #0007;display:flex;justify-content:space-between;align-items:flex-start;padding:8px 11px;overflow:hidden}
.bn-lid::after{content:"";position:absolute;inset:6px;border:2px dashed #7a4a1f66;border-radius:9px}
.bn-lid img{width:36px;height:36px;border-radius:50%}
.bn-lid span{font:400 18px/2 "Secular One",Heebo,sans-serif;color:#5a3312}
.bn-tray{position:absolute;left:4%;right:4%;bottom:4px;height:42px;border-radius:44% 44% 12px 12px/34% 34% 12px 12px;background:linear-gradient(#8a5a2b,#c99152 45%,#dcab6b);box-shadow:0 7px 14px #0008}
.bn-front{position:absolute;left:4%;right:4%;bottom:0;height:15px;border-radius:2px 2px 12px 12px;background:linear-gradient(#f0c88a,#a9713a);border-top:2px solid #ffe0ae;z-index:3}
.bn-stack{position:absolute;left:50%;bottom:17px;width:0;height:0;z-index:2}
.bn-stack img{position:absolute;max-width:none;transition:top .18s ease-out}
.bn-stack img.bn-fall{animation:bn-fall .3s cubic-bezier(.45,0,.7,1.450)}
.bn-side{position:absolute;bottom:10px;z-index:4;opacity:.28;filter:grayscale(1);transition:opacity .2s}
.bn-side.got{opacity:1;filter:drop-shadow(0 4px 5px #0008);animation:bn-pop .3s cubic-bezier(.3,1.600,.5,1)}
.bn-fries{right:1%;width:calc(var(--k)*150px)}
.bn-drink{left:1%;width:calc(var(--k)*170px)}
.bn-hand{position:absolute;z-index:6;opacity:0;pointer-events:none}
.bn-hand.go{animation:bn-hand .45s ease-out}
.bn-note{position:absolute;inset:2px 0 auto;z-index:8;text-align:center;font:400 22px/1.2 "Secular One",Heebo,sans-serif;color:#ffd23c;text-shadow:0 0 6px #000,0 2px 3px #000,0 0 3px #000;opacity:0;pointer-events:none;white-space:pre}
.bn-note.good{color:#8dff7a;font-size:28px}
.bn-note.show{animation:bn-note 1.2s ease-out}
.bn-out{position:absolute;inset:0;z-index:7;pointer-events:none;animation:bn-away 1.100s ease-in forwards}
.bn-cover{position:absolute;left:11%;right:11%;bottom:8px;background:linear-gradient(#e2b777,#b98448);border:2px solid #8a5a2b;box-shadow:0 8px 18px #0009;border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;transform-origin:50% 0;animation:bn-close .55s ease-in both;z-index:40;overflow:hidden}
.bn-cover img{width:min(72px,55%);border-radius:50%}
.bn-trays{flex:none;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-template-rows:repeat(var(--rows,2),62px);gap:5px;background:#120c09;border-radius:16px;padding:6px;margin-top:4px;border-top:3px solid #d99a3d}
/* a short phone: the hearts and the score move up into the page's header (unless it is announcing an order), and the box gets their room */
@media (max-height:720px){
.bn-trays{grid-template-rows:repeat(var(--rows,2),56px);gap:3px;padding:4px}
.bn-on header:not(.ready) p,.bn-on header:not(.ready) #logo{visibility:hidden}
header:not(.ready)~#bon{top:66px}
header:not(.ready)~#bon .bn-hud{position:fixed;top:16px;left:64px;right:64px;max-width:300px;margin:auto;height:44px;gap:4px;white-space:nowrap;font-size:13px}
header:not(.ready)~#bon .bn-score b{font-size:19px}
header:not(.ready)~#bon .bn-hearts{gap:2px}
header:not(.ready)~#bon .bn-combo{font-size:12px;padding:1px 6px}
}
.bn-item{position:relative;display:grid;grid-template-rows:minmax(0,1fr) auto;place-items:center;padding:2px 1px 3px;border-radius:12px;background:linear-gradient(#f7e2bd,#e6bd80);color:#1a0d02;min-height:56px;box-shadow:0 3px 0 #7d5324;touch-action:none}
.bn-item:active{transform:translateY(2px);box-shadow:0 1px 0 #7d5324}
.bn-item.off{visibility:hidden}
.bn-face{position:relative;display:grid;place-items:center;width:100%;height:100%;min-height:0;pointer-events:none}
.bn-face img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.bn-name{font:700 11.5px/1 Heebo,sans-serif;text-align:center;text-wrap:balance;pointer-events:none}
.bn-bottle{position:absolute;bottom:0;width:21px;height:calc(100% - 11px);border-radius:7px 7px 5px 5px;background:var(--sauce);box-shadow:inset -4px 0 0 #0002,inset 3px 0 0 #fff5,0 0 0 1.500px #0005}
.bn-bottle::before{content:"";position:absolute;left:5px;top:-9px;width:11px;height:9px;background:#1c1714;clip-path:polygon(35% 0,65% 0,75% 55%,100% 55%,100% 100%,0 100%,0 55%,25% 55%)}
.bn-bottle i{position:absolute;left:0;right:0;top:36%;height:30%;background:#fff7ec;border-block:2px solid #ff8a1f}
.bn-item.squeeze .bn-bottle{animation:bn-squeeze .3s ease-out}
.bn-item.hint{outline:4px solid #fff7ec;outline-offset:0;animation:bn-hint .9s ease-in-out infinite}
.bn-item.new::after{content:"חדש";position:absolute;top:-6px;inset-inline-start:-3px;background:#d8261c;color:#fff;font:700 11px/1.3 Heebo,sans-serif;padding:0 5px;border-radius:6px;z-index:2}
.bn-item.back{animation:bn-shake .35s}
.bn-ghost{position:fixed;width:74px;height:60px;margin:-60px 0 0 -37px;z-index:20}
.bn-ghost .bn-bottle{height:48px}
.shake{animation:bn-shake .35s}
.bn-banner{position:absolute;inset:196px 14px auto;z-index:9;text-align:center;background:#ffd23c;color:#1a0d02;font:400 21px/1.2 "Secular One",Heebo,sans-serif;padding:9px 12px!important;border-radius:14px;box-shadow:0 6px 16px #0008;pointer-events:none}
.bn-banner.rush{background:#d8261c;color:#fff}
.bn-banner.show{animation:bn-banner .35s cubic-bezier(.3,1.600,.5,1)}
#bon.rush{box-shadow:inset 0 0 0 4px #d8261c}
#bon.red{animation:bn-red .6s}
.bn-say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@keyframes bn-print{from{transform:translateY(-105%)}}
@keyframes bn-hurry{25%{transform:rotate(1.200deg)}75%{transform:rotate(-1.200deg)}}
@keyframes bn-fall{from{translate:0 -110px;opacity:0}30%{opacity:1}}
@keyframes bn-pop{from{transform:scale(.5) translateY(-30px)}}
@keyframes bn-hand{0%{opacity:0;transform:translate(-55%,-35%)}35%,60%{opacity:1;transform:none}100%{opacity:0;transform:translate(-40%,-25%)}}
@keyframes bn-note{0%{opacity:0;transform:translateY(8px)}12%,75%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-16px)}}
@keyframes bn-close{from{transform:scaleY(0);bottom:70%}}
@keyframes bn-away{0%,60%{transform:none;opacity:1}100%{transform:translateX(-105%) rotate(-7deg);opacity:0}}
@keyframes bn-squeeze{40%{transform:scale(1.350,.7) rotate(-12deg)}}
@keyframes bn-hint{50%{outline-color:#ff5a1f;background:linear-gradient(#fff,#ffe9b0)}}
@keyframes bn-shake{20%,60%{translate:-7px 0}40%,80%{translate:7px 0}}
@keyframes bn-banner{from{transform:scale(.6);opacity:0}}
@keyframes bn-red{20%{background-color:#a01b10;box-shadow:inset 0 0 80px #ff2a14}}
`;
})();
