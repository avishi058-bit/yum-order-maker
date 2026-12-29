/* The contest in the kitchen game: the best score of the endless shift ('free'). The banner on the map of shifts, the card on the
   end screen, and the record of how a run was played. The database decides everything (docs/sql/bon_contest.sql), through the page
   around the games (src/hooks/useBonContest.tsx). bon.js calls start, dish, finish, map and end; with no contest nothing shows. */
(() => {
  const SHIFT = 'free';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const tell = (type, more) => { if (parent !== window) parent.postMessage({ type, ...more }, location.origin); };
  const button = (text, cls, f) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
  const num = v => Number(v).toLocaleString('he-IL');
  /* undefined: not known yet; null: no contest. {prize, until, over, top, me, own, waits}, see useBonContest.tsx */
  let contest, result = '', last = 0, map = null, end = null, run = null;

  /* ---- how the run was played, kept with the score so a suspicious one can be looked into. Nothing about the person ---- */
  const push = e => {
    if (!run || e.repeat) return;
    if (e.type === 'click') { if (e.isTrusted) run.clicks++; return; }
    run.n++; if (!e.isTrusted) run.fake++;
    const k = e.pointerType || 'key'; run.kinds[k] = (run.kinds[k] || 0) + 1;
    if (run.taps.length < 1200) run.taps.push([Math.round(performance.now() - run.t0), Math.round(e.clientX || 0), Math.round(e.clientY || 0)]);
  };
  for (const type of ['pointerdown', 'keydown', 'click']) document.addEventListener(type, push, true);
  document.addEventListener('visibilitychange', () => { if (run && document.hidden) run.hid++; });
  function record(s) {
    const { t0, ...p } = run;
    return { v: 1, w: innerWidth, h: innerHeight, dpr: Math.round((devicePixelRatio || 1) * 100) / 100, touch: navigator.maxTouchPoints || 0, auto: !!navigator.webdriver,
      ms: Math.round(performance.now() - t0), t: Math.round(s.t * 10) / 10, ...p };
  }

  /* ---- the banner on the map. A tap opens the table ---- */
  function banner() {
    if (!map) return;
    const had = map.querySelector('.bcon'), focus = had && had === document.activeElement, c = contest; had?.remove(); map.classList.toggle('contest', !!c);
    if (!c) return;
    const b = button('', 'bcon' + (c.over ? ' over' : ''), () => tell('habikta-bon-table')), first = c.top[0];
    b.append(el('span', '', !c.over ? `תחרות: התוצאה הכי טובה במשמרת האינסופית זוכה ב${c.prize}. עד ${c.until}`
      : c.me?.rank === 1 ? `ניצחת! מראים את המסך הזה בהבקתה ומקבלים ${c.prize}` : 'התחרות נגמרה' + (first ? `. מקום ראשון: ${first.name}` : '')));
    b.append(el('i', '', c.me?.rank ? 'מקום ' + num(c.me.rank) : 'לטבלה'));
    map.querySelector('.bn-week').before(b); if (focus) b.focus({ preventScroll: true });
  }

  /* ---- the card at the end of the endless shift ---- */
  const BAD = { late: 'נגמר הזמן, התוצאה הזאת לא נספרה', offline: 'אין חיבור, התוצאה הזאת לא נרשמה', refused: 'התוצאה הזאת לא נרשמה', fake: 'התוצאה לא נכנסה לתחרות - אסור להשתמש ב-AI',
    held: 'התוצאה הזאת מחכה לבדיקה של הבקתה לפני שהיא נכנסת לטבלה' };
  /* [the big line, the line under it, may he join now] */
  function words() {
    const c = contest, me = c.me, first = c.top[0];
    if (result === 'wait') return ['רגע, רושמים את התוצאה...', ''];
    if (c.over) return [result === 'late' ? BAD.late : 'התחרות נגמרה', ''];
    const place = me?.rank ? `מקום ${num(me.rank)} בתחרות` : '', can = 'נכנסים לתחרות כדי שתיספר', join = !me && c.own > 0;
    if (result === 'held' && !me) return [BAD.held, c.waits ? can : '', c.waits];
    if (BAD[result]) return [BAD[result], place, join];
    if (place) return [me.rank === 1 ? 'מקום ראשון! עכשיו שומרים עליו' : place, me.rank > 1 ? `עוד ${num(first.score - me.score + 1)} נקודות והמקום הראשון שלך` : '', false];
    if (!join) return [`התוצאה הכי טובה עד ${c.until} זוכה ב${c.prize}`, ''];
    return [!first || last > first.score ? 'התוצאה הזאת שווה מקום ראשון!' : 'התוצאה נשמרה', can, true];
  }
  function card() {
    if (!end) return;
    const had = end.querySelector('.bcard'); had?.remove(); end.classList.toggle('contest', !!contest); if (!contest) return;
    const [big, small, join] = words(), box = el('section', 'bcard'), go = el('div', 'row'); box.setAttribute('aria-live', 'polite');
    box.append(el('h3', '', big)); if (small) box.append(el('p', '', small));
    if (join) go.append(button('להיכנס לתחרות', 'main', () => tell('habikta-bon-join')));
    go.append(button('לכל הטבלה', 'all', () => tell('habikta-bon-table'))); box.append(go);
    end.querySelector('.bn-sum').after(box); fit();
  }
  /* everything on one screen: the picture of the collapse gets lower, then it leaves, and only then the last review */
  function fit() {
    const over = () => end.scrollHeight > end.clientHeight + 1;
    end.classList.remove('bare'); if (over()) end.classList.add('tight'); if (over()) end.classList.add('bare'); if (over()) end.querySelector('.bn-kept')?.remove();
  }
  addEventListener('resize', () => { if (end && !end.hidden && contest) fit(); });

  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== parent || parent === window) return;
    if (e.data?.type === 'habikta-table-closed' && e.data.game === 'bon') return void document.querySelector('#bonend:not([hidden]) .bcard .all, #bonmap:not([hidden]) .bcon')?.focus({ preventScroll: true });
    if (e.data?.type !== 'habikta-bon-contest') return;
    contest = e.data.contest; if (e.data.result) result = e.data.result;
    banner(); card();
  });
  window.BonContest = {
    SHIFT,
    start(shift) {
      run = null; result = ''; end = null; if (shift !== SHIFT || contest === null || contest?.over) return;
      run = { t0: performance.now(), n: 0, fake: 0, clicks: 0, hid: 0, kinds: {}, dishes: [], taps: [] }; tell('habikta-bon-run-start');
    },
    dish(t, gain) { run?.dishes.push([Math.round(t * 10) / 10, gain]); },
    finish(s) { if (!run) return; last = s.points; result = 'wait'; const play = record(s); run = null; tell('habikta-bon-run-finish', { score: s.points, play }); },
    map(at) { map = at; end = null; tell('habikta-bon-contest-ask'); banner(); },
    end(at, shift) { end = shift === SHIFT ? at : null; at.classList.remove('contest', 'bare'); card(); },
  };
  const css = el('style'); css.textContent = `
.bcon{display:flex;align-items:center;gap:10px;flex:none;order:1;min-height:48px;padding:5px 8px 5px 12px;border-radius:14px;background:linear-gradient(135deg,#ffe27a,#ffb52e);color:#1a0d02;text-align:start;font-weight:700;font-size:15px;line-height:1.25}
#bonmap .bn-week{order:2}
.bcon span{flex:1;text-wrap:balance}
.bcon i{flex:none;font-style:normal;background:#1a0d02;color:#ffe9b8;border-radius:10px;padding:6px 10px;font-size:14px;line-height:1.2}
.bcon.over{background:#fff7e6}
.bcard{flex:none;display:grid;gap:5px;background:linear-gradient(135deg,#ffe27a,#ffb52e);color:#1a0d02;border-radius:20px;padding:10px 12px}
.bcard h3{margin:0;font:400 22px/1.15 "Secular One",Heebo,sans-serif;text-wrap:balance}
#bonend .bcard p{font-size:16px;line-height:1.3}
.bcard .row{display:flex;gap:8px;margin-top:3px}
.bcard button{flex:1;border-radius:14px;min-height:44px;padding:0 8px;font-size:16px;font-weight:700;background:#1a0d021f;color:#1a0d02}
.bcard .main{flex:1.500;background:#1a0d02;color:#ffe9b8}
#bonend.bare .bn-crash{display:none}
@media (max-height:759px){#bonmap.contest h2{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.bcon{font-size:14px;min-height:46px}#bonend.contest h2{font-size:32px}#bonend.contest{gap:7px}#bonend.contest.gifted{gap:5px}#bonend.contest.gifted h2{font-size:27px}.bcard{padding:8px 12px}.bcard h3{font-size:20px}}`;
  document.head.append(css);
})();
