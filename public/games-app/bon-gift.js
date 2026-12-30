/* "שתייה חינם" in the kitchen game: the card on the end screen, the chip on the map of shifts and what it opens.
   Here is only what is shown. Who gets a code and when is decided by the server (docs/sql/game_drink_gift.sql), through the
   page around the games (src/pages/Games.tsx, src/lib/drinkGift.ts). bon.js calls map() and end(); without that page nothing shows. */
(() => {
  /* the shift that brings the drink: finished with a star or more */
  const SHIFT = 'thu', DAY = 'חמישי';
  const TERMS = 'קוד אחד ללקוח, עד 20 ביום, לא כולל אלכוהול, אין כפל מבצעים';
  const OFFERED = 'habikta_drink_offered';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const tell = (type, more) => { if (parent !== window) parent.postMessage({ type, ...more }, location.origin); };
  /* state: none | play | ready | busy | full | error | fake | code (with code, until, demo) */
  let st = { state: 'none' }, map = null, passed = false, card = null, sheet = null;

  const claim = () => { st = { state: 'busy' }; draw(); tell('habikta-drink-claim'); };
  const button = (text, f, cls) => { const b = el('button', cls || 'main', text); b.type = 'button'; b.onclick = f; return b; };
  async function copy(b) {
    const code = st.code.replace(/\D/g, '');
    try { await navigator.clipboard.writeText(code); }
    catch { const t = el('textarea'); t.value = code; t.style.cssText = 'position:fixed;opacity:0'; b.after(t); t.select(); try { document.execCommand('copy'); } catch {} t.remove(); b.focus(); }
    b.textContent = 'הועתק!'; setTimeout(() => { b.textContent = 'העתקה'; }, 1800);
  }
  /* what is in the card, on the end screen (close is null) and over the map */
  function fill(box, close) {
    const q = st.state, line = (text, cls) => { const p = el('p', cls, text); box.append(p); return p; };
    box.textContent = '';
    const pic = el('img'); pic.alt = ''; pic.src = 'bon/drink.webp'; box.append(pic);
    const h = el('h3', '', q === 'fake' ? 'שתייה חינם' : 'מגיעה לך שתייה חינם!'); h.id = close ? 'bgift-title' : ''; box.append(h);
    if (q === 'code') {
      const row = el('div', 'code'), c = el('b', '', st.code), b = button('העתקה', () => copy(b), 'copy'); c.dir = 'ltr'; b.setAttribute('aria-label', 'העתקת הקוד'); row.append(c, b); box.append(row);
      line(st.demo ? 'דוגמה בלבד: גרסת בדיקה לא מוציאה קודים' : 'בקניית המבורגר, בתוקף עד ' + st.until, 'until');
      // with an order on its way, no invitation to order
      if (!document.getElementById('we')?.hidden) box.append(button('להזמנה', () => tell('habikta-game-close', { order: 'drink' })));
    } else if (q === 'full') { line('השתייה של היום נגמרה. עוד 20 פחיות מחכות מחר'); if (close) box.append(button('הבנתי', close)); }
    else if (q === 'busy') line('רגע, מכינים לך קוד...');
    else if (q === 'error') { line('לא הצלחנו להוציא קוד כרגע'); box.append(button('לנסות שוב', claim)); }
    else if (q === 'fake') { line('הקוד לא יצא - אסור להשתמש ב-AI'); if (close) box.append(button('הבנתי', close)); }
    else if (q === 'ready') { line(`עברת את משמרת ${DAY}. פחית אחת עלינו, בקניית המבורגר.`); box.append(button('לקבל את הקוד', claim)); }
    else { line(close ? `עברת את משמרת ${DAY}. עוברים עוד משמרת אחת, איזו שבא לך מהשבוע, והקוד שלך.` : 'הקוד לא יצא הפעם. עוברים עוד משמרת אחת, איזו שבא לך מהשבוע, ומנסים שוב.'); if (close) box.append(button('יאללה', close)); }
    box.append(el('small', '', TERMS));
  }
  const due = () => passed && st.state !== 'none';
  function shut() { if (!sheet) return; sheet.remove(); sheet = null; map?.querySelector('.bgift-chip')?.focus({ preventScroll: true }); }
  function open() {
    if (sheet) return;
    sheet = el('div', 'bgift-over'); const box = el('section', 'bgift'), x = button('×', shut, 'x'); x.setAttribute('aria-label', 'סגירה');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'bgift-title');
    const body = el('div', 'body'); body.setAttribute('aria-live', 'polite'); box.append(x, body); sheet.append(box); sheet.onclick = e => { if (e.target === sheet) shut(); };
    sheet.onkeydown = e => {
      if (e.key === 'Escape') return shut();
      if (e.key !== 'Tab') return;
      const all = [...box.querySelectorAll('button')], first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    map.append(sheet); fill(body, shut); (body.querySelector('.main') || x).focus({ preventScroll: true });
  }
  const offered = () => { try { return localStorage.getItem(OFFERED) === '1'; } catch { return true; } };
  const offer = () => { try { localStorage.setItem(OFFERED, '1'); } catch {} };
  function draw() {
    if (card) { fill(card, null); window.BonFit?.(); }
    if (sheet) { const body = sheet.querySelector('.body'), had = body.contains(document.activeElement); fill(body, shut); if (had) (body.querySelector('.main') || sheet.querySelector('.x')).focus({ preventScroll: true }); }
    if (!map) return;
    map.querySelector('.bgift-chip')?.remove(); map.classList.toggle('gifted', due());
    if (!due()) return void shut();
    const chip = button('', open, 'bgift-chip'), pic = el('img'); pic.alt = ''; pic.src = 'bon/drink.webp'; chip.append(pic);
    if (st.state === 'code') { const c = el('b', '', st.code); c.dir = 'ltr'; chip.append(el('span', '', 'שתייה חינם:'), c); } else chip.append(el('span', '', 'מגיעה לך שתייה חינם'));
    map.querySelector('.bn-week').before(chip);
    // whoever passed the shift before there was a gift hears of it once by itself; after that the chip is there
    if (!map.hidden && (st.state === 'ready' || st.state === 'play') && !offered()) { offer(); open(); }
  }
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== parent || parent === window || e.data?.type !== 'habikta-drink') return;
    if (st.state === 'busy' && !e.data.claimed) return;       // an answer to an older question
    st = e.data; draw();
  });
  window.BonGift = {
    SHIFT,
    map(at, yes) { map = at; passed = yes; card = null; draw(); },
    /* the end of any shift, once the fifth was passed and until there is a code. A lost shift brings none: the card is there only when a
       shift that was passed before still waits (a day with no cans left, no connection) */
    end(at, yes, won) {
      card = null; at.classList.remove('gifted'); if (!yes || st.state === 'none' || st.state === 'code' || !won && (st.state === 'play' || st.state === 'fake')) return;
      passed = true; offer(); card = el('section', 'bgift'); card.setAttribute('aria-live', 'polite'); at.classList.add('gifted'); at.querySelector('.bn-kept')?.remove(); at.querySelector('.bn-real').before(card); claim();
    },
  };
  const css = el('style'); css.textContent = `
.bgift,.bgift .body{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:6px 12px;text-align:center}
.bgift{position:relative;background:#fff7e6;color:#1a0d02;border-radius:20px;border-top:7px solid #ff8a1f;padding:10px 14px 9px}
.bgift .body{grid-column:span 2}
.bgift>*,.bgift .body>*{grid-column:span 2}
.bgift>img,.bgift .body>img{grid-column:1;height:58px;width:auto}
.bgift>h3,.bgift .body>h3{grid-column:2;margin:0;font:400 25px/1.1 "Secular One",Heebo,sans-serif;text-align:right;text-wrap:balance}
.bgift p{margin:0;font-size:17px;line-height:1.35;text-wrap:balance}
.bgift .until{font-weight:700}
.bgift .code{display:flex;align-items:center;justify-content:center;gap:10px;border:2px dashed #d8261c;border-radius:14px;background:#fff;padding:3px 6px 3px 10px}
.bgift .code b{flex:1;font:700 27px/1 Heebo,sans-serif;letter-spacing:.06em;font-variant-numeric:tabular-nums;user-select:all;-webkit-user-select:all}
.bgift .copy{background:#1a0d02;color:#fff7e6;border-radius:11px;min-height:44px;min-width:82px;padding:0 10px;font-size:15px;font-weight:700}
.bgift .main{background:#d8261c;color:#fff;border-radius:14px;min-height:48px;font:400 20px/1.1 "Secular One",Heebo,sans-serif}
.bgift small{font-size:12.500px;line-height:1.3;color:#5b4a34}
.bgift .x{position:absolute;top:2px;left:4px;width:44px;height:44px;background:none;color:#1a0d02;font-size:26px;line-height:1;padding:0;z-index:1}
.bgift-over{position:fixed;inset:0;z-index:40;background:#1a0d02c9;display:grid;place-items:center;padding:16px}
.bgift-over .bgift{width:min(100%,380px);padding:16px 16px 14px;animation:bn-pop .3s cubic-bezier(.3,1.600,.5,1)}
.bgift-over h3{padding-left:34px}
.bgift-chip{display:flex;align-items:center;justify-content:center;gap:8px;flex:none;align-self:center;min-height:44px;padding:2px 16px;border-radius:22px;background:#fff7e6;color:#1a0d02;font-size:16px;box-shadow:inset 0 0 0 2px #ff8a1f}
.bgift-chip img{height:34px;width:auto}.bgift-chip b{font-size:18px;letter-spacing:.04em}
@media (max-height:759px){#bonmap.gifted h2{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
@media (min-height:760px){#bonmap.gifted .bn-door{height:66px;border-bottom-width:6px}#bonmap.gifted .bn-door img,#bonmap.gifted .bn-door svg{width:56px;height:56px}#bonmap.gifted h2{font-size:25px}#bonmap.gifted .bcon{font-size:13px;gap:6px;padding:4px 6px 4px 9px;min-height:44px}#bonmap.gifted .bcon i{padding:6px 8px;font-size:13px}}
#bonmap.gifted .bn-hook{display:none}
#bonend.gifted .bn-real{display:none}
@media (max-width:400px){.bgift small{font-size:11.500px}}
@media (max-height:720px){#bonend.gifted{gap:7px}#bonend.gifted h2{font-size:32px}#bonend.gifted>.bn-stars svg{width:46px;height:46px}#bonend .bgift{padding:7px 12px 7px;gap:4px 10px}#bonend .bgift img{height:44px}#bonend .bgift h3{font-size:23px}}
#bonend.small .bgift{border-top-width:4px;padding:5px 10px;gap:3px 8px}#bonend.small .bgift img{height:36px}#bonend.small .bgift h3{font-size:20px}#bonend.small .bgift p{font-size:14px}
@media (prefers-reduced-motion:reduce){.bgift-over .bgift{animation:none}}`;
  document.head.append(css);
})();
