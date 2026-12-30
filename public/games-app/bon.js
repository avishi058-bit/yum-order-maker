/* "סרוויס בבקתה". The player is the cook: order slips come in from the kitchen printer with real dishes from the menu,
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
  /* what is in every tray, six in a row; `row` counts from the bottom one, and a tray never moves from its place. No row: the meat, next to the grill */
  const ITEMS = {
    bun: { name: 'לחמנייה', row: 1 }, leaf: { name: 'חסה', row: 1 }, tomato: { name: 'עגבנייה', row: 1 }, onion: { name: 'בצל', row: 1 }, pickle: { name: 'חמוצים', row: 1 }, aioli: { name: 'איולי', row: 1, sauce: '#f1e6c4' },
    ched: { name: 'צ׳דר טבעוני', row: 2 }, fries: { name: 'צ׳יפס', row: 2 }, drink: { name: 'שתייה', row: 2 }, pepper: { name: 'ריבת פלפלים', row: 2, sauce: '#c8301c' }, maple: { name: 'מייפל', row: 2, sauce: '#c4761a' }, strips: { name: 'רוסטביף', row: 2 },
    egg: { name: 'ביצת עין', row: 3 }, jam: { name: 'ריבת בצל', row: 3 }, garlic: { name: 'קונפי שום', row: 3 }, rings: { name: 'טבעות בצל', row: 3 }, chicken: { name: 'קריספי צ׳יקן', row: 3 }, veggie: { name: 'צמחונית', full: 'קציצה צמחונית', row: 3 },
    patty: { name: 'קציצה', many: 'קציצות' }, smash: { name: 'סמאש' },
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
  function layersOf(id, has, more = []) {
    const d = DISHES[id], h = k => k === 'egg' ? 2 : k === 'strips' && id === 'avishai' ? 1 : 0;
    const fill = [...VEG.filter(has), ...d.rest, ...more];
    return [0, 1, 2].flatMap(n => fill.filter(k => h(k) === n));
  }

  /* ---- the kitchen: the shifts, the guests and the grill. One new thing in every shift ---- */
  const GRILLED = { patty: 3.2, smash: 2 };               // seconds on every side
  /* tap: seconds for a tap in the least time that anyone gets, for him and for all before him (FAIR). wave: after so many dishes, a breath of so many seconds.
     two: how often a changed dish has a second change. quick: from this dish on the next guest comes at once and speaks shorter.
     `order`: the soldiers' order (ORDERS, one of `from`) comes once `at` dishes are out. ease: how much time it has, against the pace of the shift;
     tap: seconds for a tap in the least time that anyone gets (FAIR); calm: how much of that a guest who was told waits; then: from here on the pace and the slack are this much of what they were.
     `n` counts served dishes, `at` counts seconds. pace: seconds the guest allows for one tap; grill: the green zone, how long a
     finished patty stays warm, and the last seconds before it burns */
  const SHIFTS = [
    { id: 'sun', name: 'ראשון רגוע', what: 'מכירים את הגריל', goal: 3, pace: 5, slack: 14, grill: [14, 40, 20], stars: [607, 669], dishes: ['classic'], quick: 1, news: [],
      /* the joke of the last dish: once `after` dishes are out the boss looks in, and the next guest has a line of his own (he talks longer, his time does not run) */
      surprise: { after: 2, boss: 'מה זה החיוך הזה? יש לקוחות!', line: 'אמרו לי שיש פה מישהו חדש. נראה: {d}', talk: 2.6, hold: 1.2 } },
    { id: 'mon', name: 'שני רגוע', what: 'מועכים סמאש', goal: 6, pace: .4, slack: .5, flow: 0.3, tap: 1.09, quick: 0, wave: [3, 2.5], grill: [10, 26, 10], stars: [970, 1160], dishes: ['smash'],
      news: [{ n: 0, dish: 'smash', say: 'סמאש: שני כדורים, ומועכים' }, { n: 1, max: 2, say: 'שני לקוחות ביחד' }, { n: 3, dish: 'cheese', say: 'מנה חדשה: סמאש דאבל צ׳יז' }, { n: 5, dish: 'classic' }] },
    { id: 'tue', name: 'שלישי ארוחות', what: 'ארוחות ושינויים', goal: 7, pace: .4, slack: .5, flow: 0.3, tap: .975, max: 2, quick: 0, wave: [4, 2.5], two: .4, grill: [8, 22, 8], stars: [1110, 1390], dishes: ['classic', 'smash', 'cheese'], power: true,
      news: [{ n: 0, dish: 'classic', meal: .4, say: 'ארוחות: צ׳יפס ושתייה' }, { n: 2, change: .5, say: 'שינויים במנה: קוראים את האדום' }, { n: 4, who: { grandma: .3 } }] },
    { id: 'wed', name: 'רביעי קבוצות', what: 'קבוצות ולקוחות עצבניים', goal: 9, pace: .4, slack: .5, flow: 0.3, tap: .905, quick: 0, wave: [5, 3], two: .3, grill: [7, 19, 6], stars: [1660, 2230], max: 2, dishes: ['classic', 'smash', 'double'], power: true, meal: .25, change: .3,
      news: [{ n: 1, who: { grumpy: .35 }, guest: 'grumpy', say: 'יש גם לקוחות שמגיעים עצבניים' }, { n: 3, who: { group: .2 }, guest: 'group', say: 'קבוצה: אותה מנה לכולם' }, { n: 5, dish: 'crazy', say: 'מנה חדשה: קרייזי סמאש' }] },
    { id: 'thu', name: 'חמישי חזק', what: 'זוכרים את הקבוע', goal: 10, pace: 1.6, slack: 6, flow: 0.46, grill: [6, 17, 5], slots: 3, stars: [2200, 3050], max: 2, dishes: ['classic', 'cheese', 'smash'], power: true, meal: .25, change: .28, who: { grumpy: .15, grandma: .08, soldier: .15 },
      news: [{ n: 1, reg: 'yossi', say: 'לקוח קבוע: זוכרים מה הוא מזמין' }, { n: 4, max: 3, say: 'שלושה לקוחות ביחד' }, { n: 6, dish: 'avishai', say: 'מנה חדשה: אבישי שחוט לי פרה!' }, { n: 8, rush: true, say: 'לחץ של חמישי!' }] },
    { id: 'sat', name: 'מוצ״ש קרנבל', what: 'הכול ביחד', goal: 15, pace: 1.35, slack: 5, flow: 0.45, grill: [5, 15, 5], slots: 3, stars: [3280, 4100], max: 3, dishes: ['classic', 'cheese', 'crazy', 'avishai'], power: true, meal: .3, change: .3, who: { grumpy: .15, grandma: .08, soldier: .1, group: .08 },
      order: { at: 4, from: ['C', 'D', 'E'], ease: .95, calm: .8, then: .2, tap: .555 },
      news: [{ n: 0, say: 'קרנבל!' }, { n: 1, reg: 'yossi' }, { n: 2, dish: 'special', say: 'מנה חדשה: ספיישל הדגל' }, { n: 3, reg: 'ruti', say: 'עוד לקוחה קבועה' }, { n: 11, dish: 'chicken', say: 'מנה חדשה: קריספי צ׳יקן' }, { n: 11, dish: 'haf', say: 'מנה חדשה: חף מפשע' }, { n: 13, rush: true, say: 'לחץ של מוצ״ש!' }] },
    /* the two hardest days (`hard`: their own look on the map; `lines`: what guests say on that day, [for a man, for a woman] where the words differ) */
    { id: 'fast', name: 'יום לפני צום', what: 'כולם באים להתמלא', hard: true, goal: 15, pace: 1.04, slack: 3.8, flow: 0.42, grill: [5, 15, 5], slots: 3, stars: [3080, 3700], max: 3, dishes: ['classic', 'double', 'special', 'avishai'], power: true, meal: .55, change: .2, who: { grumpy: .3, soldier: .15, grandma: .06 },
      lines: [['{d}. ממלא מצברים למחר', '{d}. ממלאה מצברים למחר'], ['עוד אחת, מחר אני לא אוכל: {d}', 'עוד אחת, מחר אני לא אוכלת: {d}'], '{d}, ושתהיה גדולה. מחר צום'],
      order: { at: 4, from: ['D', 'B8'], ease: 1.3, calm: .7, then: .2, tap: .44 },
      news: [{ n: 0, say: 'ערב צום: כולם באים רעבים' }, { n: 2, reg: 'dudu', say: 'לקוח קבוע שאוהב בגדול' }, { n: 12, rush: true, say: 'לחץ של ערב צום!' }] },
    { id: 'pesach', name: 'יום לפני פסח', what: 'הלחמנייה האחרונה לפני המצות', hard: true, goal: 15, pace: 0.87, slack: 2.8, flow: 0.4, grill: [5, 14, 5], slots: 3, stars: [3050, 3680], max: 3, dishes: ['classic', 'smash', 'cheese', 'double', 'crazy', 'avishai', 'special', 'chicken', 'haf'], power: true, meal: .3, change: .35, who: { grumpy: .18, grandma: .08, soldier: .12, group: .08 },
      lines: ['{d}. מהר, לפני שזה חמץ!', '{d}. מחר כבר מצות', 'תן לי {d}, זה צריך להחזיק שבוע'],
      order: { at: 3, from: ['A', 'B'], ease: 1.95, calm: .8, then: .2, tap: .33 },
      news: [{ n: 0, say: 'ערב פסח: הלחמניות האחרונות' }, { n: 1, reg: 'yossi' }, { n: 2, reg: 'ruti' }] },
    /* the endless one starts as easy as the first shift and climbs in the same order */
    { id: 'free', name: 'משמרת אינסופית', what: 'עד שנגמרים הלבבות', slack: 12, grill: [14, 34, 14], grillTo: [5, 14, 4], dishes: ['classic'], power: true,
      news: [{ at: 30, dish: 'smash', say: 'מנה חדשה: סמאש של מושבניקים' }, { at: 55, dish: 'cheese', say: 'מנה חדשה: סמאש דאבל צ׳יז' }, { at: 75, max: 2, say: 'שני לקוחות ביחד' }, { at: 95, dish: 'classic', meal: .3, say: 'ארוחות: צ׳יפס ושתייה' },
        { at: 115, change: .32, say: 'שינויים במנה: קוראים את האדום' }, { at: 135, dish: 'crazy', who: { grumpy: .16, grandma: .08 }, slots: 3, say: 'מנה חדשה, ועוד מקום על הפלטה' }, { at: 155, who: { group: .08, soldier: .1 }, guest: 'group', say: 'קבוצה: אותה מנה לכולם' },
        { at: 180, reg: 'yossi', say: 'לקוח קבוע: זוכרים מה הוא מזמין' }, { at: 205, max: 3, say: 'שלושה לקוחות ביחד' }, { at: 225, dish: 'avishai', say: 'מנה חדשה: אבישי שחוט לי פרה!' }, { at: 245, rush: true, say: 'לחץ של חמישי!' }, { at: 265, dish: 'double', say: 'מנה חדשה: כפולה' },
        { at: 285, reg: 'ruti', say: 'עוד לקוחה קבועה' }, { at: 305, dish: 'special', say: 'מנה חדשה: ספיישל הדגל' }, { at: 330, dish: 'chicken', say: 'מנה חדשה: קריספי צ׳יקן' }, { at: 350, reg: 'dudu', say: 'עוד לקוח קבוע' }, { at: 370, dish: 'haf', say: 'מנה חדשה: חף מפשע' }, { at: 400, reg: 'mika', say: 'עוד לקוחה קבועה' }, { at: 450, reg: 'shimi', say: 'עוד לקוח קבוע' }] },
  ];
  /* the endless shift: seconds for one tap, by the time played */
  const PACE = [[0, 4.6], [60, 3.5], [120, 2.7], [180, 2.2], [250, 1.75], [330, 1.4], [420, 1.12], [540, .85], [700, .55], [900, .4]];
  const pace = t => {
    for (let i = 1; i < PACE.length; i++) { const [b, y] = PACE[i], [a, x] = PACE[i - 1]; if (t < b) return x + (y - x) * (t - a) / (b - a); }
    return PACE[PACE.length - 1][1];
  };
  /* ---- the soldiers' order, once in each of the three hardest shifts (`order` in SHIFTS): one guest with a slip of many dishes, every one
     different. They are taken from real orders, with no name and no other detail. A dish and its changes, + and - ; * is a meal.
     What is added is written in the order it lies on the burger ---- */
  const ORDERS = {
    A: ['smash +onion +tomato *', 'cheese *', 'smash +onion +tomato +ched +strips +egg *', 'avishai +ched *', 'smash -aioli -leaf +jam', 'smash -aioli -leaf +egg *', 'smash +onion +tomato +jam *', 'classic *', 'smash +onion +tomato', 'chicken'],
    B: ['classic -aioli -tomato *', 'classic +ched *', 'classic -leaf -pickle *', 'classic -onion +egg *', 'classic', 'classic -aioli -tomato -pickle *', 'classic -aioli -leaf -tomato -onion -pickle *', 'classic -tomato -pickle *', 'classic +garlic *', 'classic -leaf -tomato -onion *'],
    C: ['double -leaf -onion +ched +ched +jam', 'double -tomato -onion', 'smash +ched', 'cheese +tomato', 'double -leaf -onion +ched +pepper', 'double -aioli -onion *', 'double *'],
    D: ['classic -tomato -pickle', 'classic -aioli -leaf -tomato -pickle', 'classic', 'classic -aioli -leaf -tomato -onion +egg', 'avishai', 'classic -aioli', 'classic +jam'],
    E: ['smash +onion +tomato +garlic *', 'smash -pickle +onion +tomato +garlic', 'cheese +onion +tomato', 'smash -leaf +onion *', 'classic -onion -pickle *', 'classic +jam *', 'special'],
  };
  ORDERS.B8 = ORDERS.B.filter(q => q !== 'classic' && !q.includes('ched'));       // for the shift that has no cheddar
  function orderDish(text) {
    const [id, ...rest] = text.split(' '), d = DISHES[id], veg = new Set(d.veg), more = [], notes = [];
    for (const q of rest) if (q !== '*') {
      const k = q.slice(1), off = q[0] === '-'; notes.push({ k, text: (off ? 'בלי ' : 'עם ') + ITEMS[k].name, ...(off ? { off } : {}) });
      if (off) veg.delete(k); else if (VEG.includes(k)) veg.add(k); else more.push(k);
    }
    const meal = rest.includes('*');
    return { id, name: (meal ? 'ארוחת ' : '') + d.name, notes, fills: layersOf(id, k => veg.has(k), more), sides: meal ? ['fries', 'drink'] : [] };
  }
  /* what he says: when he comes, and by the number of the dish that is next (`half`, `last`) */
  const ORDER_SAY = { open: 'אחי, הזמנה קטנה. {n} מנות', second: 'כולם אמרו "כמו שלו", ואז שינו הכול', half: 'חצי בפנים. הם כבר מריחים', last: 'אחרונה! זאת שלי', done: 'תודה אחי, הצלת מחלקה', boss: 'חיילים! כולם לפלטה!' };
  /* who came while it is made: `ask` seconds to tell him that it takes time. Told, he waits for the whole order; not told, his time runs `rate` times faster */
  const WAITING = { ask: 7, rate: 1.8, most: 3, button: 'ייקח כמה דקות', hint: 'יש הזמנה גדולה. תגידו למי שמחכה שזה ייקח זמן', told: ['סבבה, תודה שאמרת', 'טוב לדעת. אני פה', ['אז אני יושב בינתיים', 'אז אני יושבת בינתיים']], angry: ['אף אחד לא אמר לי כלום!', ['מה, אני שקוף פה?', 'מה, אני שקופה פה?'], 'אפשר היה להגיד, לא?'] };
  /* quiet help for who is stuck: how much longer the guests of a week's shift wait, by how many times in a row it was lost. Never in the endless one */
  const patienceOf = lost => lost >= 5 ? 1.2 : lost >= 3 ? 1.12 : 1;
  /* in the shifts with a soldiers' order no guest gets less time than a quick, clean cook needs for him and for all who came before him:
     seconds for a tap and to read a slip. So a heart is lost only by what was done, never by who came together */
  const FAIR = { read: .6, more: .4 }, BREATH = 4.3;
  /* the last chance, once in a week's shift: the last heart is gone and at most `most` dishes are missing. `read` seconds to understand, then the
     clock: by the work that the slips in front still ask for (`tap` seconds for a tap, over the time on the grill), so that it is never impossible.
     About 13 seconds for one dish and 21 for two */
  const LAST = { most: 2, read: 1.5, least: 6, tap: .52, title: 'הזדמנות אחרונה!', one: 'עוד מנה אחת והמשמרת שלך', many: 'עוד {n} מנות והמשמרת שלך', boss: 'אני סופר. לא מפטר. בינתיים' };
  const RUSH_EVERY = 60, RUSH_FOR = 18, PENALTY = 1.5, FREEZE = 7, HANDS = 6;
  /* the regulars: made up for the game. Each one always orders the same dish, with the same change */
  const REGULARS = {
    yossi: { name: 'יוסי', dish: 'cheese', off: 'pickle' },
    ruti: { name: 'רותי', f: 1, dish: 'classic', off: 'tomato' },
    dudu: { name: 'דודו', dish: 'avishai', off: 'onion' },
    mika: { name: 'מיקה', f: 1, dish: 'crazy', on: 'onion' },
    shimi: { name: 'שימי', dish: 'special', off: 'leaf' },
  };
  /* the names on the bons: a fixed list of common Israeli first names, made up for the game (no family names) */
  const MEN = ['נועם', 'איתי', 'מאור', 'עומרי', 'דני', 'רועי', 'תומר', 'אלון', 'גיא', 'ניר', 'יונתן', 'אורי', 'שי', 'עידו', 'ערן', 'ליאור', 'אריאל', 'שחר', 'רון', 'יואב', 'דוד', 'משה', 'אסף', 'מתן', 'חגי', 'ירון', 'שלומי', 'יובל', 'אופיר', 'רז', 'אורן', 'צחי', 'זיו', 'עמית'];
  const WOMEN = ['שירה', 'מיכל', 'רחל', 'אביגיל', 'סיוון', 'נועה', 'יעל', 'מור', 'הילה', 'דנה', 'ליהי', 'שרון', 'בר', 'נטע', 'תמר', 'מירב', 'קרן', 'לילך', 'ענבל', 'גלית', 'הדס', 'עדי', 'ורד', 'נגה', 'אסתר'];
  const NAMES = [...MEN, ...WOMEN];
  /* what the guests say. {d} is the dish; [for a man, for a woman] where the words differ */
  const SAY = {
    order: ['{d}, תודה', 'אפשר {d}?', ['{d}, אחי', '{d}, בבקשה'], 'בא לי {d}', 'היי! {d}, בבקשה', 'תעשו לי {d}'],
    grumpy: [['אני רעב ועצבני. {d}', 'אני רעבה ועצבנית. {d}'], 'יום ארוך. {d}, ומהר', '{d}. ובלי לשאול שאלות'],
    soldier: ['האוטובוס עוד רגע! {d}', '{d}, ואני רץ לרכבת'],
    grandma: ['נשמה, {d}. לאט לאט', '{d}, ושיהיה טעים'],
    group: ['כולנו אותו דבר: {d}'],
    learn: ['{d}. תזכור, זה הקבוע שלי'], usual: ['הקבוע!', 'הקבוע שלי, תודה', 'אתה כבר יודע. הקבוע'],
    wait: ['נו, מה קורה עם זה?', 'זה בדרך, נכון?', 'הריח כבר הגיע. והמנה?', ['אני עוד פה, כן?', 'אני עוד פה, כן?']],
    mad: [['אני מזדקן פה', 'אני מזדקנת פה'], 'הבטן שלי כבר צועקת', ['עוד רגע אני אוכל את המפית', 'עוד רגע אני אוכלת את המפית']],
    thanks: ['וואו, תודה!', 'בדיוק כמו שרציתי', 'איזה ריח!', 'אלוף המטבח'], calmed: ['טוב, סלחתי', 'שווה כל שנייה', 'ככה כן אפשר לחיות'],
    remembered: ['זכרת! איזה מלך', 'יודע מה אני אוהב', 'בגלל זה אני חוזר'], rememberedF: ['זכרת! איזה מלך', 'בדיוק הקבוע שלי', 'בגלל זה אני חוזרת'],
    bye: [['טוב, הלכתי', 'טוב, הלכתי'], ['אני הולך לאכול אצל אמא', 'אני הולכת לאכול אצל אמא']],
  };
  /* what a guest who gave up writes about the wait: [one guest (or [man, woman]), a group]. All of it is a joke about waiting */
  const REVIEWS = [
    [['חיכיתי כל כך הרבה שגידלתי זקן', 'חיכיתי כל כך הרבה שגם אני גידלתי זקן'], 'חיכינו כל כך הרבה שגידלנו זקן'],
    [['הזמנתי בגיל 20, אני בן 50', 'הזמנתי בגיל 20, אני בת 50'], 'הזמנו בגיל 20, היום אנחנו בני 50'],
    ['הבון שלי עבר בר מצווה', 'הבון שלנו עבר בר מצווה'],
    ['כוכב אחד, וגם אותו ביקשתי בחזרה', 'כוכב אחד, וגם אותו ביקשנו בחזרה'],
    [['בזמן הזה כבר הייתי מגדל פרה לבד', 'בזמן הזה כבר הייתי מגדלת פרה לבד'], 'בזמן הזה כבר היינו מגדלים פרה לבד'],
    ['באתי לצהריים, יצאתי לפנסיה', 'באנו לצהריים, יצאנו לפנסיה'],
    [['נכנסתי רווק, יוצא סבא', 'נכנסתי רווקה, יוצאת סבתא'], 'נכנסנו רווקים, יוצאים עם נכדים'],
    ['הסוללה נגמרה, וגם הסבלנות', 'לכולנו נגמרה הסוללה, וגם הסבלנות'],
    ['ספרתי את כל האריחים. פעמיים', 'ספרנו את כל האריחים. פעמיים'],
    ['בינתיים למדתי לנגן בוזוקי', 'בינתיים הקמנו להקת בוזוקי'],
    ['צב שעמד אחריי כבר אכל והלך', 'צב שעמד אחרינו כבר אכל והלך'],
    ['ראיתי שתי שקיעות ואף המבורגר', 'ראינו שתי שקיעות ואף המבורגר'],
    ['כתבתי לאמא שלא תחכה לי השנה', 'כתבנו בבית שלא יחכו לנו השנה'],
    ['הצמחתי שורשים ליד הדלפק', 'הצמחנו שורשים ליד הדלפק'],
    [['הכרתי בתור את אשתי. עוד מחכים', 'הכרתי בתור את בעלי. עוד מחכים'], 'שניים מאיתנו התחתנו בתור. עוד מחכים'],
    ['אתם רוצים שאני אשתתף גם בארנונה?', 'אתם רוצים שנשתתף גם בארנונה?'],
    ['אפילו הפקק באיילון זז יותר מהר', 'אפילו הפקק באיילון זז יותר מהר'],
  ];
  /* Avishai, the boss, when meat goes to the bin; the second list is from the third time in one game */
  const BOSS = ['זה הלך לפח?!', 'מי שרף את זה?', 'אני אוריד לך מהמשכורת', 'עוד אחת כזאת ואתה רק על הצ׳יפסר', 'פרה שלמה התאמצה בשביל זה', 'אתה מאכיל את הפח?', 'הפח כבר שבע, תודה', 'ככה לימדתי אותך?', 'אני רואה הכול. גם את זה', 'תגיד, הטיימר לקישוט?'];
  const BOSS_HOT = ['שוב?! אני בא לשם!', 'זהו, תביא לי את המרית!', 'תגיד, אתה עובד אצל הפח?', 'עוד אחת ואתה שוטף כלים עד פסח', 'הפח מרוויח יותר ממני!', 'תוריד את הסינר. לאט.', 'אני מתקשר לאמא שלך'];
  /* his kind words, and the shouts at the guests for the player's sake (`guard`). He loves you and will not admit it */
  const BOSS_KIND = {
    owed: ['נו, רואה? כשאתה רוצה אתה יודע', 'הנה. ככה. לא כואב, נכון?', 'צעקתי כי אכפת לי. קצת', 'יפה. כבר שכחתי על מה צעקתי', 'זאת מנה! על זה אני משלם לך'],
    shock: ['מי אתה ומה עשית לעובד שלי?', 'שלוש נקיות ברצף? תצבטו אותי', 'רגע, אתה באמת קורא את הבונים?', 'עוד קצת ואני יוצא לחופש'],
    relief: ['הלב שלי! אבל יפה', 'ברגע האחרון. כמו בסרטים', 'כבר התחלתי להתפלל. יפה', 'עוד שנייה והוא היה אצל אמא'],
    kiss: ['זה? זה כמעט כמו שלי', 'מי לימד אותך? אה, נכון. אני', 'בול. את זה הייתי אוכל בעצמי', 'הפרה לא נשחטה לחינם'],
    order: ['טוב, אתה לא מפוטר. היום', 'מחלקה שלמה שבעה. בזכותי, כמובן', 'כולם אכלו ואתה עוד עומד? יפה'],
    guard: ['תעזבו אותו, הוא עובד!', 'סבלנות! יש לו רק שתי ידיים', 'מי שלוחץ עליו, לוחץ עליי!', 'מי הזמין את כולם עכשיו?!'],
  };
  /* his picture for each of them. A new picture: put the file in games-app/bon/ and change the name here, nothing else.
     A `boss-` picture is a cut-out 420 high, all with his head in one size, each as wide as it needs (`.bn-boss.cut`) */
  const BOSS_PICS = { shout: 'char-boss-angry', hot: 'char-boss-angry', guard: 'boss-guard', praise: 'boss-half', owed: 'boss-proud', shock: 'boss-shock', relief: 'boss-relief', kiss: 'boss-kiss', order: 'boss-proud', count: 'boss-count' };
  /* when he speaks, and in what mood: shouts and kind words in balance. Only words: the game itself never hears of it. Seconds of the shift */
  const BOSS_GAP = 8, SHOUT_GAP = 20, GUARD_GAP = 60, GIFT_GAP = 240, KISS_EVERY = 20;
  function bossMood() {
    let last, shout, guard, gift, owed, bins, perfect, shouted;
    const reset = () => { last = shout = guard = -99; gift = -90; owed = bins = perfect = 0; shouted = false; };
    const free = t => t - last >= BOSS_GAP, speak = (t, kind) => { last = t; return kind; };
    const protect = t => { guard = shout = t; return speak(t, 'guard'); };
    /* a kind word that nobody owed: rare, so that it is worth something. In a shift with shouts the owed ones are enough */
    const extra = (t, kind) => { if (t - gift < GIFT_GAP || shouted) return ''; gift = t; return speak(t, kind); };
    reset();
    return {
      shift: reset,
      free,
      said(t) { last = t; },                          // he said something that is a part of the shift
      /* meat went to the bin: 'shout', 'hot', 'guard' (for the player, when he is under pressure), or '' - only his face */
      bin({ t, hearts, near }) {
        bins++; if (!free(t) || t - shout < SHOUT_GAP) return '';
        if (hearts < 2 || near > 1) return protect(t);
        shout = t; owed++; shouted = true; return speak(t, bins > 2 ? 'hot' : 'shout');
      },
      /* two guests are about to give up */
      press({ t, near }) { return near > 1 && free(t) && t - guard >= GUARD_GAP && t - shout >= SHOUT_GAP ? protect(t) : ''; },
      /* a dish went out. clean: with no mistake; left: the seconds he still had; ten: ten in a row (praiseRun) */
      served({ t, clean, left, combo, order, ten }) {
        if (!free(t) || !clean && !order) return '';
        const kind = order ? 'order' : ten ? 'praise' : left < 4 ? 'relief' : combo === 3 ? 'shock' : '';
        if (owed) { owed--; return speak(t, order || ten || left < 4 ? kind : 'owed'); }
        return order || ten ? speak(t, kind) : kind && extra(t, kind);
      },
      /* a patty was taken off in the green: rarely */
      perfect(t) { return ++perfect % KISS_EVERY === 0 && free(t) ? extra(t, 'kiss') : ''; },
    };
  }
  const isMeat = k => k in GRILLED;

  /* ---- reasons for one more shift, all of it kept on the phone ---- */
  /* the ranks, by the stars of the week's shifts together: [from how many, the name] */
  const RANKS = [[0, 'על הכלים'], [3, 'על הצ׳יפסר'], [7, 'על הסמאש'], [12, 'על הפלנצ׳ה'], [18, 'אחמ״ש'], [24, 'אבישי מפחד ממך']];
  /* `left`: stars to the next rank; `part`: how much of the way there is done. The top rank has no next */
  function rankOf(total) {
    let at = 0; while (RANKS[at + 1] && total >= RANKS[at + 1][0]) at++;
    const [from, name] = RANKS[at], next = RANKS[at + 1];
    return next ? { at, name, next: next[1], left: next[0] - total, part: (total - from) / (next[0] - from) } : { at, name, next: '', left: 0, part: 1 };
  }
  /* "almost!" for a shift that just ended, or null. `again`: playing this shift once more becomes the main thing to do.
     Near means: points at most 15% of the next star's threshold, one or two dishes, or at most 15% under the endless record (`old`) */
  const NEAR = .15;
  function almostOf({ shift, won, stars, hearts, served, points, old }) {
    if (!shift.goal) { const n = old - points + 1; return old > 0 && points <= old && old - points <= old * NEAR ? { text: n === 1 ? 'כמעט! עוד נקודה אחת והיה לך שיא' : `כמעט! עוד ${n.toLocaleString('he-IL')} נקודות והיה לך שיא`, again: false } : null; }
    if (!won) { const miss = shift.goal - served; return miss === 1 || miss === 2 ? { text: miss === 1 ? 'כמעט! עוד מנה אחת והמשמרת שלך' : `כמעט! עוד ${miss} מנות והמשמרת שלך`, again: false } : null; }
    // the third star also asks for all three hearts: without them no number of points would have brought it
    if (stars !== 1 && !(stars === 2 && hearts === 3)) return null;
    const need = shift.stars[stars - 1], miss = need - points;
    return miss > 0 && miss <= need * NEAR ? { text: miss === 1 ? 'כמעט! עוד נקודה אחת והיה לך עוד כוכב' : `כמעט! עוד ${miss.toLocaleString('he-IL')} נקודות והיה לך עוד כוכב`, again: true } : null;
  }
  /* Avishai praises, rarely: after ten dishes out in a row with nothing binned and no guest lost. The row goes on from shift to shift */
  const PRAISE = ['טוב, לא רע. לא להתרגל.', 'מי זה פה? מגיעה לך העלאה. בצחוק.', 'ככה! לא לספר שאמרתי.'], PRAISE_AFTER = 10;
  function praiseRun() {
    let run = 0, said = false;
    return {
      shift() { said = false; },                       // at most once in a shift
      spoil() { run = 0; },
      /* a dish went out; true when this is the moment. Never on the last dish (the screen is leaving), nor before the first shift's joke is over */
      served(s) {
        run++; const joke = s.shift.surprise;
        if (said || run < PRAISE_AFTER || s.won || (joke && s.served <= joke.after)) return false;
        said = true; run = 0; return true;
      },
    };
  }

  function BonRules(rnd = Math.random) {
    let s;
    const any = l => l[rnd() * l.length | 0];
    const emit = (type, more) => s.events.push({ type, ...more });
    const said = (list, f) => { const q = any(list); return Array.isArray(q) ? q[f ? 1 : 0] : q; };
    const line = (key, f, d = '') => { const q = any(SAY[key]); return (Array.isArray(q) ? q[f ? 1 : 0] : q).replace('{d}', d); };
    /* opts.shift: one of SHIFTS (the endless one without it); opts.known: the regulars this phone has already met; opts.lastOrder: the soldiers' order of the last time; opts.lost: how many times in a row this shift was lost */
    function start(opts = {}) {
      const c = SHIFTS.find(q => q.id === opts.shift) || SHIFTS[SHIFTS.length - 1];
      s = { t: 0, shift: c, goal: c.goal || 0, hearts: 3, served: 0, points: 0, combo: 0, best: 0, perfect: 0, bons: [], active: null, events: [], since: 0, lastTaps: 0, max: c.max || 1, meal: c.meal || 0, change: c.change || 0, who: { ...c.who },
        dishes: [...c.dishes], made: {}, names: [], next: 0, queue: [], rushTo: 0, rushAt: 1e9, over: false, won: false, ending: 0, no: 12 + (rnd() * 60 | 0), hold: .5, bad: { k: '', t: -9 }, put: { k: '', t: -9 },
        grill: Array(c.slots || 2).fill(null), last: null, waves: 0, big: null, bigs: c.order ? 1 : 0, came: 0, lastOrder: opts.lastOrder || '', patience: c.goal ? patienceOf(opts.lost | 0) : 1, known: new Set(opts.known || []), regs: {}, met: [], power: null, freeze: 0, hands: 0, handAt: 0 };
      return s;
    }
    /* the shift gets harder from the soldiers' order on */
    const then = () => s.shift.order && !s.bigs ? s.shift.order.then : 1;
    const speed = () => (s.shift.pace || pace(s.t)) * then();
    /* how soon the next guest comes, against the time the last one needs */
    const flow = () => s.shift.flow || Math.max(.45, .85 - s.t / 700);
    /* taps left to finish a bon; a patty is three (on the grill, over, and to the burger), a pair of smash is five (two balls, a press on each, over, and off) */
    const left = b => (b.bun ? 0 : 1) + (b.top ? 0 : 1) + b.placed.reduce((n, p, i) => n + (p ? 0 : b.fills[i] === 'smash' ? 2.5 : isMeat(b.fills[i]) ? 3 : 1), 0) + Object.values(b.sides).filter(p => !p).length;
    const cooking = b => Math.max(0, ...b.fills.map((f, i) => b.placed[i] || !isMeat(f) ? 0 : GRILLED[f] * 2));
    function makeBon(plain) {
      const want = plain ? { dish: s.dishes.reduce((a, k) => DISHES[k].rest.length < DISHES[a].rest.length ? k : a) } : s.queue.shift() || {}, reg = want.reg && REGULARS[want.reg], prev = s.bons.map(b => b.id);
      let id = reg ? reg.dish : want.dish || any(s.dishes);
      if (!reg && !want.dish && prev.includes(id)) id = any(s.dishes);
      // who comes: a regular, a guest with a character, or anyone
      let kind = reg ? 'reg' : want.guest || '';
      if (!plain && !kind && s.served) { let q = rnd(); for (const [k, p] of Object.entries(s.who)) if ((q -= p) < 0) { kind = k; break; } }
      if (kind === 'group' && (want.meal || want.change || s.big || s.bigs || s.bons.some(b => b.kind === 'group'))) kind = '';
      const d = DISHES[id], notes = [], veg = new Set(d.veg);
      const off = k => { veg.delete(k); notes.push({ k, text: 'בלי ' + ITEMS[k].name, off: true }); }, add = k => { veg.add(k); notes.push({ k, text: 'עם ' + ITEMS[k].name }); };
      if (reg) reg.off ? off(reg.off) : add(reg.on);
      else if (want.change) off(d.veg.includes('onion') ? 'onion' : 'pickle');
      else if (!plain && kind !== 'group' && s.served && rnd() < (kind === 'grandma' ? 1 : s.change)) { if (d.extra && rnd() < .35) add(any(d.extra)); else off(any(d.veg));
        if (s.shift.two && s.change && rnd() < s.shift.two) off(any(d.veg.filter(k => veg.has(k)))); }
      const fills = layersOf(id, k => veg.has(k)), meal = !plain && !reg && kind !== 'group' && (!!want.meal || rnd() < s.meal);
      // a name that is not on the rail now nor on the last ten bons
      const taken = new Set([...s.bons.map(o => o.who), ...s.names.slice(-10)]), list = kind === 'grandma' ? WOMEN : kind === 'soldier' ? MEN : NAMES, pool = list.filter(n => !taken.has(n));
      const who = reg ? reg.name : any(pool.length ? pool : list), f = reg ? !!reg.f : WOMEN.includes(who); s.names.push(who);
      const first = !!reg && !s.known.has(want.reg), secret = !!reg && !first, name = (meal ? 'ארוחת ' : '') + d.name;
      const b = { no: ++s.no, who, f, look: rnd() * 1e6 | 0, kind, reg: want.reg || '', first, secret, peeked: false, peek: 0, slips: 0, copies: kind === 'group' ? 3 : 1, copy: 1, id, name, fills, placed: fills.map(() => false), bun: false, top: false,
        sides: meal ? { fries: false, drink: false } : {}, notes, clean: true, perfect: 0, mood: kind === 'grumpy' ? 'mad' : 'calm', face: kind === 'grumpy' ? 'mad' : 'calm' };
      for (let i = 0; i < 3 && s.bons.some(o => o.f === f && o.look % 4 === b.look % 4); i++) b.look++;       // two guests with one face never stand together
      const said = name.replace(/!$/, '') + (notes.length ? ' ' + notes.map(q => q.text).join(' ו') : '');
      b.say = line(secret ? 'usual' : first ? 'learn' : SAY[kind] ? kind : 'order', f, said);
      // on a special day most plain guests talk about it
      if (!reg && !kind && s.shift.lines && rnd() < .6) { const q = any(s.shift.lines); b.say = (Array.isArray(q) ? q[f ? 1 : 0] : q).replace('{d}', said); }
      b.talk = first ? 4 : secret ? 1.6 : s.served < 2 && !(s.served >= s.shift.quick) ? 2 : 1.4;       // while he talks his time does not run
      const joke = s.shift.surprise; if (joke && s.served === joke.after) { b.say = joke.line.replace('{d}', said); b.talk = joke.talk; }
      const taps = left(b), queued = s.bons.reduce((n, o) => n + (o === s.big ? 0 : left(o)) * (1 + (o.copies - o.copy) * .8), 0);
      const slack = s.goal ? s.shift.slack * then() : Math.max(6, s.shift.slack - s.t / 40), easy = { grumpy: .75, soldier: .72, grandma: 1.35 }[kind] || 1;
      b.total = b.left = (slack + cooking(b) + speed() * (taps * (b.copies > 1 ? 2.5 : 1) + queued * .85)) * easy;
      if (tight()) b.total = b.left = Math.max(b.left, fair([...s.bons.filter(o => o !== s.big), b]));
      if (s.patience > 1) b.total = b.left = b.left * s.patience;
      if (s.big) { b.ask = WAITING.ask; s.came++; }
      s.lastTaps = taps; s.since = 0; s.bons.push(b);
      if (!s.active) s.active = b;
      if (reg) { s.known.add(want.reg); if (first) emit('met', { reg: want.reg }); }
      emit('bon', { bon: b });
    }
    /* ---- the soldiers' order ---- */
    const work = d => speed() * taps(d) + grilling(d) * .6;
    const taps = d => 2 + d.fills.reduce((n, f) => n + (f === 'smash' ? 2.5 : isMeat(f) ? 3 : 1), 0) + (Array.isArray(d.sides) ? d.sides : Object.keys(d.sides)).length, grilling = d => Math.max(0, ...d.fills.map(f => (GRILLED[f] || 0) * 2));
    const tight = () => s.shift.tap || s.shift.order?.tap || 0;
    /* what is left to do for these guests, one after the other, at the hands of a quick, clean cook. The meat of several is on the grill together (`more`: what each one after the first still adds);
       of the soldiers' order only the dish that is made now is known, so there every dish waits for its own */
    const hands = n => FAIR.read + tight() * n, dishFair = d => hands(taps(d)) + grilling(d);
    const fair = l => l.reduce((n, b) => n + hands(left(b)) + (b.list ? b.list.slice(b.copy).reduce((m, d) => m + dishFair(d), 0) : (b.copies - b.copy) * hands(taps(b))), 0) + l.reduce((n, b) => n + cooking(b) * FAIR.more, 0) + Math.max(0, ...l.map(cooking)) * (1 - FAIR.more);
    /* after a lost heart, and when the order is out: whoever is at the window can still be served, one after the other */
    function space() {
      const l = [...s.bons].sort((x, y) => (x === s.big) - (y === s.big) || x.left - y.left);
      l.forEach((o, i) => { o.left = Math.max(o.left, (fair(l.slice(0, i + 1)) + 1) * (o.rate || 1)); o.total = Math.max(o.total, o.left); });
    }
    /* the time that what is left of it still takes, for a cook at the pace of the shift */
    const bigLeft = () => s.big ? s.big.list.slice(s.big.copy - 1).reduce((n, d) => n + work(d), 0) : 0;
    function deal(b) { const d = b.list[b.copy - 1]; Object.assign(b, { id: d.id, name: d.name, notes: d.notes, fills: d.fills, placed: d.fills.map(() => false), sides: Object.fromEntries(d.sides.map(k => [k, false])), bun: false, top: false, clean: true, perfect: 0 }); }
    function makeBig() {
      const o = s.shift.order, from = o.from.filter(k => k !== s.lastOrder), key = any(from.length ? from : o.from), list = ORDERS[key].map(orderDish), pool = MEN.filter(n => !s.names.slice(-10).includes(n)), who = any(pool); s.names.push(who);
      const b = { no: ++s.no, who, f: false, look: rnd() * 1e6 | 0, kind: 'soldier', reg: '', first: false, secret: false, peeked: false, peek: 0, slips: 0, order: key, list, copies: list.length, copy: 1, mood: 'calm', face: 'calm' };
      s.bigs = 0; deal(b); b.say = ORDER_SAY.open.replace('{n}', list.length); b.talk = 2.4;
      // his time is of the whole order: a part of it at once, and the rest comes back with every dish
      const all = Math.max(list.reduce((n, d) => n + work(d), 0) * o.ease, list.reduce((n, d) => n + dishFair(d), 0) * 1.25) * s.patience; b.total = b.left = 10 + all * .6; b.relief = all * .4 / (list.length - 1);
      s.big = b; s.lastOrder = key; s.lastTaps = left(b); s.since = 0; s.hold = b.talk + 1.6; s.bons.push(b); s.active = b; emit('bon', { bon: b }); emit('boss', { say: ORDER_SAY.boss });
    }
    /* "it will take a few minutes": once for a guest, and only while he waits for an answer */
    function tell(no) {
      const b = s.bons.find(o => o.no === no); if (!b || !(b.ask > 0) || !s.big || s.over || s.ending) return false;
      b.ask = 0; b.told = true; b.left = b.total = Math.max(b.total + (bigLeft() * s.shift.order.calm + 6) * s.patience, fair(s.bons.filter(o => o === s.big || o.no <= b.no)) + 3); b.mood = b.face = 'calm'; emit('calm', { bon: b, say: said(WAITING.told, b.f) }); return true;
    }
    /* true while he looks for an answer: his own time does not run yet */
    function asks(b, dt) {
      if (!(b.ask > 0) || b === s.active) return false;       // the one whose burger is being made needs no word
      if ((b.ask -= dt) > 0) return true;
      b.ask = 0; b.rate = WAITING.rate; b.left = Math.max(b.left, fair([b]) * b.rate); b.total = Math.max(b.total, b.left); b.mood = b.face = 'mad'; emit('angry', { bon: b, say: said(WAITING.angry, b.f) }); return true;
    }
    /* ---- the last chance: the guests stay, nobody new comes, and only the clock counts ---- */
    const easiest = () => s.bons.reduce((m, b) => !m || left(b) + cooking(b) < left(m) + cooking(m) ? b : m, null);
    function lastChance() {
      const need = s.goal - s.served; if (!s.goal || s.last || need < 1 || need > LAST.most) return false;
      s.last = { need, wait: LAST.read, left: 0 }; s.queue = [];
      // enough slips for it: what is missing is the simplest dish of the shift
      while (s.bons.reduce((n, b) => n + b.copies - b.copy + 1, 0) < need) { makeBon(true); s.queue = []; }
      for (const b of s.bons) { b.ask = b.talk = 0; b.mood = b.face = 'calm'; }
      s.active = easiest();
      // [taps, time on the grill] of every dish that is needed; the next one of a group is a whole new dish
      const l = [...s.bons].sort((a, b) => left(a) + cooking(a) - left(b) - cooking(b)).flatMap(b => [[left(b), cooking(b)], ...Array.from({ length: b.copies - b.copy }, () => [taps(b), grilling(b)])]).slice(0, need);
      const most = Math.max(...l.map(q => q[1])); s.last.left = Math.max(LAST.least, Math.ceil(l.reduce((n, q) => n + FAIR.read + LAST.tap * q[0] + FAIR.more * q[1], 0) + most * (1 - FAIR.more)));
      emit('last', { need, secs: s.last.left }); return true;
    }
    const urgent = () => s.last ? easiest() : s.bons.reduce((m, b) => !m || b.left < m.left ? b : m, null);
    function drop(b) {
      s.bons = s.bons.filter(o => o !== b);
      if (b === s.big) { s.big = null; s.quiet = s.t + 4; s.hold = BREATH; for (const o of s.bons) o.ask = 0; space(); }       // the way is clear, nothing to tell any more
      if (s.active === b) s.active = s.big || urgent();
      // a regular is back: soon after his first order, later on not so often
      if (b.reg) s.regs[b.reg] = { at: s.t + (b.first ? 7 : 26 + rnd() * 16 + 10 * s.met.length), was: b.first ? 1 : 2 };
    }
    function rush(say) { s.rushTo = s.t + RUSH_FOR; s.rushAt = s.goal ? 1e9 : s.t + RUSH_EVERY; emit('news', { say, rush: true }); }
    function news() {
      if (s.big || s.t < s.quiet) return;       // nothing new during the soldiers' order
      const n = s.shift.news[s.next];
      if (n && (n.n != null ? s.served >= n.n : s.t >= n.at)) {
        s.next++; if (s.shift.order) s.quiet = s.t + 2.7;       // after it some may wait together: one by one
        if (n.dish && !s.dishes.includes(n.dish)) s.dishes.push(n.dish);
        if (n.change) s.change = n.change; if (n.meal) s.meal = n.meal; if (n.max) s.max = n.max; if (n.who) Object.assign(s.who, n.who);
        while (n.slots > s.grill.length) s.grill.push(null);
        if (n.reg) { s.regs[n.reg] = { at: 0 }; s.met.push(n.reg); }
        if (n.dish || n.change || n.meal || n.guest) s.queue.push({ dish: n.dish, change: !!n.change, meal: !!n.meal, guest: n.guest });
        if (n.rush) rush(n.say); else if (n.say) emit('news', { say: n.say, rush: false });
      } else if (s.t >= s.rushAt) rush('לחץ של חמישי!');
    }
    /* ---- the grill ---- */
    const zones = k => { const c = s.shift, q = c.grillTo ? Math.min(1, s.t / 300) : 0, [green, warm, late] = c.grill.map((v, i) => c.grillTo ? v + (c.grillTo[i] - v) * q : v); return { ready: GRILLED[k], green: green * (k === 'smash' ? .8 : 1), warm: warm * (k === 'smash' ? .8 : 1), late, crisp: Math.max(3, green * .6) }; };
    /* 'cook' (not yet), 'ready' (green), 'late' (still good), 'burnt'. Side 0 is a pair of meat balls that waits for the press: soon is crispy, later is thick */
    const stateOf = p => { if (!p.side) return p.t < p.z.crisp ? 'ready' : 'late'; const z = p.z, end = z.ready + (p.side === 2 ? z.warm : z.green); return p.t < z.ready ? 'cook' : p.t < end ? 'ready' : p.t < end + z.late ? 'late' : 'burnt'; };
    /* how far round the ring: ready is always at 40%, the end of the green at 80% */
    const ring = p => { if (!p.side) return Math.min(1, p.t / p.z.crisp); const z = p.z, end = z.ready + (p.side === 2 ? z.warm : z.green); return p.t < z.ready ? .4 * p.t / z.ready : p.t < end ? .4 + .4 * (p.t - z.ready) / (end - z.ready) : Math.min(1, .8 + .2 * (p.t - end) / z.late); };
    function heat(dt) {
      s.grill.forEach((p, i) => {
        if (!p || p.state === 'burnt') return;
        if (s.freeze > 0 && p.t >= p.z.ready) return;
        p.t += dt; const now = stateOf(p);
        if (now !== p.state) { p.state = now; emit('heat', { i, state: now, side: p.side, k: p.k }); }
      });
    }
    function raw(k) {
      const i = s.grill.indexOf(null);
      if (i < 0) return soft(s.active, k, 'אין מקום על הפלטה');
      s.grill[i] = k === 'smash' ? { k, side: 0, t: 0, state: 'ready', z: zones(k), exact: false, flat: [false, false], crisp: true } : { k, side: 1, t: 0, state: 'cook', z: zones(k), exact: false }; emit('raw', { i, k }); return true;
    }
    /* `ball`: which of the two the finger is on; without it, the next one */
    function tap(i, ball) {
      const p = s.grill[i], b = s.active; if (!p || s.over || s.ending || s.last?.wait > 0) return false;
      if (!p.side) {
        const n = ball != null && !p.flat[ball] ? ball : p.flat.indexOf(false), crisp = p.state === 'ready', both = p.flat[1 - n]; p.flat[n] = true; if (!crisp) p.crisp = false;
        if (both) { p.side = 1; p.t = 0; p.state = 'cook'; p.z = zones(p.k); if (p.crisp) s.points += 20; }
        emit('press', { i, n, both, crisp, bonus: both && p.crisp }); return true;
      }
      if (p.state === 'burnt') { s.grill[i] = null; emit('trash', { i, k: p.k }); return true; }
      if (p.state === 'cook') { emit('wait', { i, msg: p.side === 1 ? 'עוד רגע להפוך' : 'עוד רגע מוכן' }); return false; }
      if (p.side === 1) { p.exact = p.state === 'ready'; p.side = 2; p.t = 0; p.state = 'cook'; p.z = zones(p.k); emit('flip', { i, exact: p.exact }); return true; }
      const n = b ? b.fills.findIndex((f, q) => f === p.k && !b.placed[q]) : -1;
      if (n < 0) {
        // someone else on the rail may want it; if nobody does, a second tap throws it away
        const wanted = s.bons.some(o => o !== b && o.fills.some((f, q) => f === p.k && !o.placed[q]));
        if (!wanted && p.asked && s.t - p.asked < 2.5) { s.grill[i] = null; emit('trash', { i, k: p.k }); return true; }
        p.asked = s.t; emit('wait', { i, msg: wanted ? 'מחכה לבון אחר' : b ? 'לא לבון הזה. שוב - לפח' : 'נשארת חמה לבון הבא' }); return false;
      }
      if (!b.bun) { emit('wait', { i, msg: 'קודם לחמנייה', k: 'bun' }); return false; }
      const exact = p.exact && p.t <= p.z.ready + p.z.green; if (exact) { b.perfect++; s.perfect++; }
      s.grill[i] = null; b.placed[n] = true; if (p.k === 'smash') b.fills.forEach((f, q) => { if (f === 'smash') b.placed[q] = true; }); s.put = { k: p.k + b.no, t: s.t }; emit('put', { bon: b, k: p.k, i: n, slot: i, exact }); return true;
    }
    function moods(b) {
      const q = b.left / b.total, now = q < .18 || b.left < 5 ? 'mad' : q < .4 ? 'wait' : 'calm', at = ['calm', 'wait', 'mad'];
      if (at.indexOf(now) > at.indexOf(b.mood)) { b.mood = now; b.face = now; emit('mood', { bon: b, mood: now, say: line(now, b.f) }); }
    }
    function tick(dt) {
      if (s.over) return;
      if (s.ending > 0) { if ((s.ending -= dt) <= 0) { s.over = true; emit('over'); } return; }
      if (s.last) {
        if (s.last.wait > 0) { s.last.wait -= dt; return; }       // time to read: nothing moves
        s.t += dt; heat(dt); if (s.freeze > 0) s.freeze = Math.max(0, s.freeze - dt); else s.last.left -= dt;
        if (s.hands > 0) { s.hands = Math.max(0, s.hands - dt); if ((s.handAt -= dt) <= 0) { s.handAt = .38; help(); } }
        for (const b of s.bons) if (b.peek > 0 && (b.peek -= dt) <= 0) emit('look', { bon: b });
        if (s.last.left <= 0 && !s.won) { s.last.left = 0; s.over = true; emit('over'); }
        return;
      }
      const cold = s.freeze > 0; if (cold) s.freeze = Math.max(0, s.freeze - dt);
      s.t += dt; s.since += dt; s.hold -= dt; news(); heat(dt);
      if (s.hands > 0) { s.hands = Math.max(0, s.hands - dt); if ((s.handAt -= dt) <= 0) { s.handAt = .38; help(); } }
      for (const b of [...s.bons]) {
        if (b.peek > 0 && (b.peek -= dt) <= 0) emit('look', { bon: b });
        if (b.talk > 0) { if ((b.talk -= dt) <= 0) emit('told', { bon: b }); continue; }
        if (cold) continue;
        if (asks(b, dt)) continue; b.left -= dt * (b.rate || 1); moods(b); if (b.left > 0) continue;
        b.left = 0; drop(b); s.hearts--; s.combo = 0; emit('late', { bon: b, say: line('bye', b.f) });
        if (s.hearts <= 0) { if (!lastChance()) { s.over = true; emit('over'); } return; }
        // a breath after a lost heart, so one slip does not take all three
        for (const o of s.bons) o.left = Math.max(o.left, 8); s.hold = Math.max(s.hold, 2); if (tight()) space();
      }
      if (cold || s.hold > 0) return;
      const rushing = s.t < s.rushTo, max = s.max + (rushing && s.max > 1 && s.max < 3 ? 1 : 0);
      if (s.goal && s.served + s.bons.reduce((n, b) => n + b.copies - b.copy + 1, 0) >= s.goal) return;       // the last guests are already here
      if (s.big && s.came >= WAITING.most) return;
      // before the soldiers the window empties, so that they find it free
      if (s.bigs && s.served + s.bons.reduce((n, b) => n + b.copies - b.copy + 1, 0) >= s.shift.order.at) { if (!s.bons.length && (s.empty = (s.empty || 0) + dt) > .7) { s.empty = 0; makeBig(); } return; }
      // a wave of guests, and then a small breath
      const [size, rest] = s.shift.wave || []; if (size && s.waves < Math.floor(s.served / size)) { s.waves = Math.floor(s.served / size); s.hold = rest; return; }
      const back = Object.keys(s.regs).find(k => s.t >= s.regs[k].at && !s.bons.some(b => b.reg === k));
      const come = () => { if (back) { delete s.regs[back]; s.queue.unshift({ reg: back }); } makeBon(); };
      if (!s.bons.length) { s.empty = (s.empty || 0) + dt; if (s.empty > (s.served >= s.shift.quick && s.served !== s.shift.surprise?.after ? .3 : .7)) { s.empty = 0; come(); } }
      else if (s.bons.length < max && s.since >= speed() * s.lastTaps * flow() * (rushing ? .7 : 1)) come();
    }
    function wrong(b, k, msg) {
      // the same mistake again within a moment costs nothing more
      const again = s.bad.k === k + b.no && s.t - s.bad.t < 1.5;
      if (!again) { s.bad = { k: k + b.no, t: s.t }; b.left = Math.max(Math.min(b.left, .8), b.left - PENALTY); b.clean = false; s.combo = 0; b.slips++; }
      emit('wrong', { bon: b, k, msg, again });
      if (b.secret && b.slips > 2) { b.secret = false; emit('look', { bon: b }); }       // enough guessing: the list is shown
      return false;
    }
    const soft = (b, k, msg) => { emit('soft', { bon: b, k, msg }); return false; };
    const filled = b => b.placed.every(Boolean);
    function done(b) {
      if (!b.top || Object.values(b.sides).some(p => !p)) return;
      const recall = !!b.reg && !b.first && b.clean && !b.peeked, last = b.copy >= b.copies;
      s.combo = b.clean ? s.combo + 1 : 0; s.best = Math.max(s.best, s.combo);
      // the help gives time and no points: the share is counted as if his time was the usual one
      const share = s.patience > 1 ? Math.max(0, 1 - (b.total - b.left) * s.patience / b.total) : b.left / b.total;
      let gain = (100 + 100 * share) * (1 + Math.min(10, Math.max(0, s.combo - 1)) * .1) * (b.kind === 'grumpy' || b.kind === 'soldier' && !b.list ? 1.5 : 1) + 15 * b.perfect;
      if (recall) gain += 200; if (b.copies > 1 && last) gain += b.list ? 300 : 150;
      gain = Math.round(gain); s.served++; s.points += gain; s.made[b.id] = (s.made[b.id] || 0) + 1;
      if (s.shift.power && !s.power && !s.hands && s.freeze <= 0 && s.combo && s.combo % 3 === 0) { s.power = s.lastPower === 'hands' ? 'freeze' : 'hands'; s.lastPower = s.power; emit('power', { k: s.power }); }
      const sent = { ...b };
      if (last) drop(b); else if (b.list) {
        b.copy++; deal(b); b.left = Math.min(b.total, b.left + b.relief); const q = b.left / b.total; b.mood = b.face = q < .18 ? 'mad' : q < .4 ? 'wait' : 'calm';
      } else { b.copy++; b.placed = b.fills.map(() => false); b.bun = b.top = false; b.clean = true; b.perfect = 0; }
      emit('served', { bon: sent, gain, combo: s.combo, recall, more: !last, say: b.list ? last ? ORDER_SAY.done : b.copy === 2 ? ORDER_SAY.second : b.copy === b.copies ? ORDER_SAY.last : b.copy === Math.ceil(b.copies / 2) + 1 ? ORDER_SAY.half : '' : recall ? line(b.f ? 'rememberedF' : 'remembered') : line(b.mood === 'mad' ? 'calmed' : 'thanks', b.f) });
      if (s.goal && s.served >= s.goal) { s.won = true; s.ending = 1.5; }
      // the next guest waits until the boss has left
      const joke = s.shift.surprise; if (joke && s.served === joke.after) { s.hold = joke.hold; emit('boss', { say: joke.boss }); }
    }
    function press(k) {
      const b = s.active; if (s.over || s.ending || s.last?.wait > 0) return false;
      if (isMeat(k)) return raw(k);
      if (!b) return false;
      if (k in b.sides) {
        if (b.sides[k]) return soft(b, k, 'כבר על המגש');
        b.sides[k] = true; s.put = { k: k + b.no, t: s.t }; emit('put', { bon: b, k }); done(b); return true;
      }
      if (k === 'bun') {
        if (!b.bun) b.bun = true;
        else if (!filled(b)) return s.put.k === k + b.no && s.t - s.put.t < .6 ? false : soft(b, k, b.secret ? 'משהו עוד חסר לי שם' : 'עוד חסר לפני שסוגרים');
        else if (b.top) return soft(b, k, 'ההמבורגר כבר סגור');
        else b.top = true;
        s.put = { k: k + b.no, t: s.t }; emit('put', { bon: b, k: b.top ? 'top' : 'bot' }); done(b); return true;
      }
      const need = b.fills.includes(k), i = b.fills.findIndex((f, n) => f === k && !b.placed[n]);
      if (i < 0) {
        if (s.put.k === k + b.no && s.t - s.put.t < .6) return false;       // a finger that tapped twice
        const not = b.notes.some(q => q.k === k && q.off);
        return wrong(b, k, need ? 'כבר יש מספיק ' + ITEMS[k].name : b.reg && !b.first ? (not ? 'בלי ' + ITEMS[k].name + '! שכחת?' : ITEMS[k].name + '? זה לא הקבוע שלי') : 'בלי ' + ITEMS[k].name + ' במנה הזאת');
      }
      if (!b.bun) return soft(b, k, 'קודם לחמנייה');
      b.placed[i] = true; s.put = { k: k + b.no, t: s.t }; emit('put', { bon: b, k, i }); return true;
    }
    const select = no => { const b = s.bons.find(o => o.no === no); if (!b || b === s.active || s.ending) return false; s.active = b; emit('select', { bon: b }); return true; };
    /* one look in the notebook for every "the usual"; it costs the bonus */
    function peek() { const b = s.active; if (!b || !b.secret || b.peeked) return false; b.peeked = true; b.peek = 3.5; emit('look', { bon: b, open: true }); return true; }
    /* a bonus waits until it is tapped */
    function use() {
      if (!s.power || s.over || s.ending || s.last?.wait > 0) return false; const k = s.power; s.power = null;
      if (k === 'freeze') s.freeze = FREEZE; else { s.hands = HANDS; s.handAt = .1; } emit('use', { k }); return true;
    }
    /* the next thing to do for a bon, as a cook would: {press: tray} or {tap: place on the grill}, null = wait for the grill */
    function step(b) {
      if (!b) return null;
      const need = {}; b.fills.forEach((f, i) => { if (isMeat(f) && !b.placed[i]) need[f] = (need[f] || 0) + 1; });
      const balls = s.grill.findIndex(p => p && !p.side); if (balls >= 0) return { tap: balls };
      const good = k => s.grill.filter(p => p && p.k === k && p.state !== 'burnt').length * (k === 'smash' ? 2 : 1);
      const burnt = s.grill.findIndex(p => p && p.state === 'burnt'), free = s.grill.includes(null);
      const flip = s.grill.findIndex(p => p && p.side === 1 && (p.state === 'ready' || p.state === 'late')); if (flip >= 0) return { tap: flip };
      const take = b.bun ? s.grill.findIndex(p => p && p.side === 2 && p.state !== 'cook' && p.state !== 'burnt' && need[p.k]) : -1; if (take >= 0) return { tap: take };
      const k = Object.keys(need).find(q => good(q) < need[q]);
      if (k) { if (free) return { press: k }; if (burnt >= 0) return { tap: burnt }; }
      if (!b.bun) return { press: 'bun' };
      const f = b.fills.find((q, n) => !b.placed[n] && !isMeat(q)); if (f) return { press: f };
      if (filled(b) && !b.top) return { press: 'bun' };
      const side = Object.keys(b.sides).find(q => !b.sides[q]); return side ? { press: side } : null;
    }
    /* "a pair of hands": puts the next piece by itself, only what is ready */
    function help() { const n = step(s.active); if (!n) return; if (n.tap != null) tap(n.tap); else press(n.press); }
    const nextFor = b => { const n = step(b); return n ? n.press || (n.tap != null ? 'slot' + n.tap : null) : null; };
    const stars = () => !s.won ? 0 : s.last ? 1 : 1 + (s.points >= s.shift.stars[0] ? 1 : 0) + (s.points >= s.shift.stars[1] && s.hearts === 3 ? 1 : 0);
    return { start, tick, press, tap, peek, use, select, tell, step, nextFor, left, ring, stars, state: () => s };
  }
  /* ---- the guests' faces: drawn here, all in one hand. A picture takes over once it is listed in HAVE ---- */
  /* pictures that may come later: put the file in games-app/bon/ and add its name to HAVE (bonGame.test.ts checks that they match) */
  const EXTRA = ['patty-raw', 'patty-late', 'patty-burnt', 'smash-raw', 'smash-late', 'smash-burnt', 'meat-ball', 'press', 'grill', 'collapse', ...new Set(Object.values(BOSS_PICS)), 'boss-fired', ...['soldier', 'grandma', 'group', ...Object.keys(REGULARS), 'm1', 'm2', 'm3', 'm4', 'w1', 'w2', 'w3', 'w4'].flatMap(k => ['char-' + k, 'char-' + k + '-angry'])];
  const HAVE = EXTRA.filter(k => k !== 'grill');
  const SKIN = ['#f3cda6', '#e6b184', '#cf935f', '#a96c40', '#7d4c2c'], SHADE = ['#dcab7f', '#c98e60', '#ae7343', '#8a5430', '#5f371e'], HAIR = ['#2a1a12', '#4a2d1a', '#7a4a22', '#b9792f', '#1c1a1f'], SHIRT = ['#2f6f8f', '#b8452f', '#4c7a3a', '#6b4a8a', '#c98a1d', '#37424d', '#a8405f'];
  const LOOKS = {
    yossi: { skin: 1, hair: 'short', hairC: '#2a1a12', hat: 'cap', hatC: '#d8261c', beard: 'mustache', shirt: '#2f6f8f' },
    ruti: { skin: 0, hair: 'curly', hairC: '#c1501f', glasses: 1, lips: 1, shirt: '#4c7a3a' },
    dudu: { skin: 2, hair: 'bald', hairC: '#2a1a12', beard: 'full', shirt: '#37424d' },
    mika: { skin: 2, hair: 'pony', hairC: '#1c1a1f', phones: 1, lips: 1, shirt: '#c98a1d' },
    shimi: { skin: 1, hair: 'short', hairC: '#c9c4bd', hat: 'tembel', hatC: '#3d6ea8', beard: 'mustache', shirt: '#e8dcc0' },
    soldier: { skin: 2, hair: 'buzz', hairC: '#2a1a12', hat: 'beret', hatC: '#5b2436', shirt: '#5f6b3a' },
    grandma: { skin: 0, hair: 'bun', hairC: '#d9d6d2', glasses: 1, lips: 1, pearls: 1, shirt: '#8a5a86' },
  };
  function lookOf(b) {
    if (LOOKS[b.reg || b.kind]) return LOOKS[b.reg || b.kind];
    const n = b.look, at = (l, d) => l[Math.floor(n / d) % l.length];
    return { skin: n % 5, hairC: at(HAIR, 5), shirt: at(SHIRT, 25), hair: at(b.f ? ['long', 'pony', 'curly', 'bob'] : ['short', 'short', 'buzz', 'curly'], 175), glasses: Math.floor(n / 700) % 5 === 0, beard: b.f ? '' : at(['', '', 'full', 'stubble'], 3500), lips: b.f };
  }
  /* mood: calm, wait, mad, happy */
  function face(o, mood) {
    const S = SKIN[o.skin], D = SHADE[o.skin], H = o.hairC, p = [], add = (...q) => p.push(...q);
    const shape = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`, dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`, stroke = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (o.hair === 'long') add(shape('M23 46C18 8 82 8 77 46L82 84C74 92 62 88 62 72H38C38 88 26 92 18 84Z', H));
    if (o.hair === 'bob') add(shape('M22 46C16 8 84 8 78 46L79 64C74 72 26 72 21 64Z', H));
    if (o.hair === 'pony') add(shape('M70 24C96 22 94 56 84 72C82 56 82 44 70 38Z', H));
    if (o.hair === 'bun') add(dot(50, 13, 11, H), shape('M23 48C18 10 82 10 77 48Z', H));
    if (o.hair === 'curly') for (const [x, y] of [[24, 48], [21, 36], [26, 24], [38, 16], [51, 13], [64, 16], [75, 25], [79, 37], [76, 49], [23, 58], [78, 59]].slice(0, o.lips ? 11 : 9)) add(dot(x, y, o.lips ? 10 : 7, H));
    add(shape('M8 100C10 82 28 78 50 78S90 82 92 100Z', o.shirt), shape('M41 66H59V79C59 86 41 86 41 79Z', D));
    if (o.pearls) for (let i = 0; i < 7; i++) add(dot(35 + i * 5, 83 + 5 * Math.sin((i + .5) / 7 * Math.PI), 2.6, '#fff7ec'));
    add(dot(26, 49, 5, D), dot(74, 49, 5, D), `<ellipse cx="50" cy="46" rx="24" ry="27" fill="${S}"/>`);
    const beard = 'M26 47C26 60 30 76 50 77S74 60 74 47C71 58 64 57 50 57S29 58 26 47Z';
    if (o.beard === 'full') add(shape(beard, H)); if (o.beard === 'stubble') add(shape(beard, H, 'opacity=".28"'));
    if (mood === 'mad') add('<ellipse cx="50" cy="46" rx="24" ry="27" fill="#e0281a" opacity=".3"/>');
    if (o.hair === 'short') add(shape('M25 46C22 18 38 14 52 14C72 14 78 28 75 46C71 35 64 29 50 30C37 30 29 35 25 46Z', H));
    if (o.hair === 'buzz') add(shape('M26 40C26 20 38 18 50 18S74 20 74 40C68 29 60 27 50 27S32 29 26 40Z', H));
    if (['long', 'bob', 'pony', 'bun'].includes(o.hair)) add(shape('M25 47C22 16 44 13 54 15C73 17 77 30 75 47C71 36 64 29 56 26C47 34 34 36 25 47Z', H));
    if (o.hair === 'curly') for (const [x, y] of [[32, 27], [42, 23], [53, 22], [64, 26]]) add(dot(x, y, 7, H));
    if (o.hair === 'bald') add(shape('M24 50C22 42 23 36 27 33C26 40 27 45 28 50ZM76 50C78 42 77 36 73 33C74 40 73 45 72 50Z', H), stroke('M38 26Q44 22 50 22', '#fff6', 3));
    // eyes, brows and mouth carry the mood
    const ink = '#22130a', n = { calm: 0, wait: 1, mad: 2, happy: 3 }[mood];
    if (n === 3) add(stroke('M36 48Q41 41 46 48M54 48Q59 41 64 48', ink, 3));
    else for (const x of [41, 59]) add(`<ellipse cx="${x}" cy="47" rx="5.4" ry="${n ? 4.4 : 5.4}" fill="#fff"/>`, dot(x + (n === 1 ? 2 : 0), n === 1 ? 46 : 47.5, 3, ink));
    if (n === 1) add(shape('M35 47C35 40 47 40 47 47L47 45H35ZM53 47C53 40 65 40 65 47L65 45H53Z', S));
    add(stroke(['M35 39Q41 35 46 38M54 38Q59 35 65 39', 'M35 38H46M54 35Q60 32 65 36', 'M34 35L46 42M66 35L54 42', 'M35 37Q41 32 46 36M54 36Q59 32 65 37'][n], o.hair === 'bun' ? '#8d857c' : ink, n === 2 ? 4 : 2.8));
    if (o.glasses) add('<g fill="#fff2" stroke="#2b2320" stroke-width="2.4"><circle cx="41" cy="47" r="8"/><circle cx="59" cy="47" r="8"/><path d="M49 46h2M33 45l-7-2M67 45l7-2"/></g>');
    add(stroke('M50 50Q53 55 49 56', D, 2.4));
    if (o.beard === 'mustache') add(shape('M34 62C38 55 46 56 50 58C54 56 62 55 66 62C60 62 56 61 50 61S40 62 34 62Z', H));
    const lip = o.lips ? '#b03a3a' : o.beard === 'full' ? '#e9b89a' : '#7a3423';
    add(`<g transform="translate(0 ${o.beard === 'mustache' ? 3 : 0})">` + (n === 3 ? shape('M39 60Q50 63 61 60Q59 73 50 73T39 60Z', '#6d1a16') + shape('M41 61Q50 63.500 59 61L58 64Q50 66 42 64Z', '#fff')
      : n === 2 ? shape('M40 68Q50 57 60 68Q50 65 40 68Z', '#6d1a16', 'stroke="#4a120f" stroke-width="2.4" stroke-linejoin="round"') : stroke(n ? 'M43 65Q51 62 58 64' : 'M41 62Q50 70 59 62', lip, 3.2)) + '</g>');
    if (o.hat === 'cap') add(shape('M25 34C24 8 76 8 75 34Z', o.hatC), shape('M25 32C40 24 62 24 92 34C90 40 74 36 50 36S28 38 25 32Z', o.hatC), shape('M25 32C40 25 62 25 92 34C74 31 40 30 25 34Z', '#0003'));
    if (o.hat === 'beret') add(shape('M22 30C18 10 52 2 74 14C90 22 86 32 76 31C60 25 40 25 26 34Z', o.hatC), shape('M25 34C40 25 60 25 76 31L75 35C60 29 40 29 26 38Z', '#0005'), dot(64, 22, 3.4, '#d9b45a'));
    if (o.hat === 'tembel') add(shape('M27 28C28 4 72 4 73 28Z', o.hatC), shape('M16 34C24 20 76 20 84 34C70 40 30 40 16 34Z', o.hatC), shape('M27 27C40 22 60 22 73 27L74 31C60 26 40 26 26 31Z', '#0003'));
    if (o.phones) add(stroke('M25 46C20 6 80 6 75 46', '#eceff1', 5), '<rect x="19" y="40" width="9" height="17" rx="4" fill="#d8261c"/><rect x="72" y="40" width="9" height="17" rx="4" fill="#d8261c"/>');
    if (mood === 'mad') add('<g class="bn-steam" fill="#fff"><circle cx="13" cy="28" r="6"/><circle cx="7" cy="19" r="4.500"/><circle cx="15" cy="16" r="3.500"/><circle cx="87" cy="28" r="6"/><circle cx="93" cy="19" r="4.500"/><circle cx="85" cy="16" r="3.500"/></g>');
    return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${p.join('')}</svg>`;
  }
  /* a guest as he stands at the window; a group is three heads */
  function portrait(b, mood) {
    // everybody else is one of four men and four women, by the number drawn for him
    const who = b.reg || b.kind, key = 'char-' + (EXTRA.includes('char-' + who) ? who : (b.f ? 'w' : 'm') + (1 + b.look % 4)), angry = key + '-angry';
    if (HAVE.includes(key)) return `<img alt="" src="bon/${mood === 'mad' && HAVE.includes(angry) ? angry : key}.webp">`;
    if (b.kind !== 'group') return face(lookOf(b), mood);
    return '<span class="bn-trio">' + [1, 2, 0].map(i => face(lookOf({ look: b.look + i * 977 + i, f: i === 1 }), mood)).join('') + '</span>';
  }
  const PRESS = '<svg viewBox="0 0 80 64" aria-hidden="true"><path d="M36 14h8v34h-8z" fill="#6d747b"/><rect x="18" y="4" width="44" height="13" rx="6.500" fill="#3a1d0c"/><rect x="21" y="6" width="38" height="4" rx="2" fill="#8a5a2b"/><path d="M12 46h56l4 8H8z" fill="#c3c9ce"/><rect x="6" y="53" width="68" height="9" rx="3" fill="#7d858c"/><path d="M8 54.500h64" stroke="#eef1f3" stroke-width="1.500"/></svg>';

  window.BonRules = BonRules;
  window.BonData = { LAYERS, ITEMS, DISHES, MENU_ID, SHIFTS, REGULARS, NAMES, layersOf, pace, EXTRA, HAVE, REVIEWS, BOSS, BOSS_HOT, RANKS, rankOf, almostOf, PRAISE, praiseRun, BOSS_KIND, BOSS_PICS, bossMood, ORDERS, orderDish, ORDER_SAY, WAITING, patienceOf, FAIR, BREATH, LAST };

  /* ---- the music: the kitchen's own tune, made here with WebAudio (no sound file). A soft plucked bouzouki over a round bass
     and a light darbuka, in eighths, all through one low-pass so that it stays warm. Eight parts of 8 bars make the form:
     A, A', B (the minor side), A'', C (airy), B', a breakdown, A'''. The melody rests in about a third of the bars, some
     bars are only bass and light drum, and a near-silent bar leads into a new part. Every second time round is played a
     little differently (another dropped note, another low answer, another fill).
     It grows with the rail (a strummed guitar with 2 slips, claps, a soft shaker and a low second string with 3), is a bit
     faster in the Friday rush, and changes only on a bar line. step() is called only while the game is played.
     It also gets tenser from shift to shift (tension 0..1, the first shift is the plain tune) by rhythm, bass and harmony and
     not by height: faster, a busier darbuka, a driving bass, then darker chords and a low tremolo string. A slip that is
     about to run out adds a ticking heartbeat. ---- */
  /* a part is 8 bars of 8 eighths; the numbers are notes (60 = C), 0 is a rest, null is a bar with no melody.
     `thin` are the bars with only the bass and a light drum */
  const SECTIONS = {
    A: { chords: 'C Am F G C Am Dm G', thin: [], tune: [
      [67,0,72,0,0,74,76,0], [0,76,74,72,0,69,0,0], null, [74,0,0,71,0,67,0,0],
      [67,0,72,0,0,74,76,0], [0,76,72,69,0,72,0,0], null, [0,74,0,71,67,0,0,0]] },
    B: { chords: 'Am Am Dm E Am F E Am', thin: [], tune: [
      [69,0,0,71,72,0,71,0], [69,0,0,0,0,0,64,0], [65,0,69,0,74,0,72,0], [71,0,68,0,64,0,0,0],
      null, [0,0,69,72,0,69,0,65], [68,0,71,0,0,68,64,0], null] },
    C: { chords: 'F G Em Am F G C G', thin: [2, 3], tune: [
      [69,0,0,0,72,0,0,0], [71,0,0,74,0,0,0,0], null, null,
      [65,0,69,0,72,0,69,0], [67,0,0,0,71,0,74,0], [72,0,0,0,0,0,0,0], null] },
    D: { chords: 'Am Am F G Am Am F G', thin: [0, 1, 2, 3, 4, 5, 6, 7], tune: [
      null, null, null, [0,0,0,0,64,0,69,0], null, null, null, [0,0,0,0,62,0,67,0]] },
  };
  /* drop: a bar that loses its last note; low: bars an octave down; fill: a bar that ends in a drum fill; hush: the near-silent bar */
  const FORM = [
    { s: 'A' }, { s: 'A', drop: 5, fill: 7 }, { s: 'B' }, { s: 'A', low: [4, 5], hush: 7 },
    { s: 'C', hush: 7 }, { s: 'B', drop: 2, fill: 7 }, { s: 'D', hush: 7 }, { s: 'A', low: [0, 1], fill: 3 },
  ];
  /* bar n of the game, from 0 */
  function barOf(n) {
    const form = Math.floor(n / 8) % FORM.length, cycle = Math.floor(n / (8 * FORM.length)), i = n % 8, odd = cycle % 2, f = FORM[form], part = SECTIONS[f.s];
    const hush = f.hush === i, low = odd ? (f.low ? [] : [4, 5]) : f.low || [], drop = odd ? (f.drop == null ? 1 : f.drop + 3) : f.drop, fill = odd && f.fill != null ? 7 - f.fill || 5 : f.fill;
    let notes = hush || !part.tune[i] ? [0,0,0,0,0,0,0,0] : part.tune[i].slice();
    if (drop === i && notes.filter(Boolean).length > 2) notes[notes.reduce((last, m, k) => m ? k : last, 0)] = 0;
    if (low.includes(i)) notes = notes.map(m => m && m - 12);
    return { section: f.s, form, cycle, chord: part.chords.split(' ')[i], notes, mood: hush ? 'hush' : part.thin.includes(i) ? 'thin' : 'full', fill: fill === i };
  }
  /* [the bass note, its fifth, the three notes of the guitar] */
  const CHORD = { C: [48,43,[60,64,67]], F: [41,48,[60,65,69]], G: [43,50,[59,62,67]], Am: [45,40,[60,64,69]], Dm: [50,45,[62,65,69]], E: [40,47,[59,64,68]], Em: [40,47,[59,64,67]] };
  /* in the last shifts the second half of every four bars turns to minor */
  const DARK = { C: 'Am', F: 'Dm', G: 'Em' };
  const MUSIC_VOL = .52;         // under the sounds of the game
  const WARMTH = 2800;           // the low-pass over all of the music, in Hz
  /* 0 on the first shift, 1 on the last; the endless one climbs with the time played */
  const WEEK_IDS = SHIFTS.filter(c => c.goal).map(c => c.id);
  const tensionOf = s => s.goal ? WEEK_IDS.indexOf(s.shift.id) / (WEEK_IDS.length - 1) : Math.min(1, s.t / 420);
  function BonMusic(S) {
    let heat = 0, urgent = false, fresh = true, bus = null, lp = null, at = 0, pos = 0, level = 1, low = 0, bpm = 100, bar = null, cache = {}, hiss = null, seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const live = () => S.on && S.ac && S.ac.state === 'running' && !document.hidden ? S.ac : null;
    const hz = n => 440 * 2 ** ((n - 69) / 12);
    /* everything goes through one knob of its own, so that it can be silenced at once, with no click */
    function out() {
      if (!bus) {
        bus = S.ac.createGain(); bus.gain.value = MUSIC_VOL; lp = S.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = WARMTH; lp.Q.value = .5;
        bus.connect(lp).connect(S.ac.destination);
      }
      return bus;
    }
    function cut(fade = .04) {
      at = 0; if (!bus) return; const b = bus, f = lp, a = S.ac; bus = null; lp = null;
      b.gain.setValueAtTime(MUSIC_VOL, a.currentTime); b.gain.linearRampToValueAtTime(0, a.currentTime + fade); setTimeout(() => { b.disconnect(); f.disconnect(); }, fade * 1000 + 60);
    }
    /* a plucked double string (Karplus-Strong), worked out once for every note and kept */
    function string(n) {
      if (cache[n]) return cache[n];
      const a = S.ac, sr = a.sampleRate, buf = a.createBuffer(1, sr * 1.1 | 0, sr), d = buf.getChannelData(0), N = sr / hz(n) | 0, soft = .22, lag = soft / (1 - soft);
      for (const detune of [1, 1.004]) {
        const ring = new Float32Array(N), keep = .001 ** ((N + lag) / (sr * 2.4)); let last = 0, mean = 0;
        for (let i = 0; i < N; i++) { last += (rnd() * 2 - 1 - last) * .42; ring[i] = last; mean += last / N; }
        for (let i = 0; i < N; i++) ring[i] -= mean;
        for (let i = 0, j = 0, pos_ = 0; i < d.length; i++, pos_ += detune) {
          while (j + 1 <= pos_) { const q = j % N; ring[q] = keep * ((1 - soft) * ring[q] + soft * ring[(q + N - 1) % N]); j++; }
          const q = (j + N) % N, u = pos_ - j; d[i] += ring[q] * (1 - u) + ring[(q + 1) % N] * u;
        }
      }
      let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v));
      const up = sr * .012, down = sr * .12;
      for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, i / up, (d.length - 1 - i) / down) / peak;
      return cache[n] = { buf, rate: hz(n) * (N + lag) / sr };
    }
    function pluck(n, t, vol, len = .5) {
      const a = S.ac, x = string(n), o = a.createBufferSource(), q = a.createGain(); o.buffer = x.buf; o.playbackRate.value = x.rate; q.gain.value = 0;
      q.gain.setValueAtTime(vol, t); q.gain.setTargetAtTime(0, t + len, .14); o.connect(q).connect(out()); o.start(t); o.stop(t + len + .7);
    }
    function tone(f, f2, t, len, vol, type = 'sine') {
      const a = S.ac, o = a.createOscillator(), q = a.createGain(); o.type = type; q.gain.value = 0;          // a gain node is 1 until its first event: a click
      o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len);
      q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(vol, t + .012); q.gain.exponentialRampToValueAtTime(vol * .01, t + len); q.gain.linearRampToValueAtTime(0, t + len + .02);
      o.connect(q).connect(out()); o.start(t); o.stop(t + len + .03);
    }
    function noise(t, len, vol, freq, width = 1, type = 'bandpass') {
      const a = S.ac; if (!hiss) { hiss = a.createBuffer(1, a.sampleRate * .3 | 0, a.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
      const o = a.createBufferSource(), f = a.createBiquadFilter(), q = a.createGain(); o.buffer = hiss; f.type = type; f.frequency.value = freq; f.Q.value = width; q.gain.value = 0;
      q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(vol, t + .004); q.gain.exponentialRampToValueAtTime(vol * .01, t + len); q.gain.linearRampToValueAtTime(0, t + len + .01);
      o.connect(f).connect(q).connect(out()); o.start(t); o.stop(t + len + .02);
    }
    const bass = (n, t, len) => { tone(hz(n), hz(n), t, len, .056); tone(hz(n + 12), hz(n + 12), t, len * .7, .03, 'triangle'); };
    const doum = (t, v = 1) => tone(140, 72, t, .2, .085 * v);
    const tek = (t, v = 1) => { noise(t, .045, .085 * v, 2200, 1.2); tone(430, 380, t, .04, .018 * v); };
    const clap = t => { for (const d of [0, .012, .026]) noise(t + d, d > .02 ? .09 : .012, .055, 1500, 1.1); };
    const strum = (notes, t, vol, len) => notes.forEach((n, i) => pluck(n, t + i * .014, vol, len));
    function eighth(t, len) {
      const i = pos % 8; if (i === 0 || !bar) bar = barOf(Math.floor(pos / 8));
      const b = Math.floor(pos / 8), name = heat > .75 && b % 4 >= 2 && DARK[bar.chord] || bar.chord, chord = CHORD[name];
      const root = chord[0], fifth = chord[1], three = chord[2], m = bar.notes[i];
      if (urgent) heartbeat(t, i);
      // the breath before a new part: one low note, and the drum calls it back in
      if (bar.mood === 'hush') { if (i === 0) bass(root, t, len * 3); if (heat > .35 && i === 4) doum(t, .5); if (i === 6) tek(t, .35); if (i === 7) tek(t, .55); return; }
      const full = bar.mood === 'full';
      if (m) {
        let k = 1; while (i + k < 8 && !bar.notes[i + k]) k++;         // a note rings until the next one
        pluck(m, t, i % 2 ? .082 : .1, len * Math.min(k, 3));
        if (level > 2 && i % 2 === 0) pluck(m - 12, t + .008, .032, len * Math.min(k, 2));
      }
      if (i === 0) bass(root, t, len * 4.2); if (i === 4) bass(fifth, t, len * 4.4); if (i === 7 && level > 1) bass(root, t, len * .8);
      if (i === 0) doum(t); if (i === 4) doum(t, level > 1 ? 1 : .65);
      if (level === 1) { if (i === 6) tek(t, .55); if (full && (i === 2 || i === 6)) strum(three, t, .019, len); }
      else {
        if (i === 6 || (full && (i === 1 || i === 3))) tek(t, full ? 1 : .7);              // maqsum
        if (full && (i === 2 || i === 6)) strum(three, t, .03, len * 1.2); if (full && i === 7) strum(three, t, .016, len * .7);
      }
      if (level > 2 && full) { if (i === 2 || i === 6) clap(t); if (i % 2) noise(t, .035, .016, 3800, 1); if (i === 5) tek(t, .5); }
      if (bar.fill && i >= 5) { tek(t, .3 + (i - 5) * .18); if (i === 7) doum(t + len / 2, .5); }
      if (heat > 0) tense(t, len, b, i, root, full);
    }
    /* what the harder shifts add on top, one thing after another */
    function tense(t, len, b, i, root, full) {
      const half = t + len / 2, turn = b % 4 === 3;
      if (i === 5 || i === 7) tek(half, .25 + .25 * heat);                              // from the second shift: a few sixteenths
      if (heat > .35 && i !== 0 && i !== 4) {                                         // from the third: the bass drives in eighths
        const v = .5 + .5 * heat; tone(hz(root), hz(root), t, len * .8, .032 * v); tone(hz(root + 12), hz(root + 12), t, len * .5, .024 * v, 'triangle');
      }
      if (heat > .55) {                                                               // from the fourth: more sixteenths, and a roll into the next phrase
        if (i === 1 || i === 3) tek(half, .28);
        if (turn && i >= 6) { tek(t + len / 4, .3 + (i - 6) * .15); tek(t + len * .75, .4 + (i - 6) * .15); }
      }
      if (heat > .75 && turn && full && i >= 4) {                                     // the last two: a low tremolo string, leaning on the flat second
        const n = root + (i >= 6 ? 13 : 12), v = .014 + .024 * (heat - .75);
        pluck(n, t, v, len * .4); pluck(n, half, v * .8, len * .4);
      }
    }
    /* a slip is about to run out: a soft double beat and a small clock tick, quieter in the first shifts */
    function heartbeat(t, i) {
      const v = .55 + .45 * Math.max(0, heat - .2) / .8;
      if (i % 4 < 2) tone(110, 62, t, .13, (i % 4 ? .032 : .05) * v);
      noise(t, .018, (i % 2 ? .012 : .022) * v, i % 2 ? 2000 : 2500, 6);
    }
    return {
      /* a new game: silence, and back to the top of the tune */
      reset() { cut(); pos = 0; level = 1; low = 0; bpm = 100; heat = 0; urgent = false; fresh = true; bar = null; },
      stop: () => cut(),
      step(s) {
        const a = live(); if (!a) { cut(); return; }
        // after a stop (a hidden page, a muted phone) the bar begins again
        if (at < a.currentTime - .05) { at = a.currentTime + .05; pos -= pos % 8; }
        while (at < a.currentTime + .2) {
          if (pos % 8 === 0) {
            const want = Math.max(1, Math.min(3, s.bons.length));
            // up at the next bar, down only after two quieter bars, so it does not flicker with every dish
            if (want >= level) { level = want; low = 0; } else if (++low > 1) { level = want; low = 0; }
            heat = tensionOf(s);
            // a game starts at its own tempo; after that it moves a few beats a bar at most
            const goal = Math.min(144, Math.round(100 + 32 * heat) + (s.t < s.rushTo ? 12 : 0));
            bpm = fresh ? goal : bpm + Math.max(-7, Math.min(7, goal - bpm));
            fresh = false;
          }
          urgent = s.hearts <= 1 || s.bons.some(b => !(b.talk > 0) && b.left < 4);
          const len = 30 / bpm; eighth(at, len); at += len; pos++;
        }
      },
      /* the last bon was lost: the old sound fades and a short closing is played, after the sound of the loss */
      end() {
        cut(.15); const a = live(); if (!a) return; const t = a.currentTime + .6;
        strum([59, 62, 67], t, .025, .4); bass(43, t, .5);
        [74, 71, 74].forEach((n, i) => pluck(n, t + i * .17, .055, .2));
        const e = t + .58; strum([60, 64, 67], e, .028, 1); pluck(72, e, .065, 1); bass(36, e, 1); bass(48, e, .9); doum(e);
      },
      info: () => ({ pos, level, bpm, heat, urgent, playing: !!bus }),
    };
  }
  window.BonMusic = BonMusic;
  window.BonTune = { SECTIONS, FORM, CHORD, barOf, tensionOf };

  /* ---- the screen ---- */
  window.BonGame = A => {
    const { g, S, calm } = A, M = BonMusic(S), R = BonRules(), pic = k => 'bon/' + k + '.webp', art = {};
    const img = k => { if (!art[k]) { art[k] = new Image(); art[k].src = pic(k); art[k].onload = () => { if (A.redraw && ['bot', 'patty', 'leaf', 'top', 'ched', 'tomato'].includes(k)) A.redraw(); if (k in GRILLED) tint(k); }; } return art[k]; };
    const ALL = [...new Set([...Object.keys(LAYERS), 'fries', 'drink', 'hand', ...HAVE.filter(k => !/^(char|collapse|boss)/.test(k))])];
    let root, map, end, E = {}, on = false, shown = 0, unlocked = new Set(), fresh = new Set(), bannerT = 0, noteT = 0, bubbleT = 0, idle = 0, stackNo = 0, k_ = .6, dragged = null, built = false, result_ = ['', '', ''], chosen = '', best_ = [0, 0];
    /* the jokes of this game: the reviews that were written, the meat that was thrown, and what was already said. Picked with Math.random, apart from the rules */
    let reviews = [], binned = 0, reviewT = 0, bossT = 0, facts = {}; const used = { review: new Set(), boss: new Set(), hot: new Set() }, chief = bossMood();
    /* these two last the whole visit, over all its shifts */
    const praise = praiseRun(), praised = new Set(), kindSaid = {};
    let rankUp = '', hinted = false, scene = '', lastSec = 0;
    const fresh1 = (list, seen) => {
      let free = list.map((_, i) => i).filter(i => !seen.has(i)); if (!free.length) { seen.clear(); free = list.map((_, i) => i); }
      const i = free[Math.random() * free.length | 0]; seen.add(i); return list[i];
    };
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const later = (f, ms) => setTimeout(() => { if (on) f(); }, ms);
    const anim = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };

    /* what the phone remembers: the stars, and which regulars it has met. Without storage it is kept until the page closes */
    let mem = { stars: {}, regs: [], order: '', told: false, lost: {} };
    try { const q = JSON.parse(localStorage.getItem('habikta-bon')); if (q && typeof q === 'object') mem = { stars: q.stars && typeof q.stars === 'object' ? q.stars : {}, regs: Array.isArray(q.regs) ? q.regs.filter(k => REGULARS[k]) : [], order: ORDERS[q.order] ? q.order : '', told: q.told === true, lost: q.lost && typeof q.lost === 'object' ? q.lost : {} }; } catch {}
    const save = () => { try { localStorage.setItem('habikta-bon', JSON.stringify(mem)); } catch {} };
    const starsOf = id => Math.max(0, Math.min(3, mem.stars[id] | 0)), WEEK = SHIFTS.filter(c => c.goal);
    const open = c => !c.goal || WEEK.indexOf(c) === 0 || starsOf(WEEK[WEEK.indexOf(c) - 1].id) > 0;
    const upNext = () => WEEK.find(c => open(c) && !starsOf(c.id)) || WEEK.find(c => starsOf(c.id) < 3) || SHIFTS[SHIFTS.length - 1];
    const shiftOf = id => SHIFTS.find(c => c.id === id);
    const myRank = () => rankOf(WEEK.reduce((n, c) => n + starsOf(c.id), 0));

    /* what has no picture yet (the raw smash) is made from the finished one */
    const tinted = {};
    function tint(k) {
      const p = art[k]; if (tinted['#' + k] || !p?.naturalWidth) return; tinted['#' + k] = 1;
      const make = (name, steps) => {
        if (HAVE.includes(k + '-' + name)) return;
        const c = el('canvas'), q = c.getContext('2d'); c.width = p.naturalWidth; c.height = p.naturalHeight; q.drawImage(p, 0, 0);
        for (const [mode, fill] of steps) { q.globalCompositeOperation = mode; q.fillStyle = fill; q.fillRect(0, 0, c.width, c.height); }
        q.globalCompositeOperation = 'destination-in'; q.drawImage(p, 0, 0);
        try { tinted[k + '-' + name] = c.toDataURL(); } catch {}
      };
      make('raw', [['screen', '#6e3a38'], ['color', '#cf3f45'], ['soft-light', '#ffb0a8'], ['screen', '#4a1518']]);
      make('late', [['multiply', '#8a7a74']]); make('burnt', [['color', '#1a1614'], ['multiply', '#4a4340']]);
      if (built) for (const e of root.querySelectorAll('[data-pic]')) e.src = look(e.dataset.pic);
    }
    const look = name => HAVE.includes(name) ? pic(name) : tinted[name] || pic(name.split('-')[0]);

    /* sounds: the kitchen printer, a drop, a squeeze, the pass bell, the grill */
    const printer = () => { for (let i = 0; i < 9; i++) later(() => S.tone(i % 2 ? 1750 : 2100, 1600, .025, .05, 'square'), i * 38); };
    const plop = n => { S.tone(190 + n * 14, 90, .12, .25); S.tone(520 + n * 30, 300, .05, .08, 'triangle'); };
    const squeeze = () => { S.tone(240, 620, .16, .1, 'sawtooth'); S.tone(160, 80, .14, .2); };
    const ding = () => { S.bell(1568, .2); later(() => S.bell(2093, .16), 90); };
    let fizz = null;
    const sizzle = (len, vol) => {
      const a = S.ac; if (!a || !S.on) return;
      if (!fizz) { fizz = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = fizz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .12 ? 1 : .35); }
      const s = a.createBufferSource(), f = a.createBiquadFilter(), q = a.createGain(), t = a.currentTime; s.buffer = fizz; s.loop = true; f.type = 'highpass'; f.frequency.value = 3200;
      q.gain.setValueAtTime(.0001, t); q.gain.exponentialRampToValueAtTime(vol, t + .05); q.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(q).connect(a.destination); s.start(t); s.stop(t + len);
    };

    function build() {
      built = true;
      const css = el('style'); css.textContent = CSS; document.head.append(css);
      root = el('section'); root.id = 'bon'; root.hidden = true; root.setAttribute('aria-label', 'סרוויס בבקתה');
      root.innerHTML = `<div class="bn-hud"><span class="bn-hearts" role="img"></span><span class="bn-goal"></span><span class="bn-score"><b>0</b> נק׳</span></div>
        <div class="bn-rail"></div>
        <div class="bn-stage"><div class="bn-lid"><img alt="" src="logo.webp"><span>הבקתה</span></div><div class="bn-tray"></div><img class="bn-side bn-drink" alt="" src="${pic('drink')}"><div class="bn-stack"></div><img class="bn-side bn-fries" alt="" src="${pic('fries')}"><div class="bn-front"></div><img class="bn-hand" alt="" src="${pic('hand')}"><button type="button" class="bn-power" hidden></button><p class="bn-bubble" aria-hidden="true" hidden></p><p class="bn-coach" aria-hidden="true" hidden></p><p class="bn-note" aria-hidden="true"></p><p class="bn-banner" aria-hidden="true" hidden></p><div class="bn-last" aria-hidden="true" hidden><b></b><span></span></div><div class="bn-reviews" aria-hidden="true" hidden></div><div class="bn-boss" aria-hidden="true" hidden><figure><img alt="" src="${pic('char-boss-angry')}"><figcaption>אבישי, הבוס</figcaption></figure><p></p></div></div>
        <div class="bn-grill" role="group" aria-label="הפלטה"></div>
        <div class="bn-trays" role="group" aria-label="מגשי המרכיבים"></div>
        <p class="bn-say" aria-live="polite"></p>`;
      document.body.append(root);
      for (const q of ['hearts', 'goal', 'score', 'rail', 'stage', 'stack', 'tray', 'front', 'lid', 'hand', 'note', 'grill', 'trays', 'banner', 'bubble', 'coach', 'power', 'say', 'drink', 'fries', 'boss', 'last']) E[q] = root.querySelector('.bn-' + q);
      E.review = root.querySelector('.bn-reviews');
      if (HAVE.includes('grill')) E.grill.style.backgroundImage = `url(${pic('grill')})`;
      // the grill: raw meat first, the hot places next to it. It answers at once, on the way down
      for (const k of Object.keys(GRILLED)) {
        const b = el('button', 'bn-item bn-raw'); b.type = 'button'; b.dataset.k = k;
        const f = el('span', 'bn-face');
        for (const name of k === 'smash' ? ['meat-ball', 'meat-ball'] : [k + '-raw']) { const p = el('img'); p.alt = ''; p.draggable = false; p.dataset.pic = name; p.src = look(name); f.append(p); }
        b.append(f, el('span', 'bn-name', k === 'smash' ? 'סמאש' : 'קציצה')); E.grill.append(b); quick(b, () => tap(k));
      }
      E.slots = [0, 1, 2].map(i => {
        const b = el('button', 'bn-slot'); b.type = 'button'; const meat = '<span class="m"><img class="c" alt=""><img class="w" alt=""><img class="l" alt=""><img class="b" alt=""><img class="o" alt=""></span>';
        b.innerHTML = `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle class="t" cx="32" cy="32" r="27" pathLength="360" stroke-dasharray="240 120"/><circle class="g" cx="32" cy="32" r="27" pathLength="360" stroke-dasharray="96 264" stroke-dashoffset="-96"/><circle class="r" cx="32" cy="32" r="27" pathLength="360" stroke-dasharray="48 312" stroke-dashoffset="-192"/><path class="n" d="M32 13V-2"/></svg><span class="bn-meat">${meat}${meat}</span><span class="bn-press">${HAVE.includes('press') ? `<img alt="" src="${pic('press')}">` : PRESS}</span><span class="bn-smoke"><i></i><i></i><i></i></span><b></b>`;
        E.grill.append(b); let from = null;
        // on the meat balls: the one under the finger; a finger that slides on presses the other one too
        const ball = e => { const r = b.getBoundingClientRect(); return e.clientX > r.left + r.width / 2 ? 0 : 1; };
        const hit = n => { if (!on) return; S.init(); idle = 0; R.tap(i, n); flush(); };
        b.addEventListener('pointerdown', e => { if (e.button) return; const p = R.state().grill[i]; from = p && !p.side ? { x: e.clientX, y: e.clientY } : null; hit(ball(e)); });
        b.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 22) { from = null; const p = R.state().grill[i]; if (p && !p.side) hit(); } });
        for (const q of ['pointerup', 'pointercancel']) b.addEventListener(q, () => { from = null; });
        b.addEventListener('click', e => { if (!e.detail) hit(); });
        return b;
      });
      quick(E.power, () => { S.init(); R.use(); flush(); });
      for (const [key, it] of Object.entries(ITEMS)) {
        if (!it.row) continue;
        const b = el('button', 'bn-item'); b.type = 'button'; b.dataset.k = key;
        b.style.gridColumn = String(Object.keys(ITEMS).filter(q => ITEMS[q].row === it.row).indexOf(key) + 1);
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
          if (cancel || (d.ghost && e.clientY > E.trays.getBoundingClientRect().top)) return;       // dragged back to the trays
          tap(d.key);
        };
        b.addEventListener('pointerup', e => drop(e)); b.addEventListener('pointercancel', e => drop(e, true));
        b.addEventListener('click', e => { if (!e.detail) tap(key); });
      }
      // the page keeps Space for jumping; on these buttons it has to press them
      root.addEventListener('keydown', e => { if (e.code === 'Space') e.stopPropagation(); });
      // the music is silent at once when the page is hidden, the sound button is turned off, or the player leaves the end screen
      document.addEventListener('visibilitychange', () => { if (document.hidden) M.stop(); });
      addEventListener('click', e => { if (!S.on || e.target.closest?.('#home, #other')) M.stop(); });
      addEventListener('keydown', e => { if (!on) return;
        const n = e.shiftKey && /^Digit[123]$/.exec(e.code); if (n) { const b = R.state().bons[+e.code[5] - 1]; if (b && R.tell(b.no)) flush(); return; }       // Shift and the number: "it will take a few minutes"
        if (/^[123]$/.test(e.key)) { const b = R.state().bons[+e.key - 1]; if (b) { R.select(b.no); flush(); } } });
      addEventListener('resize', () => { if (on) { fit(); stack(true); } });
    }
    /* answers on the way down; the keyboard and a screen reader send only a click */
    function quick(b, f) { b.addEventListener('pointerdown', e => { if (!e.button) f(); }); b.addEventListener('click', e => { if (!e.detail) f(); }); }
    const button = k => root.querySelector(`.bn-item[data-k="${k}"]`);

    function tap(key) {
      if (!on) return; S.init(); idle = 0;
      if (ITEMS[key].sauce) anim(button(key), 'squeeze');
      R.press(key); flush();
    }

    /* ---- the window: the guests and their slips ---- */
    const SHORT = { avishai: 'אבישי', smash: 'סמאש', special: 'ספיישל', chicken: 'קריספי' };
    const TAG = { grandma: 'סבתא', soldier: 'חייל', reg: 'קבוע' };
    function rail() {
      const s = R.state(), slim = s.bons.length > 2, had = document.activeElement?.closest?.('.bn-bon')?.dataset.no;
      const asked = document.activeElement?.closest?.('.bn-tell')?.dataset.no;
      E.rail.textContent = ''; if (root.classList.contains('big') !== !!s.big) { root.classList.toggle('big', !!s.big); fit(); stack(true); }
      for (const b of s.bons) {
        const a = b === s.active, card = el(a ? 'div' : 'button', 'bn-bon' + (a ? slim ? ' on slim' : ' on' : '') + (b.printed ? '' : ' in')); b.printed = true;
        card.dataset.no = b.no;
        const guest = el('span', 'bn-guest ' + b.face); guest.innerHTML = portrait(b, b.face);
        // what he dreams of: his own dish, while he is still patient
        if (a && b.face !== 'mad' && !b.secret) { const t = el('span', 'bn-think'); t.setAttribute('aria-hidden', 'true'); t.append(burgerBox(b.id, 36)); card.append(t); }
        // a guest who has had enough is already typing (seen on tall screens, where the cloud of thought was)
        if (a && b.face === 'mad') { const t = el('span', 'bn-typing' + (calm ? '' : ' move'), b.kind === 'group' ? 'כותבים ביקורת' : b.f ? 'כותבת ביקורת' : 'כותב ביקורת'); t.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 3; i++) t.append(el('i', '', '.')); card.append(t); }
        const time = el('i', 'bn-time'); time.append(el('u'));
        const talking = b.talk > 0, hidden = b.secret && !(b.peek > 0), dish = b.secret ? 'הקבוע' : b.list ? `מנה ${b.copy} מתוך ${b.copies}, ${b.name}` : b.name;
        const title = b.secret ? 'הקבוע' : slim && (SHORT[b.id] || b.list && b.id === 'cheese') ? b.name.replace(DISHES[b.id].name, SHORT[b.id] || 'דאבל צ׳יז') : b.name, tag = b.list ? '' : b.copies > 1 ? `קבוצה ${b.copy}/${b.copies}` : b.notes.length && slim && !b.secret ? '' : TAG[b.kind];
        if (a) {
          card.setAttribute('role', 'group'); card.setAttribute('aria-label', `הבון של ${b.who}, ${dish}`);
          const head = el('div', 'bn-head'), id = el('div'), who = el('p', 'bn-who', b.list && !talking ? null : b.who); if (b.list) who.append(el('i', 'bn-tag' + (talking ? '' : ' no'), talking ? TAG.soldier : `מנה ${b.copy} מתוך ${b.copies}`)); if (tag) who.append(el('i', 'bn-tag', tag));
          if (!talking) id.append(el('b', '', title)); id.append(who); head.append(guest, id); card.append(head); if (b.list) { card.classList.add('order'); const p = el('span', 'bn-pips'); p.setAttribute('aria-hidden', 'true'); for (let i = 1; i <= b.copies; i++) p.append(el('i', talking ? '' : i < b.copy ? 'ok' : i === b.copy ? 'at' : '')); head.after(p); }
          if (talking) card.append(el('p', 'bn-quote', b.say), time);
          else if (hidden) {
            const u = el('div', 'bn-usual'); u.append(el('p', '', b.peeked ? 'הפנקס נסגר. ממשיכים מהזיכרון' : b.f ? 'מה היא מזמינה תמיד?' : 'מה הוא מזמין תמיד?'));
            if (!b.peeked) { const q = el('button', '', 'להציץ בפנקס'); q.type = 'button'; q.append(el('small', '', 'בלי בונוס')); quick(q, () => { R.peek(); flush(); }); u.append(q); }
            card.append(u, time);
          } else {
            const list = el('ul'), groups = new Map();
            const line = (name, have, need) => { const li = el('li', have >= need ? 'ok' : ''); if (need > 1) name = need + ' ' + name; li.append(el('i'), el('span', '', name)); if (need > 1 && have && have < need) li.append(el('small', '', `${have}/${need}`)); li.setAttribute('aria-label', `${name}, ${have >= need ? 'הונח' : 'חסר'}`); list.append(li); return li; };
            b.fills.forEach((f, n) => { const q = groups.get(f) || [0, 0]; q[0] += +b.placed[n]; q[1]++; groups.set(f, q); });
            // the filling first (what tells the dishes apart), then the vegetables
            for (const [f, [have, need]] of [...groups].sort((x, y) => VEG.includes(x[0]) - VEG.includes(y[0]))) { const li = line((need > 1 && ITEMS[f].many) || (b.list && f === 'ched' ? 'צ׳דר' : ITEMS[f].name), have, need); if (b.notes.some(q => q.k === f && !q.off)) li.classList.add('red'); }
            for (const [key, v] of Object.entries(b.sides)) line(ITEMS[key].name, +v, 1);
            if (b.list) { const off = b.notes.filter(q => q.off); if (off.length) list.prepend(el('li', 'no', off.length === VEG.length ? 'בלי ירקות ורטבים' : 'בלי ' + off.map(q => ITEMS[q.k].name).join(', '))); }
            else if (b.notes.length > 1) who.classList.add('two');
            if (!b.list) for (const q of b.notes) who.append(el('i', 'bn-change', q.text));
            if (list.children.length > 8) list.className = 'long';
            card.append(list, time);
          }
        } else {
          card.type = 'button'; card.setAttribute('aria-label', `לעבור לבון של ${b.who}, ${dish}${b.notes.length && !b.secret ? ', ' + b.notes.map(q => q.text).join(', ') : ''}`);
          card.append(guest, el('span', 'bn-who', b.who), el('b', '', b.secret ? 'הקבוע' : b.list ? 'הזמנה גדולה' : DISHES[b.id].name));
          if (b.copies > 1) card.append(el('em', '', '×' + (b.copies - b.copy + 1))); else if (b.notes.length && !b.secret) card.append(el('em', '', 'שינוי!'));
          card.append(time);
          card.addEventListener('click', () => { R.select(b.no); flush(); });
        }
        if (!a && b.ask > 0) {
          // a word to the one who waits, under his slip. A click and not a touch: his slip opens in its place, and must not get the end of the tap
          const box = el('div', 'bn-asks'), t = el('button', 'bn-tell', WAITING.button); t.type = 'button'; t.dataset.no = b.no; t.setAttribute('aria-label', `להגיד ל${b.who}: ${WAITING.button}`);
          t.addEventListener('click', () => { S.init(); idle = 0; R.tell(b.no); flush(); }); box.append(card, t); E.rail.append(box);
          if (asked === String(b.no)) t.focus({ preventScroll: true });
        } else E.rail.append(card);
        if ((had === String(b.no) || asked === String(b.no) && !(b.ask > 0)) && card.tagName === 'BUTTON') card.focus({ preventScroll: true });
      }
      times();
    }
    function times() {
      const s = R.state();
      [...E.rail.children].forEach((c, i) => {
        const b = s.bons[i]; if (!b) return; const q = Math.max(0, b.left / b.total), u = c.querySelector('.bn-time u');
        u.style.transform = `scaleX(${q})`; const m = q > .4 ? 'calm' : q > .18 ? 'wait' : 'mad'; if (u.className !== m) u.className = m;
        (c.classList.contains('bn-asks') ? c.firstChild : c).classList.toggle('hurry', b.left < 5);
      });
    }
    /* what a guest says: under his slip, and with his face once he has left the window */
    function bubble(b, text, mood, gone) {
      if (!text || reviewT > 0) return; const p = E.bubble; p.textContent = ''; p.className = 'bn-bubble ' + mood + (gone ? ' gone' : '');
      if (gone) { const f = el('span'); f.innerHTML = portrait(b, mood); p.append(f); }
      p.append(el('span', '', text)); p.hidden = false; p.style.left = '0'; E.coach.hidden = true; bubbleT = 2.1;
      const c = gone ? null : E.rail.querySelector(`[data-no="${b.no}"]`), w = E.stage.clientWidth;
      const x = c ? c.offsetLeft + c.offsetWidth / 2 : w / 2, half = p.offsetWidth / 2, left = Math.max(2, Math.min(w - 2 * half - 2, x - half));
      p.style.left = left + 'px'; p.style.setProperty('--tip', Math.max(16, Math.min(2 * half - 16, x - left)) + 'px'); anim(p, 'pop');
    }

    /* ---- the jokes: a bad review from a guest who gave up, and the boss when meat is thrown away ---- */
    function reviewCard(r) {
      const c = el('div', 'bn-review'), f = el('span', 'bn-mug'), t = el('div'), top = el('p'), stars = el('span', 'bn-one', '★☆☆☆☆'); f.innerHTML = portrait(r.b, 'mad');
      stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', 'כוכב אחד מתוך 5'); top.append(el('b', '', r.b.who), stars); t.append(top, el('p', '', r.text)); c.append(f, t); return c;
    }
    function review(b) {
      const [one, many] = fresh1(REVIEWS, used.review), r = { b, text: b.kind === 'group' ? many : Array.isArray(one) ? one[b.f ? 1 : 0] : one }; reviews.push(r);
      E.review.textContent = ''; E.review.append(reviewCard(r)); E.review.hidden = false; if (!calm) anim(E.review, 'pop'); reviewT = 2.6;
      E.bubble.hidden = E.coach.hidden = true; bubbleT = 0; E.stage.classList.add('reviewing');
      return r.text;
    }
    const unreview = () => { reviewT = 0; E.review.hidden = true; E.stage.classList.remove('reviewing'); };
    /* the guests who are about to give up */
    const nearEnd = () => R.state().bons.filter(b => !(b.talk > 0) && !(b.ask > 0) && (b.left < 8 || b.left / b.total < .2)).length;
    /* meat went to the bin. `burnt`: only then can he ask who burnt it */
    function boss(burnt) {
      const s = R.state(), kind = bannerT > 0 || s.last ? '' : chief.bin({ t: s.t, hearts: s.hearts, near: nearEnd() }); binned++;       // a banner is in his place
      if (kind === 'guard') return kindly(kind);
      if (!kind) { if (bossT <= 0) bossSays('', ''); return; }
      const hot = kind === 'hot'; let text;
      do text = fresh1(hot ? BOSS_HOT : BOSS, hot ? used.hot : used.boss); while (!burnt && text.includes('שרף'));
      bossSays(text, kind);
    }
    /* his other words; the ones after a dish wait until its points were seen */
    function kindly(kind, wait) {
      if (!kind || R.state().last) return;
      const list = kind === 'praise' ? PRAISE : BOSS_KIND[kind].filter(q => kind !== 'guard' || nearEnd() > 1 || !q.includes('כולם')), text = fresh1(list, kind === 'praise' ? praised : kindSaid[kind + list.length] ||= new Set());
      const go = () => { if (bannerT > 0) later(go, bannerT * 1000 + 100); else if (!R.state().last && !R.state().ending && !R.state().over) bossSays(text, kind); }; if (wait) later(go, Math.max(900, bubbleT * 1000 + 100)); else go();       // the guest finishes his words first
    }
    /* with no text only his face looks in, for a moment */
    function bossSays(text, kind) {
      const hot = kind === 'hot', nice = BOSS_PICS[kind] && !['shout', 'hot', 'guard', 'count'].includes(kind);
      E.boss.querySelector('p').textContent = text; const who = BOSS_PICS[kind] || BOSS_PICS.shout;
      E.boss.querySelector('img').src = pic(who); E.boss.className = 'bn-boss' + (who.startsWith('boss-') ? ' cut' : '') + (hot ? ' hot' : '') + (nice ? ' nice' : '') + (kind === 'count' ? ' count' : '') + (text ? '' : ' face') + (calm ? '' : ' move'); E.boss.hidden = true; void E.boss.offsetWidth; E.boss.hidden = false; bossT = !text ? .9 : nice ? 2.4 : 1.8;
      if (!text) return;
      E.note.classList.remove('show');
      if (nice) [880, 1175].forEach((f, i) => later(() => S.bell(f, .08), 250 + i * 140));
      else [[230, 150], [190, 110], ...(hot ? [[150, 80]] : [])].forEach(([a, z], i) => later(() => S.tone(a, z, .12, hot ? .2 : .15, 'square'), 120 + i * 130));
      say(`אבישי, הבוס: ${text}`);
    }

    /* ---- the grill ---- */
    const PLACE = { cook: ['', '', ''], ready: ['למעוך!', 'להפוך!', 'להוריד!'], late: ['למעוך!', 'מהר!', 'מהר!'], burnt: ['', 'לפח', 'לפח'] };
    function grill(i, turn) {
      const s = R.state();
      E.slots.forEach((b, n) => {
        const p = s.grill[n]; b.hidden = n >= s.grill.length; if (b.hidden || (i != null && i !== n)) return;
        const text = p ? PLACE[p.state][p.side] : '', name = p && (ITEMS[p.k].full || ITEMS[p.k].name); b._q = '';
        b.className = 'bn-slot' + (p ? ` ${p.k} s${p.side} ${p.state}${p.crisp === false ? ' thick' : ''}` : '') + (b.classList.contains('hint') ? ' hint' : '');
        b.querySelector('b').textContent = text;
        b.setAttribute('aria-label', `מקום ${n + 1} על הפלטה, ` + (!p ? 'פנוי' : !p.side ? (p.flat[0] || p.flat[1] ? 'כדור בשר אחד, למעוך' : 'שני כדורי בשר, למעוך') : `${p.k === 'smash' ? 'שתי קציצות סמאש' : name}, ${p.state === 'cook' ? (p.side === 1 ? 'נצלה' : 'נצלה מהצד השני') : p.state === 'burnt' ? 'שרוף, לזרוק לפח' : text}`));
        if (!p) return;
        b.querySelectorAll('.m').forEach((m, q) => {
          m.className = 'm' + (p.flat && !p.side && !p.flat[q] ? ' ball' : '');
          m.querySelectorAll('img').forEach((e, j) => { const want = [p.k, p.k + '-raw', p.k + '-late', p.k + '-burnt', 'meat-ball'][j]; if (e.dataset.pic !== want) { e.dataset.pic = want; e.src = look(want); } });
        });
        b.style.setProperty('--ball', p.flat && p.flat[0] ? 1 : 0);
        if (turn && !calm) anim(b.querySelector('.bn-meat'), turn);
      });
      heatUp();
    }
    /* every frame: the needles, and how brown it is */
    function heatUp() {
      R.state().grill.forEach((p, n) => {
        if (!p) return; const b = E.slots[n], q = R.ring(p), key = Math.round(q * 200) + p.state + p.side; if (b._q === key) return; b._q = key;
        b.querySelector('.n').style.transform = `rotate(${q * 240 - 120}deg)`;
        const raw = p.side === 2 || p.state === 'burnt' ? 0 : 1 - Math.min(.42, p.side * q * .6), late = p.side && p.state !== 'burnt' ? Math.max(0, Math.min(1, (q - .7) * 3.4)) : 0;
        for (const m of b.querySelectorAll('.m')) { const c = m.children; c[1].style.opacity = raw; c[2].style.opacity = late; c[3].style.opacity = p.state === 'burnt' ? 1 : 0; }
      });
    }
    /* the patty flies from the grill to the burger */
    function fly(i, k) {
      if (calm) return; const a = E.slots[i].getBoundingClientRect(), z = E.stack.getBoundingClientRect(), r = root.getBoundingClientRect();
      for (const d of k === 'smash' ? [-18, 18] : [0]) {
        const p = el('img', 'bn-fly'); p.src = pic(k); p.alt = ''; p.style.left = a.left - r.left + a.width / 2 - 40 + d + 'px'; p.style.top = a.top - r.top + 14 + 'px';
        p.style.setProperty('--x', z.left - a.left - a.width / 2 - d + 'px'); p.style.setProperty('--y', z.top - a.top - 60 * k_ - 20 + 'px'); root.append(p); setTimeout(() => p.remove(), 330);
      }
    }

    /* ---- the burger in the box ---- */
    function fit() {
      const h = E.stage.clientHeight, w = E.stage.clientWidth, b = R.state().active;
      // the height of the whole burger when it is closed, so it does not shrink while it is built ("the usual" says nothing)
      const tall = b && !b.secret ? b.fills.reduce((a, f) => a + LAYERS[f][0], LAYERS.bot[0]) + 86 : 245;
      const side = b && Object.keys(b.sides).length;
      k_ = Math.max(.3, Math.min(1.35, (h - 18) / Math.max(200, tall), w * (side ? .5 : .74) / 230));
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
      const no = b.no + '-' + b.copy;
      if (stackNo !== no) { all = true; stackNo = no; fit(); }
      if (all) E.stack.textContent = '';
      const parts = [...(b.bun ? [['bot', 'bot']] : []), ...b.fills.map((f, i) => b.placed[i] ? [f, 'f' + i] : null).filter(Boolean), ...(b.top ? [['top', 'top']] : [])];
      let y = 0, z = 1; const old = new Map([...E.stack.children].map(c => [c.dataset.id, c]));
      for (const [key, id] of parts) {
        let p = old.get(id);
        if (p) p.style.top = (LAYERS[key][2] - y) * k_ + 'px';
        else { p = piece(key, y, z, !all && (id === newAt || key === newKey)); p.dataset.id = id; E.stack.append(p); }
        p.style.zIndex = z++; y += LAYERS[key][0];
      }
      for (const q of ['fries', 'drink']) { E[q].hidden = !(q in b.sides) || b.talk > 0; E[q].classList.toggle('got', !!b.sides[q]); }
    }
    function hand(key) {
      if (calm) return;
      const b = R.state().active, w = 110 * k_, up = b ? b.placed.reduce((a, p, i) => a + (p ? LAYERS[b.fills[i]][0] : 0), 70) * k_ : 0;
      E.hand.style.width = w + 'px'; E.hand.style.left = E.stage.clientWidth / 2 - 105 * k_ - w * .75 + 'px'; E.hand.style.top = Math.max(0, E.stage.clientHeight - up - w) + 'px'; anim(E.hand, 'go');
    }
    /* a finished dish: the box closes and leaves for the pass, while the next one is already open below */
    function send(b, gain, extra) {
      note(`\u200e+${gain}\u200e  ${extra}`, true, !!b.list && b.copy === b.copies); if (calm) return;
      const out = el('div', 'bn-out'); out.style.setProperty('--k', k_); out.setAttribute('aria-hidden', 'true');
      const burger = el('div', 'bn-stack'); let y = 0, z = 1;
      for (const key of ['bot', ...b.fills, 'top']) { burger.append(piece(key, y, z++)); y += LAYERS[key][0]; }
      const lid = el('div', 'bn-cover'); lid.innerHTML = '<img alt="" src="logo.webp">';
      lid.style.height = Math.min(E.stage.clientHeight - 6, (y + 40) * k_) + 'px';
      out.append(burger, lid); E.stage.append(out); setTimeout(() => out.remove(), 1150);
    }
    function note(text, good, low) { E.note.textContent = text; E.note.classList.toggle('low', !!low); E.note.classList.toggle('good', !!good); anim(E.note, 'show'); noteT = 1.2; }
    function say(text) { E.say.textContent = ''; E.say.textContent = text; }

    /* ---- the trays: only what the game has brought so far ---- */
    function unlock(b) {
      const want = ['bun', ...(b.list || [b]).flatMap(d => [...d.fills, ...(b.list ? d.sides : Object.keys(d.sides)), ...d.notes.map(q => q.k)])]; let more = false;
      for (const k of want) if (!unlocked.has(k)) { unlocked.add(k); more = true; if (R.state().t > 3) fresh.add(k); }
      if (more) { trays(); grill(); }
    }
    function trays() {
      let rows = 1; for (const k of unlocked) rows = Math.max(rows, ITEMS[k].row || 1);
      const was = E.trays.style.getPropertyValue('--rows'); E.trays.style.setProperty('--rows', rows);
      for (const c of root.querySelectorAll('.bn-item')) {
        // rows are placed from the bottom: the first row is always under the thumb, new rows open above it
        const k = c.dataset.k, row = ITEMS[k].row; if (row) { c.style.display = row > rows ? 'none' : ''; c.style.gridRow = String(Math.max(1, rows + 1 - row)); }
        c.classList.toggle('off', !unlocked.has(k)); c.disabled = !unlocked.has(k); if (!row) c.hidden = c.disabled; c.classList.toggle('new', fresh.has(k));
        c.setAttribute('aria-label', (k === 'smash' ? 'סמאש, לשים שני כדורים על הפלטה' : k === 'patty' ? 'קציצת בקר, לשים על הפלטה' : ITEMS[k].full || ITEMS[k].name) + (fresh.has(k) ? ', חדש' : ''));
      }
      if (on && was !== String(rows)) { fit(); stack(true); }
    }
    /* the bun tray shows which half comes next, and while the game is young the next thing to touch is marked */
    function mark() {
      const s = R.state(), b = s.active, bunB = button('bun');
      const half = !b || !b.bun ? 'bot' : 'top', p = bunB.querySelector('img');
      if (p.getAttribute('src') !== pic(half)) p.src = pic(half);
      bunB.querySelector('.bn-name').textContent = half === 'bot' ? 'לחמנייה' : 'לסגור';
      // the lessons: the first two dishes of the first shift, and the first smash
      const smash = !!b && b.id === 'smash' && !s.made.smash && (s.shift.id === 'mon' || !s.goal), learn = smash || (s.shift.id === 'sun' || (!s.goal && !starsOf('sun'))) && s.served < 2;
      const n = b && !b.secret && !s.ending && (learn || (s.served < 4 && idle > 4) || idle > 9) ? R.step(b) : null;
      for (const c of root.querySelectorAll('.bn-item')) c.classList.toggle('hint', !!n && c.dataset.k === n.press);
      E.slots.forEach((c, i) => c.classList.toggle('hint', !!n && n.tap === i));
      let text = '';
      if (learn && b && !s.ending) {
        const q = n && n.tap != null && s.grill[n.tap], raw = b.fills.some((f, i) => isMeat(f) && !b.placed[i]);
        text = !n ? 'רגע, זה נצלה' : q ? [q.k === 'smash' && q.flat[0] !== q.flat[1] ? 'ועוד אחד!' : 'מועכים כל כדור', 'עכשיו להפוך!', 'מוכן! לוחצים להוריד'][q.side] : n.press === 'smash' ? 'שני כדורים לפלטה' : n.press === 'patty' ? 'קודם הקציצה: לפלטה' : n.press === 'bun' ? (b.bun ? 'סוגרים ומגישים' : raw ? 'בינתיים: לחמנייה' : 'לחמנייה') : 'ומה שכתוב בבון';
      }
      E.coach.hidden = !text || bubbleT > 0 || bannerT > 0 || reviewT > 0; if (E.coach.textContent !== text) E.coach.textContent = text;
    }
    const HAND = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 22V10a2.600 2.600 0 0 1 5 0v8V7a2.600 2.600 0 0 1 5 0v11V8.500a2.600 2.600 0 0 1 5 0V20v-5a2.600 2.600 0 0 1 5 0v10c0 7-4 11-10 11-7 0-9-4-14-12-1.500-3 2-5 4-2z" fill="#f3cda6" stroke="#3a1d02" stroke-width="2" stroke-linejoin="round"/></svg>';
    const SNOW = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4v32M6 12l28 16M34 12L6 28M15 7l5 4 5-4M15 33l5-4 5 4M6 18l6-3-1-6M34 22l-6 3 1 6M34 18l-6-3 1-6M6 22l6 3-1 6" fill="none" stroke="#0b5d8f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    function hud() {
      const s = R.state();
      E.hearts.textContent = ''; E.hearts.setAttribute('aria-label', `${s.hearts} לבבות`);
      for (let i = 0; i < 3; i++) E.hearts.append(el('i', i < s.hearts ? '' : 'lost'));
      E.score.firstChild.textContent = s.points.toLocaleString('he-IL');
      E.goal.textContent = s.goal ? `מנות ${s.served}/${s.goal}` : `מנות ${s.served}`;
      power();
    }
    /* three clean dishes in a row bring a bonus: the same round button counts them, and then waits to be tapped */
    function power() {
      const s = R.state(), b = E.power, run = s.freeze > 0 ? 'freeze' : s.hands > 0 ? 'hands' : '', k = run || s.power, pips = s.combo % 3;
      b.hidden = !s.shift.power || (!k && !pips); b.disabled = !s.power || !!run; const key = k + run + pips; if (b._k === key) return; b._k = key;
      b.className = 'bn-power ' + (run ? 'run ' : '') + (k || 'pips');
      b.innerHTML = k ? (k === 'hands' ? HAND + '<span>ידיים נוספות</span>' : SNOW + '<span>להקפיא זמן</span>') : `<i>${'●'.repeat(pips)}${'○'.repeat(3 - pips)}</i><span>קומבו</span>`;
      b.setAttribute('aria-label', !k ? `קומבו ${pips} מתוך 3` : k === 'hands' ? 'בונוס: ידיים נוספות מרכיבות לבד' : 'בונוס: המטבח קפא, הזמן נעצר');
    }

    function flush() {
      const s = R.state(); if (!s.events.length) return;
      let redraw = false, hudIt = false, newKey = null, newAt = null;
      for (const e of s.events.splice(0)) {
        if (e.type === 'bon') {
          printer(); unlock(e.bon); redraw = true;
          if (e.bon !== s.active) { rail(); bubble(e.bon, e.bon.say, e.bon.face); }
          if (e.bon.list) { mem.order = e.bon.order; save(); }
          say(`${e.bon.who}: ${e.bon.say}`);
          if (e.bon.ask > 0 && !mem.told && !hinted) { hinted = true; E.banner.textContent = WAITING.hint; E.banner.hidden = false; E.banner.classList.remove('rush'); anim(E.banner, 'show'); bannerT = 3.6; say(`${e.bon.who}: ${e.bon.say}. ${WAITING.hint}`); }
        } else if (e.type === 'calm') {
          redraw = true; if (!mem.told) { mem.told = true; save(); } if (E.banner.textContent === WAITING.hint) { bannerT = 0; E.banner.hidden = true; }
          S.tone(620, 880, .1, .12, 'triangle'); bubble(e.bon, e.say, 'happy'); say(`${e.bon.who}: ${e.say}`);
        } else if (e.type === 'angry') {
          redraw = true; S.tone(260, 200, .16, .14, 'square'); bubble(e.bon, e.say, 'mad'); say(`${e.bon.who}: ${e.say}`);
        } else if (e.type === 'told' || e.type === 'look') {
          redraw = true; if (e.open) { S.tone(700, 900, .08, .08, 'triangle'); say(`הפנקס: ${e.bon.name}, ${e.bon.notes.map(q => q.text).join(', ')}`); }
        } else if (e.type === 'met') { if (!mem.regs.includes(e.reg)) { mem.regs.push(e.reg); save(); }
        } else if (e.type === 'mood') {
          redraw = true; if (e.mood === 'mad') S.tone(260, 200, .16, .14, 'square');
          if (e.mood === 'mad' || bubbleT <= 0) bubble(e.bon, e.say, e.mood); say(`${e.bon.who}: ${e.say}`);
          if (e.mood === 'mad') kindly(chief.press({ t: s.t, near: nearEnd() }));
        } else if (e.type === 'raw') { sizzle(1.3, .16); S.tone(130, 70, .1, .25); grill(e.i, 'land');
        } else if (e.type === 'press') {
          S.tone(110, 40, .16, .5); sizzle(e.both ? 1.6 : .8, .22); grill(e.i); if (!calm) { const b = E.slots[e.i], c = e.n ? 'hit1' : 'hit0'; anim(b, c); setTimeout(() => b.classList.remove(c), 290); anim(E.grill, 'thud'); }
          if (e.bonus) { note('קריספי! \u200e+20', true); S.bell(1480, .1); hudIt = true; } else if (e.both) { note('יצא קצת עבה'); say('נמעך מאוחר, יצא קצת עבה'); }
        } else if (e.type === 'flip') { sizzle(1, .18); grill(e.i, 'flip'); if (e.exact) S.tone(700, 1000, .07, .08, 'triangle');
        } else if (e.type === 'heat') {
          grill(e.i); if (e.state === 'ready') { S.bell(e.side === 1 ? 990 : 1320, .1); say(e.side === 1 ? 'אפשר להפוך' : 'מוכן, אפשר להוריד'); }
          if (e.state === 'burnt') { S.tone(300, 60, .4, .2, 'sawtooth'); note('נשרף!'); say('נשרף. לוחצים כדי לזרוק'); }
        } else if (e.type === 'trash') { praise.spoil(); facts.meat += e.k === 'smash' ? 2 : 1; const burnt = E.slots[e.i].classList.contains('burnt'); S.tone(200, 60, .18, .2); grill(e.i); boss(burnt);
        } else if (e.type === 'wait') { if (!calm) anim(E.slots[e.i], 'back'); note(e.msg); say(e.msg); S.tone(240, 190, .1, .1, 'triangle');
        } else if (e.type === 'put') {
          const key = e.k; fresh.delete(key); redraw = true;
          if (e.bon === s.active) { newKey = key === 'fries' || key === 'drink' ? null : key; newAt = e.i != null ? 'f' + e.i : key; }
          if (ITEMS[key]?.sauce) squeeze(); else plop(e.bon.placed.filter(Boolean).length);
          if (e.slot != null) { grill(e.slot); fly(e.slot, key); if (e.exact) { note('בדיוק בזמן! \u200e+15', true); S.bell(1760, .1); if (!s.shift.surprise && bubbleT <= 0) kindly(chief.perfect(s.t), true); } } else hand(key);
          trays(); if (e.bon === s.active) say(`${ITEMS[key]?.name || 'לחמנייה'} הונח`);
        } else if (e.type === 'wrong') {
          if (!e.again) { facts.wrong++; if (!e.bon.fills.includes(e.k) && ITEMS[e.k]) facts.odd[e.k] = (facts.odd[e.k] || 0) + 1; }
          anim(E.stage, 'shake'); anim(E.rail, 'shake'); if (!e.again) S.tone(170, 70, .25, .25, 'square');
          if (e.bon.reg && !e.bon.first && reviewT <= 0) bubble(e.bon, e.msg, 'mad'); else note(e.msg + (e.again ? '' : ' - ירד זמן')); say(e.msg); hudIt = true;
          anim(button(e.k), 'back');
        } else if (e.type === 'soft') {
          anim(button(e.k), 'back'); note(e.msg); say(e.msg); S.tone(240, 190, .1, .12, 'triangle');
        } else if (e.type === 'power') { [1047, 1319, 1568].forEach((f, i) => later(() => S.bell(f, .1), 250 + i * 70)); say(e.k === 'hands' ? 'קיבלת בונוס: ידיים נוספות' : 'קיבלת בונוס: להקפיא את הזמן'); hudIt = true;
        } else if (e.type === 'use') { note(e.k === 'hands' ? 'ידיים נוספות!' : 'המטבח קפא!', true); S.tone(e.k === 'hands' ? 400 : 1600, e.k === 'hands' ? 900 : 500, .3, .12, 'triangle'); hudIt = true;
        } else if (e.type === 'served') {
          window.BonContest?.dish(s.t, e.gain); ding(); if (e.combo > 2) later(() => S.bell(2637, .12), 190);
          send(e.bon, e.gain, e.bon.list && !e.more ? 'כל ההזמנה!' : e.recall ? 'זכרת!' : e.combo > 1 ? 'קומבו ' + e.combo : ''); stackNo = 0; redraw = hudIt = true; if (!e.more) bubble(e.bon, e.say, 'happy', true); else if (e.bon.list && e.say && s.active?.no === e.bon.no) later(() => { if (s.active?.no === e.bon.no) bubble(s.active, e.say, 'happy'); }, 900); say(`המנה הוגשה. ${e.gain} נקודות. ${e.say}`);
          // a shift that has its own scene with him keeps him quiet until it is over; and he makes room for the soldiers
          const ten = praise.served(s), joke = s.shift.surprise;
          if (!s.won && !(joke && s.served <= joke.after) && !(s.bigs && s.served >= s.shift.order.at - 1)) kindly(chief.served({ t: s.t, clean: e.bon.clean, left: e.bon.left, combo: e.combo, order: !!e.bon.list && !e.more, ten }), true);
        } else if (e.type === 'boss') { scene = e.say;
        } else if (e.type === 'late') {
          praise.spoil(); facts.guests += e.bon.list ? 1 : e.bon.copies - e.bon.copy + 1; if (e.bon.f && e.bon.kind !== 'group') facts.woman = true;      // of a group only those who did not eat yet
          S.tone(150, 55, .5, .35, 'sawtooth'); anim(root, 'red'); stackNo = 0; redraw = hudIt = true;
          E.note.classList.remove('show'); const text = review(e.bon); if (!s.last) say(`נגמר הזמן לבון של ${e.bon.who}. ביקורת, כוכב אחד: ${text}. נשארו ${s.hearts} לבבות`);
        } else if (e.type === 'last') {
          // the review is kept for the end; now there is one thing to read
          unreview(); E.bubble.hidden = E.coach.hidden = E.banner.hidden = true; bubbleT = bannerT = 0; scene = ''; redraw = hudIt = true; for (const b of s.bons) unlock(b);
          const line = e.need === 1 ? LAST.one : LAST.many.replace('{n}', e.need); E.last.className = 'bn-last' + (calm ? '' : ' move'); E.last.children[0].textContent = LAST.title; E.last.children[1].textContent = line; E.last.hidden = false; lastSec = 0;
          bossSays(LAST.boss, 'count'); bossT = LAST.read + 1; say(`${LAST.title} ${line}. ${e.secs} שניות. אבישי, הבוס: ${LAST.boss}`);
          [784, 988, 1175].forEach((f, i) => later(() => S.bell(f, .14), 200 + i * 120));
        } else if (e.type === 'select') { redraw = true; S.tone(620, 760, .06, .1, 'triangle'); say(`הבון של ${e.bon.who}, ${e.bon.secret ? 'הקבוע' : e.bon.list ? `מנה ${e.bon.copy} מתוך ${e.bon.copies}, ${e.bon.name}` : e.bon.name}`); }
        else if (e.type === 'news') {
          E.banner.textContent = e.say; E.banner.hidden = false; E.banner.classList.toggle('rush', e.rush); anim(E.banner, 'show'); bannerT = 2.6; say(e.say); grill();
          if (e.rush) [0, 140, 280].forEach(d => later(() => S.bell(880, .14), d));
        } else if (e.type === 'over') { if (s.won) M.stop(); else M.end(); A.finish(s.served); return; }
      }
      if (redraw) { rail(); stack(false, newKey, newAt); }
      if (hudIt) hud();
      mark();
    }

    /* ---- software does not play (bon-touch.js): a screen over everything, with the way back to the map. Nothing is kept ---- */
    let ban = null;
    const refused = () => !!window.BonTouch?.bot({ auto: !!window.BonTouch?.auto() });
    const unblock = () => { ban?.remove(); ban = null; };
    function block() {
      unblock(); ban = el('section'); ban.id = 'bonban'; ban.setAttribute('role', 'alertdialog'); ban.setAttribute('aria-modal', 'true'); ban.setAttribute('aria-labelledby', 'bonban-title'); ban.setAttribute('aria-describedby', 'bonban-line');
      const h = el('h2', '', 'פה משחקים רק בני אדם'), p = el('p', '', 'אסור לשחק עם AI'), go = el('div', 'bn-go'), back = el('button', 'main', 'למפה');
      h.id = 'bonban-title'; p.id = 'bonban-line'; back.type = 'button';
      back.onclick = () => { unblock(); map?.querySelector('.bn-shift.now')?.focus({ preventScroll: true }); };
      ban.onkeydown = e => { if (e.key === 'Tab') e.preventDefault(); };      // one button: the focus stays on it
      go.append(back); ban.append(h, p, go); document.body.append(ban); back.focus({ preventScroll: true });
    }

    function begin() {
      if (!built) build();
      unblock();
      M.reset();
      ALL.forEach(img); setTimeout(() => HAVE.filter(k => /^(char|collapse|boss)/.test(k)).forEach(img), 300);
      if (!shiftOf(chosen) || !open(shiftOf(chosen))) chosen = upNext().id;
      const s = R.start({ shift: chosen, known: mem.regs, lastOrder: mem.order, lost: mem.lost[chosen] }); hinted = false; unlocked = new Set(['bun', 'aioli', 'leaf', 'tomato', 'onion', 'pickle']); for (const d of s.dishes) for (const k of DISHES[d].rest) unlocked.add(k);
      if (s.meal) unlocked.add('fries').add('drink');
      reviews = []; binned = 0; facts = { meat: 0, guests: 0, woman: false, wrong: 0, odd: {} }; praise.shift(); chief.shift(); scene = ''; E.last.hidden = true; root.classList.remove('last'); bossT = 0; unreview(); E.boss.hidden = true; for (const q of Object.values(used)) q.clear();
      fresh = new Set(); shown = 0; idle = 0; stackNo = 0; bannerT = noteT = bubbleT = 0; dragged = null; E.power._k = null;
      root.querySelectorAll('.bn-ghost,.bn-out,.bn-fly').forEach(q => q.remove());
      E.rail.textContent = E.stack.textContent = E.say.textContent = ''; E.note.textContent = ''; E.note.classList.remove('show'); E.banner.hidden = E.bubble.hidden = E.coach.hidden = true; E.fries.hidden = E.drink.hidden = true;
      root.classList.remove('cold', 'rush', 'big'); root.classList.toggle('carnival', s.shift.id === 'sat'); trays(); grill(); hud(); mark();
    }
    function tick(dt) {
      const s = R.state();
      idle += dt; if (bannerT > 0 && (bannerT -= dt) <= 0) E.banner.hidden = true; if (bubbleT > 0 && (bubbleT -= dt) <= 0) E.bubble.hidden = true;
      if (reviewT > 0 && (reviewT -= dt) <= 0) unreview(); if (bossT > 0 && (bossT -= dt) <= 0) E.boss.hidden = true;
      // his words that are a part of the shift: at once in the joke of the first one, else when he has been quiet long enough
      if (scene && (s.shift.surprise || chief.free(s.t))) { chief.said(s.t); bossSays(scene, 'shout'); scene = ''; }
      R.tick(dt); flush();
      if (s.over) return;
      M.step(s);
      root.classList.toggle('rush', s.t < s.rushTo); root.classList.toggle('cold', s.freeze > 0);
      times(); heatUp(); if (s.last) countdown(s);
      if ((shown += dt) > .25) { shown = 0; mark(); power(); }
      const q = s.active; if (q && !s.last && !(q.talk > 0) && !s.ending && q.left < 4 && Math.ceil(q.left) !== q.beep) { q.beep = Math.ceil(q.left); S.tone(1200, 1200, .05, .07, 'square'); }
    }
    /* the last chance: after the words, the seconds themselves, big */
    function countdown(s) {
      if (s.last.wait > 0) return; if (s.won) { E.last.hidden = true; return; }
      const n = Math.ceil(s.last.left); if (n === lastSec) return; lastSec = n; root.classList.add('last');
      E.last.className = 'bn-last count' + (n < 4 ? ' hot' : ''); E.last.children[0].textContent = n; E.last.children[1].textContent = s.goal - s.served === 1 ? 'מנה אחת' : `${s.goal - s.served} מנות`; if (!calm) anim(E.last, 'tick');
      S.tone(n < 4 ? 1200 : 900, n < 4 ? 1200 : 900, .05, .08, 'square'); if (n === 5 || n === 3) say(`${n} שניות`);
    }
    /* called when the page moves between screens: the board is on the screen only while this game is played */
    function show(yes) {
      if (!built) return;
      const was = on; on = yes; root.hidden = !yes; document.body.classList.toggle('bn-on', yes);
      if (was && !yes && !R.state().over) M.stop();       // left in the middle; after a loss the closing is left to finish
      if (yes) { fit(); stack(true); if (!was) button('bun').focus({ preventScroll: true }); }
    }

    /* ---- before and after a shift ---- */
    const star = n => `<span class="bn-stars" role="img" aria-label="${n} כוכבים מתוך 3">` + [1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}" aria-hidden="true"><path d="M12 1.800l3.100 6.500 7.100.9-5.200 4.900 1.300 7.100L12 17.700l-6.300 3.500L7 14.100 1.800 9.200l7.100-.9z"/></svg>`).join('') + '</span>';
    const click = id => document.getElementById(id).click();
    /* the map of the shifts, and how it went. `mode` is the page's; false when it shows another game */
    function screen(mode) {
      if (!built) return; const before = mode === 'idle', done = mode === 'done';
      document.body.classList.toggle('bn-map', before); document.body.classList.toggle('bn-end', done);
      if (before) drawMap(); if (map) map.hidden = !before; if (before) window.BonGift?.map(map, starsOf(BonGift.SHIFT) > 0); if (before) window.BonContest?.map(map);
      if (done) { if (!end || end.hidden) { drawEnd(); window.BonGift?.end(end, starsOf(BonGift.SHIFT) > 0, R.state().won); window.BonContest?.end(end, R.state().shift.id); endRest(); } end.querySelector('.bn-real button').hidden = document.getElementById('eat').hidden; } else if (end) end.hidden = true;      // with an order on its way, no invitation to order
    }
    function drawMap() {
      if (!map) { map = el('section'); map.id = 'bonmap'; map.setAttribute('aria-label', 'המשמרות'); document.body.append(map); }
      const now = upNext(), key = JSON.stringify(mem.stars) + best_[1]; chosen = now.id; if (map._k === key) return; map._k = key;
      const r = myRank(), to = r.next && (r.left === 1 ? 'עוד כוכב אחד לדרגה הבאה' : `עוד ${r.left} כוכבים לדרגה הבאה`);
      map.innerHTML = `<div class="bn-door" aria-hidden="true">${['ruti', 'yossi', 'mika'].map(k => portrait({ kind: 'reg', reg: k }, 'calm')).join('')}</div><h2>סרוויס בבקתה</h2><p class="bn-hook">${BonLetter.HOOK.join(' ')}</p><div class="bn-rank"><p><b>${r.name}</b>${to ? `<span>${to}</span>` : ''}</p>${to ? `<i aria-hidden="true"><u style="width:${Math.round(r.part * 100)}%"></u></i>` : ''}</div><div class="bn-week"></div>`;
      const week = map.querySelector('.bn-week'); let best = 0; try { best = +localStorage.getItem('habikta-best-bon') || 0; } catch {}
      for (const c of SHIFTS) {
        const ok = open(c), b = el('button', 'bn-shift' + (c === now ? ' now' : '') + (c.goal ? c.hard ? ' hard' : '' : ' free')); b.type = 'button'; b.disabled = !ok;
        b.append(el('b', '', c.name), el('span', '', c.goal || !best ? c.what : 'השיא שלך: ' + best.toLocaleString('he-IL')));
        if (c.hard) b.insertAdjacentHTML('beforeend', FLAME);
        if (c.goal) { const x = el('i'); x.innerHTML = ok ? star(starsOf(c.id)) : '<svg viewBox="0 0 24 24" class="bn-lock" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.500"/><rect x="4.500" y="10" width="15" height="11" rx="2.500" fill="currentColor"/></svg>'; b.append(x); if (!ok) b.setAttribute('aria-label', `${c.name}, נעולה. נפתחת אחרי כוכב במשמרת הקודמת`); }
        b.onclick = () => { chosen = c.id; click('go'); }; week.append(b);
      }
    }
    /* the flame in the corner of the two hardest days */
    const FLAME = '<svg viewBox="0 0 24 24" class="bn-flame" aria-hidden="true" focusable="false"><path d="M13 1c1 5 7 7 7 14a8 8 0 0 1-16 0c0-4 2-6 3.500-8 .3 2 1.200 3 2.500 3.500C9 7 11 4 13 1z" fill="#ff8a1f"/><path d="M12.500 12c.5 3 3.500 3.500 3.500 6.500a4 4 0 0 1-8 0c0-2.500 2.500-3.500 4.500-6.500z" fill="#ffd23c"/></svg>';
    /* the burger of a dish, as a picture of its layers */
    function burgerBox(id, most) {
      const d = DISHES[id], box = el('div', 'bn-dish'), keys = ['bot', ...layersOf(id, q => d.veg.includes(q)), 'top'], tall = keys.reduce((a, q) => a + LAYERS[q][0], 0) + 20, k = Math.min(.52, most / tall); let y = 0;
      box.style.cssText = `width:${222 * k}px;height:${tall * k}px`; box.setAttribute('aria-hidden', 'true');
      for (const q of keys) { const [add, x, py, w, h] = LAYERS[q], p = el('img'); p.alt = ''; p.src = pic(q); p.style.cssText = `left:${(111 + x) * k}px;bottom:${(y - py - h + 4) * k}px;width:${w * k}px;height:${h * k}px`; box.append(p); y += add; }
      return box;
    }
    /* the last heart was lost: the collapse of the kitchen (without its picture: a pile of slips, smoke, a blinking lamp and the guests at the counter) */
    function crash() {
      if (HAVE.includes('collapse')) return `<div class="bn-crash" aria-hidden="true"><img class="all" alt="" src="${pic('collapse')}"></div>`;
      const slips = [[2, 4, -24], [16, 0, 9], [30, 8, -8], [44, 0, 17], [58, 7, -15], [71, 0, 6], [84, 6, 26], [23, 26, 14], [51, 27, -11], [66, 24, 12]];
      return `<div class="bn-crash" aria-hidden="true"><i class="lamp"></i><div class="crowd">${['ruti', 'dudu', 'grandma', 'yossi'].map(k => face(LOOKS[k], 'mad')).join('')}</div><i class="counter"></i>
        ${slips.map(([x, y, r]) => `<i class="slip" style="left:${x}%;bottom:${y}px;transform:rotate(${r}deg)"><u></u><u></u><u></u></i>`).join('')}
        <img alt="" class="p1" src="${look('patty-burnt')}"><img alt="" class="p2" src="${pic('top')}"><img alt="" class="p3" src="${pic('tomato')}"><span class="bn-smoke"><i></i><i></i><i></i></span></div>`;
    }
    function drawEnd() {
      const s = R.state(), c = s.shift, n = R.stars(), next = s.won && WEEK[WEEK.indexOf(c) + 1], num = v => v.toLocaleString('he-IL'), miss = s.goal - s.served;
      if (!end) { end = el('section'); end.id = 'bonend'; end.setAttribute('aria-label', 'סוף המשמרת'); document.body.append(end); }
      const top = Object.keys(s.made).reduce((a, k) => !a || s.made[k] > s.made[a] ? k : a, ''), count = s.made[top] || 0, dish = top || 'classic', name = SHORT[dish] || DISHES[dish].name, [old, now] = best_;
      const more = !c.goal ? (now > old ? 'שיא חדש!' : old ? 'השיא שלך: ' + num(old) : '') : !s.won ? `חסרו עוד ${miss === 1 ? 'מנה אחת' : miss + ' מנות'}` : n === 3 ? '' : s.last ? 'ניצלת ברגע האחרון! לעוד כוכב: לשמור על לב' : s.points >= c.stars[1] ? 'לשלושה כוכבים: בלי לאבד לב' : `לעוד כוכב: ${num(c.stars[n - 1])} נקודות`;
      end.classList.remove('tight', ...STEPS); end.classList.toggle('lost', !s.won);
      end.innerHTML = (s.won ? `<h2 tabindex="-1">${n === 3 ? 'משמרת מושלמת!' : 'המשמרת עברה!'}</h2>${rankUp ? `<p class="bn-rankup${calm ? '' : ' move'}" id="bn-rankup">עלית בדרגה: ${rankUp}!</p>` : ''}${star(n)}<p class="bn-sum"><b>${s.served}</b> ${s.served === 1 ? 'מנה הוגשה' : 'מנות הוגשו'}, <b>${num(s.points)}</b> נקודות<br><span class="bn-more">${more}</span>${binned ? `<small>אבישי ספר: ${binned === 1 ? 'אחת הלכה' : binned + ' הלכו'} לפח</small>` : ''}</p>`
        : `<p class="bn-sum"><b>${num(s.points)}</b> נקודות${more ? `<span class="bn-more"> · ${more}</span>` : ''}</p>`) + `<div class="bn-real"><div><p>${count > 2 ? `הכנת ${count} פעמים ${name}` : count === 2 ? `הכנת פעמיים ${name}` : count ? `הכנת ${name}` : name}</p><button type="button">רוצה אחד אמיתי?</button></div></div><div class="bn-go"></div>`;
      end.querySelector('.bn-real').prepend(burgerBox(dish, innerHeight < 720 ? 96 : 128)); end.querySelector('.bn-real button').onclick = () => order(MENU_ID[dish]);
      const go = end.querySelector('.bn-go'), put = (text, cls, f) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; go.append(b); };
      if (!s.won) {
        const letter = BonLetter.write({ served: s.served, t: s.t, ...facts, odd: oddest(facts.odd) });
        end.prepend(BonLetter.card(letter)); BonLetter.prepare(letter); fired();
      }
      if (next) put('הבאה: ' + next.name, 'main', () => { chosen = next.id; click('again'); });
      put('עוד פעם', next ? '' : 'main', () => { chosen = c.id; click('again'); }); if (!s.won) put('לשתף את המכתב', 'share', () => BonLetter.share(end)); put('למפה', '', () => click('mBon'));
      end.hidden = false; if (rankUp) end.querySelector('h2').setAttribute('aria-describedby', 'bn-rankup');
      if (rankUp) [1047, 1319, 1568].forEach((f, q) => setTimeout(() => S.bell(f, .12), 950 + q * 90));
      if (s.won) [523, 659, 784, 1047].slice(0, 1 + n).forEach((f, q) => setTimeout(() => S.bell(f, .16), 150 + q * 160)); else { S.tone(220, 50, .9, .3, 'sawtooth'); sizzle(1.4, .12); }
    }
    /* what was put most often where it was not in the dish at all, by its name */
    const oddest = odd => { const k = Object.keys(odd).reduce((a, q) => !a || odd[q] > odd[a] ? q : a, ''); return k ? ITEMS[k].full || ITEMS[k].name : ''; };
    /* the moment itself: over the end screen for two seconds, or until a tap */
    function fired() {
      const over = el('div', 'bn-fired' + (calm ? '' : ' move')); over.setAttribute('aria-hidden', 'true');
      over.innerHTML = `${crash()}<b>פוטרת!</b><img class="boss" alt="" src="${pic('boss-fired')}">`; over.onclick = () => over.remove(); end.append(over); setTimeout(() => over.remove(), 2000);
    }
    /* a lost shift on one screen: every step gives up a little more, and the letter stays. Also called when a card changes (bon-contest.js, bon-gift.js) */
    const STEPS = ['real-off', 'snug', 'small', 'tiny'];
    function fitEnd() {
      if (!end || end.hidden || !end.classList.contains('lost')) return;
      const over = () => end.scrollHeight > end.clientHeight + 1;
      end.classList.remove(...STEPS); for (const c of STEPS) { if (!over()) break; end.classList.add(c); }
    }
    window.BonFit = fitEnd; addEventListener('resize', fitEnd); document.fonts?.ready.then(fitEnd);
    /* the rest of the end screen, once it is known whether the drink card is there: the gift comes first, with no "almost" */
    function endRest() {
      const go = end.querySelector('.bn-go'), h = end.querySelector('h2');
      if (!end.classList.contains('gifted')) {
        const s = R.state(), a = s.last && s.won ? null : almostOf({ shift: s.shift, won: s.won, stars: R.stars(), hearts: s.hearts, served: s.served, points: s.points, old: best_[0] });
        if (a) {
          const p = el('p', 'bn-almost', a.text); p.id = 'bn-almost'; end.querySelector('.bn-sum').before(p);
          h.setAttribute('aria-describedby', (rankUp ? 'bn-rankup ' : '') + 'bn-almost');
          // for a star or a dish the line under the numbers says the same, so it goes; the record stays
          if (s.shift.goal) end.querySelector('.bn-more').remove();
          if (a.again) { const [next, again] = go.children; if (next && again && next.classList.contains('main')) { next.classList.remove('main'); again.classList.add('main'); go.prepend(again); } }
        }
        if (s.won && reviews.length) lastReview(go);
      }
      fitEnd(); h.focus({ preventScroll: true });
    }
    /* the last review of the game, if it fits without scrolling: first with smaller gaps, else not at all */
    function lastReview(go) {
      const box = el('div', 'bn-kept'), n = reviews.length - 1; box.append(reviewCard(reviews[n])); if (n) box.append(el('small', '', n === 1 ? 'ועוד ביקורת אחת כזאת' : `ועוד ${n} ביקורות כאלה`));
      end.querySelector('.bn-real').before(box);
      const fits = () => go.offsetTop + go.offsetHeight - end.querySelector('h2').offsetTop <= end.clientHeight - 16;
      if (!fits()) end.classList.add('tight');
      if (!fits()) { box.remove(); end.classList.remove('tight'); }
    }
    /* to this very dish on the ordering site (src/pages/Index.tsx reads ?dish) */
    function order(dish) {
      if (parent !== window) parent.postMessage({ type: 'habikta-game-close', order: 'bon', dish }, location.origin);
      else location.href = '/?dish=' + dish;
    }
    /* what is behind the map and the end screen: the walnut counter */
    function draw(mode) {
      if (mode === 'play') return;
      const { W, H } = A.view();
      g.fillStyle = '#2b1a0e'; g.fillRect(0, 0, W, H);
      for (let y = 0, i = 0; y < H; y += 58, i++) { g.fillStyle = i % 2 ? '#342011' : '#2f1c0f'; g.fillRect(0, y, W, 56); g.fillStyle = '#ffffff0d'; g.fillRect((i * 137) % W, y + 18, W * .4, 2); g.fillRect((i * 291 + 60) % W, y + 40, W * .3, 1); }
    }
    const DEMO = ['bot', 'aioli', 'leaf', 'tomato', 'onion', 'pickle', 'patty', 'top'];
    function burger(q, x, y, k, keys) {
      let up = 0;
      for (const key of keys) { const [add, px, py, w, h] = LAYERS[key], p = img(key); if (p.complete && p.naturalWidth) q.drawImage(p, x + px * k, y + (py - up) * k, w * k, h * k); up += add; }
    }
    /* the card in the games menu */
    function card(q) {
      q.fillStyle = '#2b1a0e'; q.fillRect(0, 0, 720, 300); q.fillStyle = '#342011'; for (let i = 0; i < 6; i += 2) q.fillRect(0, i * 52, 720, 50);
      q.fillStyle = '#d99a3d'; q.fillRect(0, 262, 720, 10); q.fillStyle = '#8a5520'; q.fillRect(0, 272, 720, 30);
      q.fillStyle = '#c9cdd1'; q.fillRect(0, 14, 720, 8);
      for (const [x, y, a] of [[440, 18, -.04], [545, 18, .05]]) { q.save(); q.translate(x, y); q.rotate(a); q.fillStyle = '#fff7e6'; q.fillRect(0, 0, 84, 120); q.fillStyle = '#1a0d02'; q.fillRect(12, 16, 60, 9); q.fillStyle = '#8a7a63'; for (let i = 0; i < 4; i++) q.fillRect(14, 40 + i * 18, 56 - i * 7, 6); q.restore(); }
      burger(q, 150, 270, 1.15, DEMO);
      const p = document.getElementById('logo'); if (p?.complete && p.naturalWidth) { q.save(); q.beginPath(); q.arc(352, 92, 58, 0, 7); q.fillStyle = '#080808'; q.fill(); q.clip(); q.drawImage(p, 294, 34, 116, 116); q.restore(); }
    }
    /* the end of a game: the stars and the best result stay on this phone */
    function result() {
      const s = R.state(), id = s.shift.id; let old = 0;
      rankUp = '';
      if (s.goal) { const was = myRank().at; mem.stars[id] = Math.max(starsOf(id), R.stars()); if (s.won) delete mem.lost[id]; else mem.lost[id] = Math.min(99, (mem.lost[id] | 0) + 1); save(); const now = myRank(); if (now.at > was) rankUp = now.name; }
      else try { old = +localStorage.getItem('habikta-best-bon') || 0; if (s.points > old) localStorage.setItem('habikta-best-bon', s.points); } catch {}
      best_ = [old, s.goal ? 0 : s.points]; window.BonContest?.finish(s);
      result_ = ['הגשת', s.served, `${s.served === 1 ? 'מנה אחת' : 'מנות'} · ${s.points.toLocaleString('he-IL')} נקודות`];
      return result_;
    }

    /* for the site's anonymous count (src/lib/gamePlays.ts): which shift this is, and how it went */
    function started() {
      const c = R.state().shift; let played = c.id in mem.stars; window.BonTouch?.start(() => { if (on) A.banned(); });
      if (window.BonContest?.start(c.id)) { const text = 'תחרות: אסור להשתמש ב-AI'; E.banner.textContent = text; E.banner.hidden = false; E.banner.classList.remove('rush'); anim(E.banner, 'show'); bannerT = 3.2; say(text); }
      if (!c.goal) try { played = !!localStorage.getItem('habikta-best-bon'); } catch {}
      return { shift: c.id, played };
    }
    function outcome() {
      const s = R.state(), result = !s.over ? 'left' : s.won ? 'passed' : 'failed';
      return { result, stars: result === 'passed' ? R.stars() : 0, served: s.served, signs: window.BonTouch?.signs() };
    }

    ['bot', 'aioli', 'leaf', 'tomato', 'onion', 'pickle', 'patty', 'ched', 'top'].forEach(img);
    return { begin, tick, draw, show, screen, card, result, started, outcome, refused, block, down() {}, up() {}, move() {}, score: () => (built ? R.state().served : 0), hint: 'הכפתור פותח את המשמרת הבאה שלך',
      info: () => ({ ...R.state(), next: R.nextFor(R.state().active) }), rules: R };
  };

  const CSS = `
#bon{position:fixed;inset:66px 0 0;max-width:480px;margin:auto;display:flex;flex-direction:column;padding:0 8px 8px;background:repeating-linear-gradient(#342011 0 56px,#2b1a0e 56px 58px);color:#fff7ec}
.bn-on #num{display:none}
#bon p,#bon ul,#bonmap h2,#bonend h2,#bonend p{margin:0;padding:0}
/* the hearts, the dishes and the score sit in the page's header, unless it announces that an order is ready */
.bn-on header:not(.ready) p,.bn-on header:not(.ready) #logo{visibility:hidden}
.bn-hud{display:flex;align-items:center;justify-content:space-between;height:28px;flex:none;gap:6px;font-size:15px;white-space:nowrap}
header:not(.ready)~#bon .bn-hud{position:fixed;top:14px;left:68px;right:68px;max-width:340px;margin:auto;height:48px}
header.ready~#bon{top:76px}
.bn-hearts{display:flex;gap:3px}
.bn-hearts i{width:20px;height:18px;background:#ff3b22;clip-path:path("M10 18C-4 8 0 0 5.5 0 8 0 9.5 1.500 10 3c.5-1.500 2-3 4.500-3C20 0 24 8 10 18z")}
.bn-hearts i.lost{background:#ffffff2e}
.bn-goal{background:#fff7e6;color:#1a0d02;font-weight:700;border-radius:9px;padding:1px 9px}
.bn-score b{font:400 20px/1 "Secular One",Heebo,sans-serif;color:#ffd23c;font-variant-numeric:tabular-nums}
/* the window of the truck: guests on top, their slips under the counter */
.bn-rail{position:relative;display:flex;gap:6px;align-items:flex-start;height:160px;flex:none;padding-top:8px;z-index:6;clip-path:inset(0 -8px -8px)}
.bn-rail::before{content:"";position:absolute;inset:1px -8px auto;height:9px;background:linear-gradient(#eef1f3,#8b9298);box-shadow:0 3px 6px #0008}
.bn-bon{position:relative;background:#fff7e6;color:#1a0d02;border-radius:3px 3px 0 0;box-shadow:0 6px 14px #0007;min-width:0}
.bn-bon::after{content:"";position:absolute;inset:100% 0 auto;height:7px;background:linear-gradient(135deg,#fff7e6 25%,transparent 26%) 0 0/10px 14px,linear-gradient(225deg,#fff7e6 25%,transparent 26%) 0 0/10px 14px}
.bn-bon.on{flex:1;height:145px;z-index:5;display:flex;flex-direction:column;padding:6px 8px 5px;gap:3px}
button.bn-bon{width:78px;flex:none;height:132px;display:flex;flex-direction:column;align-items:center;gap:1px;padding:5px 4px;font-size:13px;line-height:1.1;text-align:center}
.bn-bon.in{animation:bn-print .45s cubic-bezier(.3,1.35,.5,1)}
.bn-bon.hurry .bn-guest{animation:bn-hurry .4s linear infinite}
.bn-guest{position:relative;flex:none;width:50px;height:46px;border-radius:12px;background:#f0c987;overflow:hidden;display:block}
.bn-guest.wait{background:#f3a94a}.bn-guest.mad{background:#e8604c}
.bn-guest svg,.bn-guest img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.bn-guest img{object-fit:contain;object-position:50% 100%}
.bn-think,.bn-typing{display:none}
.bn-typing i{font-style:normal}
.bn-typing.move i{animation:bn-dot 1.200s infinite}.bn-typing.move i:nth-child(2){animation-delay:.2s}.bn-typing.move i:nth-child(3){animation-delay:.4s}
.bn-guest .bn-trio svg{width:62%;height:62%;inset:auto;bottom:0}
.bn-trio svg:nth-child(1){left:-6%}.bn-trio svg:nth-child(2){right:-6%}.bn-trio svg:nth-child(3){left:19%;bottom:-6%!important}
.bn-steam{animation:bn-steam 1s ease-in-out infinite}
.bn-head{display:flex;align-items:center;gap:7px;border-bottom:2px dashed #1a0d0255;padding-bottom:3px}
.bn-head b{display:block;font:400 18px/1.1 "Secular One",Heebo,sans-serif;text-wrap:balance}
.bn-who{font-size:13px;font-weight:700;line-height:1.35;overflow-wrap:anywhere}
.bn-head .bn-who{font-size:14px}
.bn-who i{font-style:normal;margin-inline-start:5px;border-radius:5px;padding:0 6px;white-space:nowrap;display:inline-block}
.bn-tag{background:#ffd88a}
.bn-change{background:#d8261c;color:#fff}
.bn-quote{flex:1;display:grid;align-content:center;font:400 19px/1.2 "Secular One",Heebo,sans-serif;text-align:center;text-wrap:balance}
.bn-usual{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:14px;font-weight:700;text-align:center;line-height:1.2}
.bn-usual button{background:#1a0d02;color:#fff7e6;border-radius:12px;padding:0 14px;font-size:15px;display:flex;align-items:center;gap:7px}
.bn-usual small{color:#ffcf70;font-weight:400;font-size:13px}
.bn-bon ul{list-style:none;flex:1;display:grid;grid-template-columns:1fr 1fr;align-content:start;column-gap:6px;font-size:14px;font-weight:700}
.bn-bon ul.long,.bn-bon.slim ul{font-size:13px}.bn-bon ul.long li{line-height:1.05;padding:0}.bn-bon .long{row-gap:0}.bn-bon.slim .bn-head b{font-size:17px;white-space:nowrap}.bn-bon.slim{padding-inline:6px}
.bn-bon li{display:flex;align-items:center;gap:4px;min-width:0;line-height:1.1;padding-block:1px}
.bn-bon li i{width:13px;height:13px;border:2px solid #6d5c45;border-radius:3px;flex:none}
.bn-bon li.ok{color:#2c7a28;font-weight:400}
.bn-bon li.ok i{border-color:#2c7a28;background:#2c7a28;position:relative}
.bn-bon li.ok i::after{content:"";position:absolute;left:2.500px;top:0;width:3px;height:6px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}
.bn-bon li.red:not(.ok){color:#c11c12}
.bn-bon li small{color:#6d5c45}
.bn-time{display:block;height:7px;border-radius:4px;background:#1a0d0222;overflow:hidden;flex:none;align-self:stretch;margin-top:auto}
.bn-time u{display:block;height:100%;transform-origin:100% 50%;background:#3f9b3a}
.bn-time u.wait{background:#e8890c}.bn-time u.mad{background:#d8261c}
button.bn-bon b{font-weight:700;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}
button.bn-bon em{position:absolute;top:-3px;inset-inline-start:-3px;background:#d8261c;color:#fff;font:700 12px/1.4 Heebo,sans-serif;padding:0 5px;border-radius:4px;transform:rotate(6deg)}
.bn-stage{position:relative;flex:1;min-height:0;margin-top:2px}
.bn-lid{position:absolute;left:9%;right:9%;bottom:28px;height:min(86%,330px);background:radial-gradient(#0000 60%,#0002),linear-gradient(#e2b777,#b98448);border:2px solid #8a5a2b;border-bottom:0;border-radius:14px 14px 2px 2px;transform:perspective(500px) rotateX(12deg);transform-origin:50% 100%;box-shadow:0 -2px 16px #0007;display:flex;justify-content:space-between;align-items:flex-start;padding:8px 11px;overflow:hidden}
.bn-lid::after{content:"";position:absolute;inset:6px;border:2px dashed #7a4a1f66;border-radius:9px}
.bn-lid img{width:34px;height:34px;border-radius:50%}
.bn-lid span{font:400 17px/2 "Secular One",Heebo,sans-serif;color:#5a3312}
.bn-tray{position:absolute;left:3%;right:3%;bottom:2px;height:40px;border-radius:44% 44% 12px 12px/34% 34% 12px 12px;background:linear-gradient(#8a5a2b,#c99152 45%,#dcab6b);box-shadow:0 5px 10px #0008}
.bn-front{position:absolute;left:3%;right:3%;bottom:0;height:12px;border-radius:2px 2px 12px 12px;background:linear-gradient(#f0c88a,#a9713a);border-top:2px solid #ffe0ae;z-index:3}
.bn-stack{position:absolute;left:50%;bottom:14px;width:0;height:0;z-index:2}
.bn-stack img{position:absolute;max-width:none;transition:top .18s ease-out}
.bn-stack img.bn-fall{animation:bn-fall .3s cubic-bezier(.45,0,.7,1.450)}
.bn-side{position:absolute;bottom:8px;z-index:4;opacity:.28;filter:grayscale(1);transition:opacity .2s}
.bn-side.got{opacity:1;filter:drop-shadow(0 4px 5px #0008);animation:bn-pop .3s cubic-bezier(.3,1.600,.5,1)}
.bn-fries{right:1%;width:calc(var(--k)*150px)}
.bn-drink{left:1%;width:calc(var(--k)*170px)}
.bn-hand{position:absolute;z-index:6;opacity:0;pointer-events:none}
.bn-hand.go{animation:bn-hand .45s ease-out}
.bn-note{position:absolute;inset:auto 0 34%;z-index:10;text-align:center;font:400 22px/1.2 "Secular One",Heebo,sans-serif;color:#ffd23c;text-shadow:0 0 6px #000,0 2px 3px #000,0 0 3px #000,0 0 10px #000;opacity:0;pointer-events:none;white-space:pre}
.bn-note.good{color:#8dff7a;font-size:27px;bottom:52%}
.bn-note.show{animation:bn-note 1.2s ease-out}
.bn-bubble{position:absolute;top:6px;z-index:9;max-width:min(270px,78%);display:flex;align-items:center;gap:7px;background:#fff;color:#1a0d02;font-weight:700;font-size:16px;line-height:1.2;padding:7px 12px!important;border-radius:16px;box-shadow:0 4px 12px #0008;pointer-events:none}
.bn-bubble::before{content:"";position:absolute;top:-8px;left:calc(var(--tip) - 8px);border:8px solid transparent;border-top:0;border-bottom-color:#fff}
.bn-bubble.gone::before{display:none}
.bn-bubble.mad{background:#ffe0d9}.bn-bubble.mad::before{border-bottom-color:#ffe0d9}
.bn-bubble.gone.happy{background:#e6ffd9}
.bn-bubble span:first-child:not(:last-child){position:relative;width:46px;height:44px;flex:none;margin-block:-4px}
.bn-bubble svg,.bn-bubble img{width:46px;height:46px}
.bn-bubble .bn-trio svg{position:absolute;width:30px;height:30px;bottom:0}
.bn-bubble.pop{animation:bn-pop .25s cubic-bezier(.3,1.600,.5,1)}
.bn-coach{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:8;background:#ffd23c;color:#1a0d02;font:400 19px/1.2 "Secular One",Heebo,sans-serif;padding:6px 16px!important;border-radius:14px;white-space:nowrap;box-shadow:0 4px 10px #0007;pointer-events:none}
.bn-power{position:absolute;right:0;top:min(44px,calc(100% - 68px));z-index:7;width:64px;height:64px;padding:3px;border-radius:50%;background:#ffd23c;color:#1a0d02;border:3px solid #fff7ec;box-shadow:0 4px 12px #0009;font:700 10.500px/1.05 Heebo,sans-serif;display:grid;place-items:center;align-content:center}
.bn-power svg{width:32px;height:32px}
.bn-power.hands,.bn-power.freeze{animation:bn-call 1s ease-in-out infinite}
.bn-power.freeze{background:#c7ecff}
.bn-power.run{animation:none;opacity:.75}
.bn-power.pips{background:#1a0d02cc;color:#ffd23c;border-color:#ffd23c66;width:58px;height:58px;font-size:12px;cursor:default}
.bn-power i{font-style:normal;font-size:13px;letter-spacing:1px}
.bn-out{position:absolute;inset:0;z-index:7;pointer-events:none;animation:bn-away 1.100s ease-in forwards}
.bn-cover{position:absolute;left:11%;right:11%;bottom:8px;background:linear-gradient(#e2b777,#b98448);border:2px solid #8a5a2b;box-shadow:0 8px 18px #0009;border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;transform-origin:50% 0;animation:bn-close .55s ease-in both;z-index:40;overflow:hidden}
.bn-cover img{width:min(72px,55%);border-radius:50%}
/* the grill */
.bn-grill{position:relative;flex:none;display:flex;gap:5px;height:84px;margin-top:4px;padding:6px;border-radius:12px;background:linear-gradient(100deg,#fff0 30%,#ffffff1c 42%,#fff0 55%),linear-gradient(#43474b,#25282b);background-size:cover;border:2px solid #6d747b;box-shadow:inset 0 0 18px #000a,0 0 14px #ff6a1f33;z-index:5}
.bn-grill .bn-raw{width:60px;flex:none}
.bn-raw[data-k=smash] .bn-face img{inset:auto;width:27px;height:27px;top:calc(50% - 14px);left:2px}
.bn-raw[data-k=smash] .bn-face img+img{left:auto;right:2px}
.bn-slot{position:relative;flex:1;min-width:56px;border-radius:10px;padding:0;background:#0003;box-shadow:inset 0 0 0 1.500px #ffffff2b;touch-action:none}
.bn-slot:not(.patty):not(.smash)::before{content:"";position:absolute;inset:0;margin:auto;width:38px;height:12px;border-radius:50%;border:2px dashed #ffffff3d}
.bn-slot>*{pointer-events:none}
.ring{position:absolute;inset:3px 0 0;margin:0 auto;height:66px;width:66px;overflow:visible;visibility:hidden}
.bn-slot.s1 .ring,.bn-slot.s2 .ring{visibility:visible}
.bn-slot.burnt .ring{visibility:hidden}
.ring circle{fill:none;stroke-width:7;stroke:#ffffff30;transform:rotate(150deg);transform-origin:50% 50%}
.ring .g{stroke:#53c944}.ring .r{stroke:#e0402c}
.ring .n{stroke:#fff;stroke-width:5;stroke-linecap:round;transform-origin:32px 32px;filter:drop-shadow(0 0 2px #000)}
.bn-meat{position:absolute;inset:0;display:none}
.bn-slot.patty .bn-meat,.bn-slot.smash .bn-meat{display:block}
.bn-meat .m{position:absolute;left:50%;top:24px;width:66px;height:23.500px;margin-left:-33px;filter:drop-shadow(0 3px 2px #0009)}
.bn-slot.patty .m+.m{display:none}
.bn-slot.smash .m{width:56px;height:12.500px;top:23px;margin-left:-28px;transform:translate(6px)}
.bn-slot.smash .m+.m{transform:translate(-6px,11px)}
.bn-slot.thick .m:not(.ball){height:19px;margin-top:-4px}
.m img{position:absolute;inset:0;width:100%;height:100%;opacity:0}
.m .c{opacity:1}.m .o{display:none}
/* two meat balls side by side, the press over the one that is next */
.bn-slot.s0 .m,.bn-slot.s0 .m+.m{width:50%;max-width:56px;height:14px;top:auto;bottom:22px;left:50%;margin:0;transform:none}
.bn-slot.s0 .m+.m{left:max(0%,calc(50% - 56px))}
.m.ball{filter:none}
.m.ball img{display:none}
.m.ball .o{display:block;opacity:1;inset:auto;width:32px;height:32px;left:calc(50% - 16px);bottom:-2px;filter:drop-shadow(0 3px 2px #000a)}
.bn-slot.late .m.ball .o{filter:brightness(.62) saturate(.7) drop-shadow(0 3px 2px #000a)}
.bn-press{position:absolute;width:52px;height:46px;bottom:52px;left:50%;margin-left:-26px;transform:translateX(calc((1 - 2*var(--ball,0))*min(25cqw,28px)));display:none;transition:transform .12s;filter:drop-shadow(0 4px 3px #0008);z-index:3}
.bn-slot{container-type:size}
.bn-slot.s0 .bn-press{display:block;animation:bn-hover 1s ease-in-out infinite}
.bn-press svg,.bn-press img{width:100%;height:100%;object-fit:contain;object-position:50% 100%;display:block}
.bn-slot.hit0 .m:first-child,.bn-slot.hit1 .m+.m{animation:bn-squash .28s ease-out}
.bn-slot.hit0 .bn-press,.bn-slot.hit1 .bn-press{display:block;transition:none;animation:bn-slam .28s ease-in}
.bn-slot.hit0 .bn-press{transform:translateX(min(25cqw,28px))}.bn-slot.hit1 .bn-press{transform:translateX(max(-25cqw,-28px))}
.bn-slot b{position:absolute;inset:auto 2px 3px;font:700 13px/1.3 Heebo,sans-serif;border-radius:7px;background:#53c944;color:#0c2a08;text-align:center;white-space:nowrap;margin:auto;width:fit-content;padding:0 7px}
.bn-slot b:empty{display:none}
.bn-slot.late b{background:#ffb52e;color:#2b1400}
.bn-slot.s0 b{background:#fff7ec;color:#1a0d02;bottom:2px}
.bn-slot.burnt b{background:#1a0d02;color:#fff}
.bn-slot.ready:not(.s0) b{animation:bn-call .8s ease-in-out infinite}
.bn-slot.hint{outline:4px solid #fff7ec;animation:bn-ring .9s ease-in-out infinite}
.bn-meat.land{animation:bn-land .22s ease-in}
.bn-meat.flip{animation:bn-flip .34s ease-out}
.bn-smoke{position:absolute;left:50%;top:14px;display:none}
.burnt .bn-smoke,.bn-crash .bn-smoke{display:block}
.bn-smoke i{position:absolute;width:20px;height:20px;border-radius:50%;background:radial-gradient(#d8d8d8e0,#aaa0 70%);animation:bn-smoke 1.500s ease-out infinite}
.bn-smoke i:nth-child(2){left:-16px;animation-delay:.5s}.bn-smoke i:nth-child(3){left:-26px;animation-delay:1s}
.bn-fly{position:absolute;width:80px;z-index:12;pointer-events:none;animation:bn-fly .33s ease-in forwards}
.thud{animation:bn-thud .2s linear}
/* the trays: six in a row, so that all of them are three rows */
.bn-trays{flex:none;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(var(--rows,2),64px);gap:4px;background:#120c09;border-radius:14px;padding:5px;margin-top:5px;border-top:3px solid #d99a3d}
.bn-item{position:relative;display:grid;grid-template-rows:minmax(0,1fr) auto;place-items:center;padding:2px 1px 3px;border-radius:11px;background:linear-gradient(#f7e2bd,#e6bd80);color:#1a0d02;min-height:56px;box-shadow:0 3px 0 #7d5324;touch-action:none}
.bn-item:active{transform:translateY(2px);box-shadow:0 1px 0 #7d5324}
.bn-item.off{visibility:hidden}
.bn-face{position:relative;display:grid;place-items:center;width:100%;height:100%;min-height:0;pointer-events:none}
.bn-face img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.bn-name{font:700 11.5px/1 Heebo,sans-serif;text-align:center;text-wrap:balance;pointer-events:none}
.bn-bottle{position:absolute;bottom:2px;width:20px;height:calc(100% - 13px);border-radius:7px 7px 5px 5px;background:var(--sauce);box-shadow:inset -4px 0 0 #0002,inset 3px 0 0 #fff5,0 0 0 1.500px #0005}
.bn-bottle::before{content:"";position:absolute;left:4.500px;top:-9px;width:11px;height:9px;background:#1c1714;clip-path:polygon(35% 0,65% 0,75% 55%,100% 55%,100% 100%,0 100%,0 55%,25% 55%)}
.bn-bottle i{position:absolute;left:0;right:0;top:36%;height:30%;background:#fff7ec;border-block:2px solid #ff8a1f}
.bn-item.squeeze .bn-bottle{animation:bn-squeeze .3s ease-out}
.bn-item.hint{outline:4px solid #fff7ec;outline-offset:0;z-index:2;animation:bn-hint .9s ease-in-out infinite}
.bn-item.new::after{content:"חדש";position:absolute;top:-6px;inset-inline-start:-3px;background:#d8261c;color:#fff;font:700 11px/1.3 Heebo,sans-serif;padding:0 5px;border-radius:6px;z-index:2}
.back{animation:bn-shake .35s}
.bn-ghost{position:fixed;width:74px;height:60px;margin:-60px 0 0 -37px;z-index:20}
.bn-ghost .bn-bottle{height:48px}
.shake{animation:bn-shake .35s}
.bn-banner{position:absolute;inset:auto 6px 14%;z-index:11;text-align:center;background:#ffd23c;color:#1a0d02;font:400 20px/1.2 "Secular One",Heebo,sans-serif;padding:9px 12px!important;border-radius:14px;box-shadow:0 6px 16px #0008;pointer-events:none}
.bn-banner.rush{background:#d8261c;color:#fff}
.bn-banner.show{animation:bn-banner .35s cubic-bezier(.3,1.600,.5,1)}
#bon.rush{box-shadow:inset 0 0 0 4px #d8261c}
#bon.cold{box-shadow:inset 0 0 0 5px #9adcff,inset 0 0 60px #9adcff88}
#bon.red{animation:bn-red .6s}
.bn-reviews{position:absolute;top:6px;left:4px;right:70px;z-index:10;display:flex;justify-content:center;pointer-events:none}
.bn-reviews.pop{animation:bn-pop .25s cubic-bezier(.3,1.600,.5,1)}
.bn-review{display:flex;align-items:center;gap:9px;max-width:320px;background:#fff;color:#1a0d02;border-radius:14px;padding:8px 11px;box-shadow:0 4px 14px #000a;text-align:start}
.bn-review .bn-mug{position:relative;width:50px;height:50px;flex:none;border-radius:50%;background:#e8604c;overflow:hidden}
.bn-mug>img,.bn-mug>svg{width:100%;height:100%;object-fit:contain}
.bn-mug .bn-trio svg{position:absolute;width:32px;height:32px;bottom:0}
.bn-review p{font-weight:700;font-size:15px;line-height:1.25}
.bn-review p:first-child{display:flex;align-items:baseline;gap:8px;font-size:13px;color:#5b4a34}
.bn-one{color:#e8890c;font-size:16px;letter-spacing:1px;direction:ltr}
.bn-stage.reviewing .bn-note{bottom:6%}
/* the boss looks in from the side, over the corner of the box */
.bn-boss{position:absolute;left:-8px;bottom:0;z-index:8;display:flex;direction:ltr;align-items:center;pointer-events:none}
.bn-boss[hidden],.bn-reviews[hidden]{display:none}
.bn-boss figure{margin:0;width:92px;display:flex;flex-direction:column;align-items:center}
.bn-boss img{width:100%;height:92px;object-fit:contain;filter:drop-shadow(0 4px 6px #000a)}
.bn-boss figcaption{direction:rtl;margin-top:-6px;position:relative;background:#d8261c;color:#fff;font:700 11.500px/1.5 Heebo,sans-serif;padding:0 7px;border-radius:6px;white-space:nowrap}
.bn-boss p{direction:rtl;position:relative;max-width:170px;margin-inline:2px 0!important;background:#fff;color:#1a0d02;font:400 18px/1.2 "Secular One",Heebo,sans-serif;text-align:center;text-wrap:balance;padding:7px 11px!important;border-radius:14px;box-shadow:0 4px 10px #0008}
.bn-boss p::before{content:"";position:absolute;left:-7px;top:50%;margin-top:-7px;border:7px solid transparent;border-left:0;border-right-color:#fff}
.bn-boss.face p,.bn-boss.face figcaption{display:none}.bn-boss.face figure{width:74px}.bn-boss.face img{height:74px}
.bn-boss.hot figure{width:118px}.bn-boss.hot img{height:118px}
.bn-boss.hot p{background:#d8261c;color:#fff;font-size:21px}.bn-boss.hot p::before{border-right-color:#d8261c}
/* a good word: the same picture without its steam, on a quiet cream bubble */
.bn-boss.nice figure{width:100px}.bn-boss.nice img{height:128px}
.bn-boss.nice figcaption{background:#2c7a28}
.bn-boss.nice p{background:#fff7e6;font-size:17px}.bn-boss.nice p::before{border-right-color:#fff7e6}
/* the cut-outs: one height, so that his head is one size; the width is the picture's own, and no hand is cut by the screen */
.bn-boss.cut{left:0}.bn-boss.cut figure{width:auto}.bn-boss.cut img{width:auto;height:128px}
.bn-boss.move{animation:bn-peek .25s cubic-bezier(.3,1.500,.5,1)}
.bn-boss.hot.move{animation:bn-peek .25s cubic-bezier(.3,1.500,.5,1),bn-shake .35s .25s 2}
/* a short screen with a review up: the boss ducks under it */
@media (max-height:740px){.bn-stage.reviewing .bn-boss{left:2px}.bn-stage.reviewing .bn-boss figure{width:62px}.bn-stage.reviewing .bn-boss img{height:60px}.bn-stage.reviewing .bn-boss p{font-size:15px;max-width:230px;padding:4px 9px!important}.bn-stage.reviewing .bn-boss.cut figure{width:auto}.bn-stage.reviewing .bn-boss.cut img{height:76px}}
.bn-say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (max-height:740px){.bn-trays{grid-template-rows:repeat(var(--rows,2),56px);gap:3px;padding:4px}.bn-grill{height:78px;padding:5px}.ring{height:62px;width:62px}.bn-meat .m{top:22px}.bn-slot.smash .m{top:21px}}
@media (max-width:365px){#bon{padding-inline:4px}.bn-trays{gap:2px;padding-inline:2px}.bn-name{font-size:10.500px}.bn-grill .bn-raw{width:56px}}
/* the last chance: first the words over the box, then the seconds in its corner */
.bn-last{position:absolute;inset:4px 10px auto;z-index:12;display:flex;flex-direction:column;align-items:center;gap:2px;background:#d8261c;color:#fff;border:3px solid #ffd23c;border-radius:16px;padding:7px 10px;text-align:center;box-shadow:0 8px 22px #000b;pointer-events:none}
.bn-last[hidden]{display:none}
.bn-last b{font:400 25px/1.1 "Secular One",Heebo,sans-serif;color:#ffd23c}
.bn-last span{font-weight:700;font-size:16px;line-height:1.2}
.bn-last.move{animation:bn-pop .3s cubic-bezier(.3,1.600,.5,1)}
.bn-last.count{inset:4px auto auto 2px;width:74px;padding:3px 2px 5px;gap:0}
.bn-last.count b{font-size:46px;line-height:1;color:#fff;font-variant-numeric:tabular-nums}.bn-last.count span{font-size:12.500px}
.bn-last.hot b{color:#ffd23c}
.bn-last.tick b{animation:bn-call .3s}
#bon.last .bn-time{visibility:hidden}
@media (max-height:740px){.bn-boss.count{left:2px}.bn-boss.count figure{width:58px}.bn-boss.count img{height:56px}.bn-boss.count p{font-size:16px;max-width:200px;padding:5px 9px!important}}
.bn-boss.count.cut figure{width:auto}.bn-boss.count.cut img{height:112px}
/* a short screen has less room under the clock: the foot of the apron goes behind his name, and his head stays large */
@media (max-height:740px){.bn-boss.count.cut img{width:72px;height:70px;object-fit:cover;object-position:50% 0}}
/* the soldiers' order: the dishes of it as a row of marks, what is left out on one line, and the word to who waits */
.bn-pips{display:flex;gap:2px;height:6px;flex:none}
.bn-pips i{flex:1;border-radius:3px;background:#1a0d022e}
.bn-pips i.ok{background:#3f9b3a}.bn-pips i.at{background:#ff8a1f}
.bn-note.good.low{bottom:12%}
/* the closing box passes behind the slips: the next dish and the button are read at once */
#bon.big .bn-out{z-index:5}
.bn-bon.order .bn-head{border-bottom:0;padding-bottom:0}
.bn-bon.order .bn-tag.no{margin:0}
.bn-bon li.no{grid-column:1/-1;display:block;color:#c11c12;line-height:1.1}
.bn-head .bn-who.two{font-size:12px;white-space:nowrap}.bn-who.two i{padding:0 4px;margin-inline-start:3px}
.bn-asks{display:flex;flex-direction:column;flex:none;width:78px}
.bn-asks button.bn-bon::after{display:none}
.bn-tell{width:78px;height:46px;flex:none;padding:0 3px;border-radius:0 0 12px 12px;background:#ffd23c;color:#1a0d02;font-weight:700;font-size:14px;line-height:1.1;box-shadow:0 5px 10px #0008;animation:bn-call 1s ease-in-out infinite;z-index:2}
.bn-asks button.bn-bon{height:92px}.bn-asks button.bn-bon b{-webkit-line-clamp:1}
@media (max-height:740px){#bon.big .bn-rail{height:172px}#bon.big .bn-bon.on{height:157px;padding-block:5px 4px;gap:2px}#bon.big .bn-bon.on .bn-guest{height:40px}.bn-asks button.bn-bon{height:92px}.bn-asks .bn-guest{height:36px}}
/* a tall phone: the guests stand in the window itself, over their slips */
@media (min-height:741px){
.bn-rail{height:236px;padding-top:86px}
.bn-rail::before{inset:0 -8px auto;height:82px;background:linear-gradient(#0000 74px,#eef1f3 74px,#8b9298) 0 0/100% 82px no-repeat,radial-gradient(circle at 12px 14px,#e9471f 11px,#0000 11.500px) 0 0/48px 26px repeat-x,radial-gradient(circle at 36px 14px,#fff7ec 11px,#0000 11.500px) 0 0/48px 26px repeat-x,linear-gradient(90deg,#e9471f 50%,#fff7ec 50%) 0 0/48px 14px repeat-x,linear-gradient(#f7b267 14px,#f79d65 40px,#8a9a5b 60px,#5f7a3a)}
#bon.carnival .bn-rail::before{background:radial-gradient(circle at 8px 33px,#ffd23c 3.500px,#ffd23c55 5px,#0000 7px) 0 0/64px 82px repeat-x,radial-gradient(circle at 24px 36px,#ff4fa0 3.500px,#ff4fa055 5px,#0000 7px) 0 0/64px 82px repeat-x,radial-gradient(circle at 40px 36px,#4fd8ff 3.500px,#4fd8ff55 5px,#0000 7px) 0 0/64px 82px repeat-x,radial-gradient(circle at 56px 33px,#8dff7a 3.500px,#8dff7a55 5px,#0000 7px) 0 0/64px 82px repeat-x,linear-gradient(#0000 29px,#2b1a0e 29px 31px,#0000 31px),linear-gradient(#0000 74px,#eef1f3 74px,#8b9298) 0 0/100% 82px no-repeat,radial-gradient(circle at 12px 14px,#e9471f 11px,#0000 11.500px) 0 0/48px 26px repeat-x,radial-gradient(circle at 36px 14px,#fff7ec 11px,#0000 11.500px) 0 0/48px 26px repeat-x,linear-gradient(90deg,#e9471f 50%,#fff7ec 50%) 0 0/48px 14px repeat-x,linear-gradient(#4a2a6a 14px,#7a3f7a 40px,#8a9a5b 60px,#5f7a3a)}
.bn-guest{position:absolute;bottom:calc(100% + 3px);left:0;right:0;margin:auto;width:72px;height:66px;background:none!important;overflow:visible}
.bn-bon.on .bn-guest{right:10px;left:auto;width:84px;height:76px}
.bn-bon.on .bn-think{position:absolute;bottom:calc(100% + 30px);right:98px;width:66px;height:50px;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:50%/52%;box-shadow:-13px 5px 0 -8px #fff,12px 6px 0 -9px #fff,0 3px 7px #0004;animation:bn-dream 2.4s ease-in-out infinite}
.bn-think::before,.bn-think::after{content:"";position:absolute;background:#fff;border-radius:50%}
.bn-think::before{width:9px;height:9px;right:-5px;bottom:-4px}.bn-think::after{width:5px;height:5px;right:-10px;bottom:-9px}
@keyframes bn-dream{50%{transform:translateY(-3px)}}
.bn-bon.on .bn-typing{display:block;position:absolute;bottom:calc(100% + 34px);right:94px;background:#fff;color:#1a0d02;font:700 12.500px/1.4 Heebo,sans-serif;white-space:nowrap;padding:2px 9px;border-radius:12px;box-shadow:0 3px 7px #0004}
.bn-typing::after{content:"";position:absolute;right:-5px;bottom:3px;border:6px solid transparent;border-right:0;border-left-color:#fff}
.bn-guest .bn-trio svg{width:52px;height:52px}
.bn-guest .bn-trio{position:absolute;inset:0 -8px}
.bn-bon.hurry .bn-guest{animation:bn-tap .35s ease-in-out infinite}
button.bn-bon{height:104px;padding-top:9px;gap:3px;font-size:14px}
.bn-bon .bn-who{font-size:14px}
.bn-quote{font-size:21px}
.bn-bon ul{font-size:15px}
.bn-bon.slim ul{font-size:14px}.bn-bon ul.long{font-size:13px}
.bn-asks button.bn-bon{height:72px;padding-top:6px;gap:1px}#bon.big .bn-rail{height:244px}#bon.big .bn-bon.on{height:153px}
}
/* the map of the shifts */
.bn-map #hint,.bn-end #end,.bn-end footer{display:none!important}
#bonmap{position:fixed;inset:72px 0 92px;max-width:480px;margin:auto;padding:4px 14px 0;display:flex;flex-direction:column;gap:8px;text-align:center}
#bonmap h2{font:400 27px/1.1 "Secular One",Heebo,sans-serif}
.bn-door{display:none}
#bonmap .bn-hook{flex:none;font-size:16px;line-height:1.2;font-weight:700;margin:-4px 0 0;white-space:nowrap}
.bn-rank{flex:none;display:grid;gap:3px;font-size:14px;line-height:1.2}
.bn-rank p{margin:0;display:flex;justify-content:space-between;align-items:baseline;gap:8px;white-space:nowrap}
.bn-rank p:only-child{justify-content:center}
.bn-rank b{font:400 17px/1.1 "Secular One",Heebo,sans-serif;color:#ffd23c}
.bn-rank span{color:#e8d6bd}
.bn-rank i{display:block;height:5px;border-radius:3px;background:#ffffff26;overflow:hidden}
.bn-rank u{display:block;height:100%;background:#ff8a1f}
.bn-week{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(4,minmax(0,1fr)) minmax(0,.72fr);gap:8px;max-height:640px}
.bn-shift{position:relative;min-height:44px;background:#fff7e6;color:#1a0d02;border-radius:4px 4px 14px 14px;padding:4px 6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-top:7px solid #c9cdd1;line-height:1.2}
.bn-shift b{font:400 20px/1.1 "Secular One",Heebo,sans-serif}
.bn-shift span{font-size:14px;color:#5b4a34}
.bn-shift i{display:block;height:24px}
.bn-shift.now{background:#ffd23c;border-top-color:#ff8a1f}.bn-shift.now span{color:#3a2408}
.bn-shift:disabled{background:#6b5a48;color:#f1e4d0;border-top-color:#584a3c;cursor:default}
.bn-shift:disabled span{color:#e0d0b8}
.bn-shift.free{grid-column:span 2;background:#d8261c;color:#fff;border-top-color:#ffd23c;border-radius:14px}
.bn-shift.free span{color:#ffe6d6}
.bn-shift.hard{background:linear-gradient(#7c1710,#4a0b08);color:#ffd98a;border:2px solid #d9a42e;border-top-width:7px}
.bn-shift.hard span{color:#ffe9c2}
.bn-shift.hard.now{box-shadow:0 0 0 3px #ffd23c,0 0 14px #ffb52e}
.bn-shift.hard:disabled{background:#4b302a;color:#e3cda6;border-color:#8d713c}
.bn-shift.hard:disabled span{color:#d3bfa0}
.bn-flame{position:absolute;top:3px;left:4px;width:17px;height:17px}
.bn-shift:disabled .bn-flame{opacity:.55}
/* shorter phones: five rows without scrolling, the names and what is under them on one line */
@media (max-height:759px){#bonmap{gap:6px}#bonmap h2{font-size:23px}.bn-week{gap:6px}.bn-shift{gap:0;padding:2px 3px;border-top-width:5px}.bn-shift.hard{border-top-width:5px}.bn-shift b{font-size:18px}.bn-shift span{font-size:12.500px}.bn-shift i{height:20px}.bn-stars svg{width:20px;height:20px}.bn-shift .bn-lock{width:18px;height:18px}.bn-flame{width:14px;height:14px}}
@media (max-width:400px){.bn-shift.hard span{font-size:11.500px}}
@media (max-width:374px){#bonmap{padding-inline:10px}.bn-shift span{font-size:11.500px}}
.bn-stars svg{width:24px;height:24px;fill:#0000;stroke:#8a7556;stroke-width:1.600;stroke-linejoin:round}
.bn-stars svg.on{fill:#ff8a1f;stroke:#8a3d00}
.bn-shift .bn-lock{width:22px;height:22px}
@media (min-height:760px){.bn-door{display:flex;justify-content:center;gap:4px;height:92px;flex:none;border-radius:16px 16px 0 0;background:repeating-linear-gradient(90deg,#e9471f 0 26px,#fff7ec 26px 52px) 50% 0/100% 16px no-repeat,linear-gradient(#f7b267,#8a9a5b);border-bottom:9px solid #c9cdd1;align-items:flex-end}.bn-door svg,.bn-door img{width:74px;height:74px}}
/* how it went */
#bonend{position:fixed;inset:70px 0 0;max-width:420px;margin:auto;padding:2px 16px 14px;display:flex;flex-direction:column;justify-content:center;gap:10px;text-align:center;overflow-y:auto}
#bonend h2{font:400 clamp(34px,10vw,46px)/1.05 "Secular One",Heebo,sans-serif;color:#ffd23c;outline:0}
#bonend>.bn-stars svg{width:62px;height:62px;stroke:#fff7ec88;stroke-width:1}
#bonend>.bn-stars svg.on{stroke:#ffd23c;animation:bn-pop .4s cubic-bezier(.3,1.600,.5,1) backwards}
#bonend>.bn-stars svg:nth-child(2){animation-delay:.18s;margin:0 4px -4px}#bonend>.bn-stars svg:nth-child(3){animation-delay:.36s}
#bonend .bn-rankup{align-self:center;background:#ffd23c;color:#1a0d02;font:400 21px/1.2 "Secular One",Heebo,sans-serif;padding:5px 16px;border-radius:16px;box-shadow:0 0 18px #ffd23c88;text-wrap:balance}
.bn-rankup.move{animation:bn-pop .5s .6s cubic-bezier(.3,1.600,.5,1) backwards}
#bonend .bn-almost{font:400 20px/1.25 "Secular One",Heebo,sans-serif;color:#8dff7a;text-wrap:balance}
.bn-sum{font-size:18px;line-height:1.4}.bn-sum b{font:400 23px/1 "Secular One",Heebo,sans-serif;color:#ffd23c}
.bn-sum small{display:block;font-size:15px;color:#ffb8a8}
.bn-kept{display:flex;flex-direction:column;align-items:center;gap:3px;flex:none}
.bn-kept small{font-size:14px;color:#e8d6bd}
#bonend.tight{gap:7px}#bonend.tight .bn-review{padding-block:5px}
/* a lost shift: the letter, and what is given up on a short screen (fitEnd) */
#bonend.lost{justify-content:safe center}#bonend.lost .bn-sum{font-size:17px}#bonend.lost .bn-sum span{text-wrap:nowrap}
.bn-go .share{flex:2 1 50%;background:#fff7e6;color:#1a0d02;font-weight:700}.lost .bn-go button:last-child{flex:1 1 25%}
#bonend.real-off .bn-real{display:none}
#bonend.snug{gap:7px;padding-bottom:10px}#bonend.snug .main{min-height:52px}#bonend.snug .bn-go{gap:7px}#bonend.snug .bn-almost{font-size:18px}
/* the moment of the firing */
.bn-fired{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#7c1710;overflow:hidden}
.bn-fired .bn-crash{position:absolute;inset:0;height:auto;border-radius:0;opacity:.75}.bn-fired .all{object-position:100% 50%}
.bn-fired::after{content:"";position:absolute;inset:0;background:radial-gradient(circle,#0000 30%,#4a0b08 95%)}
.bn-fired b{position:relative;z-index:2;margin-bottom:46vh;font:400 clamp(72px,24vw,112px)/1 "Secular One",Heebo,sans-serif;color:#ffd23c;-webkit-text-stroke:10px #1a0d02;paint-order:stroke fill}
.bn-fired .boss{position:absolute;z-index:1;bottom:-2px;width:min(100vw,60vh,520px);filter:drop-shadow(0 10px 18px #000b)}
.bn-fired.move{animation:bn-shake .4s 2}.bn-fired.move b{animation:bn-pop .35s cubic-bezier(.3,1.600,.5,1) backwards}.bn-fired.move .boss{animation:bn-pop .4s .12s cubic-bezier(.3,1.600,.5,1) backwards}
.bn-real{background:#fff7e6;color:#1a0d02;border-radius:20px;padding:10px 12px;display:flex;align-items:center;justify-content:center;gap:12px}
.bn-real>div:last-child{flex:1;display:grid;gap:8px}
.bn-real p{font:400 19px/1.15 "Secular One",Heebo,sans-serif;text-wrap:balance}
.bn-real button{background:#d8261c;color:#fff;font-weight:700;font-size:17px;border-radius:14px;padding:0 10px;min-height:48px}
.bn-dish{position:relative;flex:none}.bn-dish img{position:absolute;max-width:none}
.bn-go{display:flex;flex-wrap:wrap;gap:8px}
.bn-go button{flex:1 1 40%;background:#ffffff26;border-radius:16px;min-height:50px;font-size:17px;padding:0 8px}
.bn-go .main{flex-basis:100%;background:var(--fire);color:#1a0d02;font:400 22px/1.1 "Secular One",Heebo,sans-serif;min-height:58px}
/* software: in the look of the end screen */
#bonban{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;text-align:center;overflow-y:auto;color:#fff7ec;background:repeating-linear-gradient(#342011 0 56px,#2b1a0e 56px 58px)}
#bonban h2{margin:0;font:400 clamp(34px,10vw,46px)/1.1 "Secular One",Heebo,sans-serif;color:#ffd23c;text-wrap:balance}
#bonban p{margin:0;font-size:20px;line-height:1.4}
#bonban .bn-go{width:min(100%,388px)}
.bn-crash{position:relative;height:clamp(150px,26vh,220px);flex:none;border-radius:18px;overflow:hidden;background:radial-gradient(circle at 50% 0,#a8641f,#3a1d0c 62%,#1d0f07)}
.bn-crash .all{width:100%;height:100%;object-fit:cover}
.lamp{position:absolute;left:50%;top:0;width:70px;height:26px;margin-left:-35px;background:#c9cdd1;border-radius:0 0 35px 35px;box-shadow:0 12px 40px 16px #ffd98a99;animation:bn-lamp 2.600s linear infinite}
.crowd{position:absolute;inset:auto 0 44px;display:flex;justify-content:center}
.crowd svg{width:84px;height:84px;margin:0 -4px;flex:none}
.counter{position:absolute;inset:auto 0 0;height:50px;background:linear-gradient(#e4e8eb,#8b9298 9px,#5a4632 9px,#3a2a1a)}
.slip{position:absolute;width:42px;height:54px;background:#fff7e6;box-shadow:0 3px 7px #0008;padding:8px 6px}
.slip u{display:block;height:4px;background:#8a7a63;margin-bottom:6px}.slip u:first-child{background:#1a0d02;height:6px}.slip u:last-child{width:60%}
.bn-crash .p1{position:absolute;width:104px;left:50%;margin-left:-46px;bottom:36px;transform:rotate(-7deg)}
.bn-crash .p2{position:absolute;width:84px;left:8%;bottom:32px;transform:rotate(-28deg)}
.bn-crash .p3{position:absolute;width:72px;right:7%;bottom:30px;transform:rotate(14deg)}
.bn-crash .bn-smoke{top:auto;bottom:80px}.bn-crash .bn-smoke i{width:46px;height:46px}
@keyframes bn-dot{0%,100%{opacity:.15}40%{opacity:1}}
@keyframes bn-peek{from{transform:translateX(-105%)}}
@keyframes bn-print{from{transform:translateY(-105%)}}
@keyframes bn-hurry{25%{transform:rotate(4deg)}75%{transform:rotate(-4deg)}}
@keyframes bn-tap{50%{transform:translateY(4px) rotate(2deg)}}
@keyframes bn-steam{0%{opacity:0;transform:translateY(8px)}40%{opacity:.9}100%{opacity:0;transform:translateY(-10px)}}
@keyframes bn-fall{from{translate:0 -110px;opacity:0}30%{opacity:1}}
@keyframes bn-pop{from{transform:scale(.5) translateY(-20px)}}
@keyframes bn-hand{0%{opacity:0;transform:translate(-55%,-35%)}35%,60%{opacity:1;transform:none}100%{opacity:0;transform:translate(-40%,-25%)}}
@keyframes bn-note{0%{opacity:0;transform:translateY(8px)}12%,75%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-16px)}}
@keyframes bn-close{from{transform:scaleY(0);bottom:70%}}
@keyframes bn-away{0%,60%{transform:none;opacity:1}100%{transform:translateX(-105%) rotate(-7deg);opacity:0}}
@keyframes bn-squeeze{40%{transform:scale(1.350,.7) rotate(-12deg)}}
@keyframes bn-hint{50%{outline-color:#ff5a1f;background:linear-gradient(#fff,#ffe9b0)}}
@keyframes bn-ring{50%{outline-color:#ff5a1f}}
@keyframes bn-call{50%{transform:scale(1.080)}}
@keyframes bn-shake{20%,60%{translate:-7px 0}40%,80%{translate:7px 0}}
@keyframes bn-thud{30%{translate:0 4px}65%{translate:0 -2px}}
@keyframes bn-land{from{transform:translateY(-40px)}}
@keyframes bn-flip{0%{transform:rotateX(180deg)}45%{transform:translateY(-34px) rotateX(80deg)}}
@keyframes bn-hover{50%{translate:0 -4px}}
@keyframes bn-slam{45%,65%{translate:0 26px}}
@keyframes bn-squash{0%{scale:.6 2.300}45%{scale:1.200 .6}}
@keyframes bn-smoke{from{opacity:.9;transform:scale(.6)}to{opacity:0;transform:translateY(-54px) scale(1.900)}}
@keyframes bn-fly{to{transform:translate(var(--x),var(--y)) rotate(12deg)}}
@keyframes bn-banner{from{transform:scale(.6);opacity:0}}
@keyframes bn-red{20%{background-color:#a01b10;box-shadow:inset 0 0 80px #ff2a14}}
@keyframes bn-lamp{0%,46%,52%,70%,100%{opacity:1}49%,73%{opacity:.35}}
`;
})();
