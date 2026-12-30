/* The letter of dismissal in the kitchen game: what Avishai writes when a shift is lost, the card on the end screen, and the
   picture of it to share (a story, 1080x1920). The picture is drawn on the phone; nothing is sent anywhere.
   bon.js calls write() once for a game, then card(), prepare() and share(). */
(() => {
  const HOOK = ['כמה זמן תחזיקו', 'עד שאבישי מפטר אתכם?'], SITE = 'habikta-burger.com/service', FAST = 40;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  /* ---- the words. Only what really happened, so every number is a count of this game ----
     g: served (dishes), t (seconds), meat (patties binned), guests (left with no food), woman (one of them was a woman),
     wrong (wrong ingredients), odd (the name of the one put most often in a dish it does not belong to, or nothing) */
  function write(g, rnd = Math.random) {
    const fast = g.t < FAST, facts = [];
    // the most telling first; two at most, one when the speed is told too
    if (g.meat) facts.push(['meat', g.meat === 1 ? 'קציצה אחת שהלכה לפח' : `${g.meat} קציצות שהלכו לפח`]);
    if (g.wrong > 2 && g.odd) facts.push(['odd', g.odd + ' במקום שאף אחד לא ביקש']);
    if (g.guests) facts.push(['guests', g.guests === 1 ? 'לקוח אחד שהלך רעב' : `${g.guests} לקוחות שהלכו רעבים`]);
    const spice = ['חיוך מיותר', 'הסתכלות ממושכת על הטיימר'];
    if (g.woman) spice.push('לקוחה שביקשה את הכוכב בחזרה');
    if (g.meat > 1) spice.push('הפח הגיש תלונה על עומס');
    const order = ['guests', 'odd', 'meat'], told = facts.slice(0, fast ? 1 : 2).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(q => q[1]);
    const last = spice[Math.min(spice.length - 1, rnd() * spice.length | 0)];
    return {
      held: g.served === 0 ? 'לא החזקת אפילו מנה אחת.' : g.served === 1 ? 'החזקת מנה אחת.' : `החזקת ${g.served} מנות.`,
      why: (told.length ? told.join(', ') + ' ו' + last : last) + '.' + (fast ? ' שברת שיא. של מהירות פיטורים.' : ''),
    };
  }
  const TITLE = 'מכתב פיטורים', WHY = 'סיבת הפיטורים:', APRON = 'הסינר נשאר אצלי.', SIGN = 'אבישי';

  function card(l) {
    const c = el('section', 'bn-letter'), h = el('h2', '', TITLE), why = el('p'), end = el('p'), boss = el('img'); h.tabIndex = -1;
    why.append(el('b', '', WHY), ' ' + l.why); end.append(APRON, el('i', '', SIGN)); boss.alt = ''; boss.src = 'bon/boss-fired.webp';
    c.append(h, el('p', '', l.held), why, end, boss); return c;
  }

  /* ---- the picture. It is ready before the tap: an iPhone opens the share window only straight from a tap ---- */
  let file = null, turn = 0, making = Promise.resolve(), url = '';
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function wrap(q, text, width) {
    const out = []; let line = '';
    for (const w of text.split(' ')) { const next = line ? line + ' ' + w : w; if (line && q.measureText(next).width > width) { out.push(line); line = w; } else line = next; }
    out.push(line); return out;
  }
  async function draw(l) {
    const some = HOOK.join('') + TITLE;
    const [boss, logo] = await Promise.all([load('bon/boss-fired.webp'), load('logo.webp'), ...['400 80px "Secular One"', '400 50px Heebo', '700 50px Heebo'].map(f => document.fonts.load(f, some + '09').catch(() => {}))]);
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const q = c.getContext('2d');
    const big = (z) => `400 ${z}px "Secular One",Heebo,sans-serif`, small = (z, w = 400) => `${w} ${z}px Heebo,Arial,sans-serif`; q.direction = 'rtl';
    const back = q.createRadialGradient(540, 900, 80, 540, 900, 1200); back.addColorStop(0, '#ffb02e'); back.addColorStop(.55, '#f4701f'); back.addColorStop(1, '#c92a17'); q.fillStyle = back; q.fillRect(0, 0, 1080, 1920);
    q.fillStyle = '#ffffff1c'; for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; q.beginPath(); q.moveTo(540, 900); q.lineTo(540 + 1500 * Math.cos(a), 900 + 1500 * Math.sin(a)); q.lineTo(540 + 1500 * Math.cos(a + .17), 900 + 1500 * Math.sin(a + .17)); q.fill(); }
    q.fillStyle = '#080808'; q.beginPath(); q.arc(540, 212, 108, 0, 7); q.fill(); q.save(); q.beginPath(); q.arc(540, 212, 106, 0, 7); q.clip(); q.drawImage(logo, 434, 106, 212, 212); q.restore();
    q.textAlign = 'center'; q.lineJoin = 'round'; q.strokeStyle = '#2a1208'; q.lineWidth = 22; q.fillStyle = '#fff';
    HOOK.forEach((t, i) => { q.font = big(92); q.strokeText(t, 540, 428 + i * 102); q.fillText(t, 540, 428 + i * 102); });
    // the letter: as high as its words
    q.font = small(50); const W = 940, P = 64, rows = [l.held, null, ...wrap(q, l.why, W - 2 * P), APRON], H = 178 + rows.length * 62 + 110;
    q.save(); q.translate(540, 596 + H / 2); q.rotate(-.035); q.shadowColor = '#0007'; q.shadowBlur = 36; q.shadowOffsetY = 14; q.fillStyle = '#fff7e6'; q.fillRect(-W / 2, -H / 2, W, H); q.shadowColor = 'transparent';
    q.fillStyle = '#d8261c'; q.fillRect(-W / 2, -H / 2, W, 18); q.fillStyle = '#1a0d02'; q.font = big(88); q.fillText(TITLE, 0, -H / 2 + 116);
    q.textAlign = 'right'; let y = -H / 2 + 200; const x = W / 2 - P;
    for (const t of rows) { q.font = small(50, t ? 400 : 700); q.fillText(t || WHY, x, y); y += 62; }
    q.fillStyle = '#d8261c'; q.font = big(84); q.save(); q.translate(x, y + 28); q.rotate(-.06); q.fillText(SIGN, 0, 0); q.restore(); q.restore();
    // the counter with the address, and the boss behind it
    const top = 1570, bw = 480, bh = bw * boss.height / boss.width; q.drawImage(boss, 44, top - bh + 6, bw, bh);
    q.fillStyle = '#d9dde0'; q.fillRect(0, top, 1080, 18); q.fillStyle = '#2b1a0e'; q.fillRect(0, top + 18, 1080, 1920);
    q.textAlign = 'center'; q.direction = 'ltr'; q.fillStyle = '#ffd23c'; q.font = small(62, 700); q.fillText(SITE, 540, top + 112);
    return new Promise((ok, no) => c.toBlob(b => b ? ok(new File([b], 'habikta.jpg', { type: 'image/jpeg' })) : no(new Error('no picture')), 'image/jpeg', .92));
  }
  function prepare(l) {
    const mine = ++turn; file = null;
    making = draw(l).then(f => { if (mine === turn) file = f; }, () => {});
    making.again = () => prepare(l); return making;
  }
  const can = () => { try { return !!file && !!navigator.share && !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
  /* true: the phone's window took care of it (also when the player closed it) */
  const send = () => navigator.share({ files: [file] }).then(() => true, e => e?.name === 'AbortError');
  function share(at) { if (can()) send().then(done => { if (!done) view(at); }); else view(at); }
  /* no share window here (or the picture was not ready yet): the picture itself, to keep with a long press */
  async function view(at) {
    if (!at || at.hidden || at.querySelector('.bn-view')) return;
    const from = document.activeElement, box = el('div', 'bn-view'), say = el('p', '', 'רגע, המכתב בהדפסה...'), row = el('div', 'row'), shut = el('button', '', 'סגירה'); shut.type = 'button';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', TITLE); say.setAttribute('aria-live', 'polite');
    const close = () => { box.remove(); from?.focus?.({ preventScroll: true }); }; shut.onclick = close;
    box.onkeydown = e => {
      if (e.key === 'Escape') return close(); if (e.key !== 'Tab') return;
      const all = [...row.children], i = all.indexOf(document.activeElement); e.preventDefault(); all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus();
    };
    row.append(shut); box.append(say, row); at.append(box); shut.focus({ preventScroll: true });
    if (!file) await making; if (!file) await making.again?.();
    if (!box.isConnected) return; if (!file) { say.textContent = 'התמונה לא נוצרה, נסו שוב'; return; }
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(file);
    const pic = el('img'); pic.alt = 'מכתב הפיטורים שלך'; pic.src = url; say.textContent = 'לחיצה ארוכה על התמונה שומרת אותה'; box.prepend(pic);
    let go; if (can()) { go = el('button', 'main', 'לשתף'); go.type = 'button'; go.onclick = () => void send(); } else { go = el('a', 'main', 'לשמור את התמונה'); go.href = url; go.download = file.name; }
    row.prepend(go);
  }

  window.BonLetter = { write, card, prepare, share, HOOK, file: () => file };
  const css = el('style'); css.textContent = `
.bn-letter{position:relative;flex:none;align-self:center;width:calc(100% - 10px);margin-block:6px;background:#fff7e6;color:#1a0d02;border-top:7px solid #d8261c;border-radius:3px;padding:8px 16px 10px;text-align:start;transform:rotate(-1.5deg);box-shadow:0 8px 20px #000a}
#bonend .bn-letter h2{font-size:31px;line-height:1.1;color:#1a0d02;text-align:center;margin-bottom:4px}
#bonend .bn-letter p{font-size:18px;line-height:1.36}
.bn-letter p:last-of-type{padding-left:104px;min-height:76px}
.bn-letter i{display:block;font:400 30px/1.1 "Secular One",Heebo,sans-serif;color:#d8261c;transform:rotate(-4deg);width:max-content}
.bn-letter img{position:absolute;left:4px;bottom:0;width:96px;height:auto}
#bonend.snug .bn-letter{margin-block:3px;padding:5px 14px 6px}#bonend.snug .bn-letter h2{font-size:27px;margin-bottom:1px}#bonend.snug .bn-letter p{font-size:17px;line-height:1.3}
#bonend.small .bn-letter p{font-size:16px;line-height:1.26}#bonend.small .bn-letter h2{font-size:24px}
#bonend.small .bn-letter p:last-of-type{min-height:44px;padding-left:66px}#bonend.small .bn-letter i{display:inline-block;font-size:24px;margin-inline-start:12px}#bonend.small .bn-letter img{width:60px}
#bonend.tiny{gap:5px}#bonend.tiny .bn-go{flex-wrap:nowrap}#bonend.tiny .bn-go button{flex:1.500 1 0;font-size:16px;padding:0 4px}#bonend.tiny .bn-go .main{font-size:20px}#bonend.tiny .bn-go button:last-child{flex:1 1 0}#bonend.tiny .bn-letter img{display:none}#bonend.tiny .bn-letter p:last-of-type{padding-left:0;min-height:0}
.bn-view{position:fixed;inset:0;z-index:50;background:#0b0908f2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px 16px}
.bn-view img{flex:0 1 auto;min-height:0;max-width:100%;max-height:calc(100dvh - 130px);border-radius:12px;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto;touch-action:auto}
.bn-view p{font-size:16px}
.bn-view .row{display:flex;gap:8px;width:min(100%,380px)}
.bn-view .row>*{flex:1;display:grid;place-items:center;min-height:50px;border-radius:16px;background:#ffffff26;color:#fff7ec;font-size:17px;text-decoration:none}
.bn-view .row .main{flex:1.600;background:#ff8a1f;color:#1a0d02;font-weight:700}`;
  document.head.append(css);
})();
