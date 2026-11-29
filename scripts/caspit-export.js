// Copies every sale from the Caspit (Hyp) back office into the Habikta archive.
//
// Run in the browser console of https://caspitlight.valu.co.il/bo while signed
// in to Caspit. It reads the same data the Caspit sales report shows (list +
// each sale's detail), keeps only what the archive needs (no card data exists
// there), then opens the Habikta back office and hands the rows over with
// postMessage in batches. The back office checks the sender's origin, validates
// each row and inserts through caspit_import (insert-only, duplicates skipped).
//
//   await caspitExport.collect()          // reads everything (a few minutes)
//   caspitExport.send()                   // opens the back office and imports
//   caspitExport.download()               // optional: save the rows as a JSON file
(() => {
  const TARGET = "https://habikta-burger.com/pos/office?import=caspit";
  const TARGET_ORIGIN = new URL(TARGET).origin;
  const FROM = "Mon Jan 01 2018 00:00:00 GMT+0200";
  const TO = new Date(Date.now() + 86_400_000).toString();
  const PER = 200;
  const PARALLEL = 8;
  const BATCH = 250;

  const state = { phase: "idle", listed: 0, total: 0, fetched: 0, failed: [], rows: [], sent: 0, added: 0, error: null };
  const getJson = async (url, tries = 3) => {
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(url, { headers: { Accept: "application/json" }, credentials: "include" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return await r.json();
      } catch (e) {
        if (i >= tries - 1) throw e;
        await new Promise((res) => setTimeout(res, 800 * (i + 1)));
      }
    }
  };
  const listUrl = (page) => `/bo/sales?page=${page}&per=${PER}&by_from_date=${encodeURIComponent(FROM)}&by_to_date=${encodeURIComponent(TO)}&by_is_by_hour=false`;
  const text = (v) => (v == null ? null : typeof v === "string" ? v : JSON.stringify(v));

  const toRow = (s, sd) => ({
    caspit_id: s.id,
    invoice_number: s.invoice_number ?? null,
    invoice_type: s.invoice_type ?? null,
    doc_type: s.invoice_document_type_text || s.invoice_type_text || null,
    sold_at: s.sold_at,
    amount: Number(s.amount),
    vatable_amount: sd?.sale?.total_vatable_amount ?? null,
    vat_rate: sd?.sale?.vat != null ? Number(sd.sale.vat) : null,
    discount: sd?.sale?.total_discount ?? null,
    pos_number: sd?.sale?.pos_number ?? s.device_id ?? null,
    cashier_name: sd?.sale?.cashier_name ?? null,
    customer_name: (s.customer_name || "").trim() || null,
    customer_phone: (s.customer_phone_number || "").trim() || null,
    order_number: sd?.sale?.orderNumber ?? null,
    remarks: text(s.sale_remarks),
    status: s.status_text ?? null,
    items: (sd?.items ?? []).map((i) => ({
      code: String(i.item_code ?? ""),
      name: String(i.item_desc ?? ""),
      qty: Number(i.quantity),
      price: Number(i.unit_price),
      total: Number(i.priceNetoAfterDiscounts),
      discount: i.discount_amount != null ? Number(i.discount_amount) : null,
    })),
    payments: (sd?.payments ?? []).map((p) => ({ method: Number(p.method), name: String(p.method_text ?? ""), amount: Number(p.amount) })),
  });

  const collect = async () => {
    state.phase = "listing";
    const first = await getJson(listUrl(1));
    state.total = first.meta.total;
    const pages = Math.ceil(state.total / PER);
    const list = [...first.sales];
    for (let p = 2; p <= pages; p++) {
      list.push(...(await getJson(listUrl(p))).sales);
      state.listed = list.length;
    }
    state.listed = list.length;
    state.phase = "details";
    const seen = new Set();
    const queue = list.filter((s) => !seen.has(s.id) && seen.add(s.id));
    const rows = [];
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      while (queue.length) {
        const s = queue.shift();
        try {
          const d = await getJson(`/bo/sales/${s.id}`);
          rows.push(toRow(s, d.sale?.sale_data));
        } catch (e) {
          state.failed.push(s.id);
          rows.push(toRow(s, null)); // header still kept, without lines
        }
        state.fetched++;
      }
    }));
    rows.sort((a, b) => a.sold_at.localeCompare(b.sold_at));
    state.rows = rows;
    state.phase = "collected";
    return { total: state.total, rows: rows.length, failed: state.failed.length, amount: Math.round(rows.reduce((a, r) => a + r.amount, 0) * 100) / 100 };
  };

  const send = () => new Promise((resolve, reject) => {
    if (!state.rows.length) return reject(new Error("run collect() first"));
    state.phase = "sending";
    state.sent = 0;
    const win = window.open(TARGET, "habikta-import");
    if (!win) return reject(new Error("popup blocked"));
    let i = 0;
    const next = () => {
      const rows = state.rows.slice(i, i + BATCH);
      i += rows.length;
      win.postMessage({ type: "caspit-batch", rows, final: i >= state.rows.length, total: state.rows.length }, TARGET_ORIGIN);
      state.sent = i;
    };
    const onMsg = (e) => {
      if (e.origin !== TARGET_ORIGIN) return;
      if (e.data?.type === "habikta-ready" && i === 0) next();
      else if (e.data?.type === "habikta-ack") {
        state.added += Number(e.data.added || 0);
        if (i < state.rows.length) next();
        else { state.phase = "done"; window.removeEventListener("message", onMsg); resolve({ sent: state.sent, added: state.added }); }
      } else if (e.data?.type === "habikta-error") {
        state.phase = "error";
        state.error = e.data.message;
        window.removeEventListener("message", onMsg);
        reject(new Error(e.data.message));
      }
    };
    window.addEventListener("message", onMsg);
  });

  const download = () => {
    const blob = new Blob([JSON.stringify({ kind: "caspit-export", created_at: new Date().toISOString(), rows: state.rows })], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `caspit-export_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  window.caspitExport = { state, collect, send, download };
})();
