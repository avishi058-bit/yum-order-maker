/* How a shift of the kitchen game was touched: a few counts, so that software gets neither a free drink nor a place in the
   contest. Nothing about the person, and nothing is refused here: the database decides (docs/sql/bon_ai_block.sql).
   A finger, a mouse, a key, a screen reader and a switch all make events that the browser marks as trusted. */
(() => {
  let run = null;
  const push = e => {
    if (!run || e.repeat) return;
    if (e.type === 'click') { if (e.isTrusted) run.clicks++; else if (e.target.closest?.('#bon')) run.soft++; return; }
    run.n++; if (!e.isTrusted) run.fake++;
  };
  for (const type of ['pointerdown', 'keydown', 'click']) document.addEventListener(type, push, true);
  window.BonTouch = {
    start() { run = { n: 0, fake: 0, clicks: 0, soft: 0 }; },
    /* n: taps and keys, fake: of them made by a script; clicks: real clicks, soft: clicks of a script on the board; auto: a driven browser */
    signs: () => run && { auto: !!navigator.webdriver, ...run },
  };
})();
