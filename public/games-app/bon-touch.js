/* How a shift of the kitchen game was touched: a few counts, so that software does not play, and gets neither a free drink nor a
   place in the contest. Nothing about the person. Here the game is only stopped (bon.js shows the screen); the drink and the
   contest are decided by the database (docs/sql/bon_ai_block.sql), by the same rule.
   A finger, a mouse, a key, a screen reader and a switch all make events that the browser marks as trusted. */
(() => {
  let run = null, caught = null;
  /* the rule of game_bon_bot and game_bot in the database: a driven browser, most taps and keys made by a script, or most clicks
     on the board made by one. A sign that is missing counts for nothing */
  const bot = p => !!p && (p.auto === true || p.fake >= 3 && p.fake * 2 > p.n || p.soft >= 3 && p.soft > Math.max(p.n - p.fake, p.clicks));
  /* a driven browser (webdriver), or a browser that says by itself that it is an agent */
  const auto = (nav = navigator) => !!nav.webdriver || /HeadlessChrome|compatible;[^)]*(agent|bot|gpt|claude|openai|anthropic)/i.test(nav.userAgent || '');
  const signs = () => run && { auto: auto(), ...run };
  const count = e => {
    if (e.type === 'click') { if (e.isTrusted) run.clicks++; else if (e.target.closest?.('#bon')) run.soft++; return; }
    run.n++; if (!e.isTrusted) run.fake++;
  };
  const push = e => {
    if (!run || e.repeat) return;
    count(e); if (bot(signs())) caught?.();
  };
  for (const type of ['pointerdown', 'keydown', 'click']) document.addEventListener(type, push, true);
  window.BonTouch = {
    bot,
    auto,
    /* onBot: called on a touch after which the rule says software, before the board gets that touch */
    start(onBot) { run = { n: 0, fake: 0, clicks: 0, soft: 0 }; caught = onBot; },
    /* n: taps and keys, fake: of them made by a script; clicks: real clicks, soft: clicks of a script on the board; auto: a driven browser */
    signs,
  };
})();
