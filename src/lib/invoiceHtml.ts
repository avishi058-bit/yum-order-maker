import type { InvoicePrintData } from "./btReceiptOps";

const esc = (s: string) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Browser (window.print) version of the customer tax invoice bon - same content as buildInvoiceOps. */
export function buildInvoiceHtml(inv: InvoicePrintData): string {
  const money = (n: number) => `${n.toFixed(2)} ₪`;
  const when = new Date(inv.issuedAt ?? Date.now()).toLocaleString("he-IL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const withoutVat = inv.total / (1 + inv.taxRate / 100);
  const vat = inv.total - withoutVat;
  const rows = inv.items
    .map(
      (it) =>
        `<tr><td>${esc(it.qty > 1 ? `${it.qty} x ${it.name}` : it.name)}</td><td class="n">${money(it.qty * it.price)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html dir="rtl" lang="he"><head><meta charset="utf-8"><title>חשבונית מס קבלה</title>
<style>
  @page { size: 80mm auto; margin: 2mm; }
  body { font-family: Arial, sans-serif; width: 72mm; margin: 0 auto; color: #000; }
  .c { text-align: center; } .b { font-weight: 700; }
  h1 { font-size: 22px; margin: 4px 0; text-align: center; }
  h2 { font-size: 18px; margin: 4px 0; text-align: center; }
  .s { font-size: 12px; }
  hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  td { padding: 2px 0; vertical-align: top; } td.n { text-align: left; white-space: nowrap; }
  .tot { font-size: 18px; font-weight: 700; }
</style></head><body>
<h1>הבקתה</h1>
<div class="c s">דרך ערבי נחל 21, תושיה (כפר מימון)</div>
<div class="c s">עוסק מורשה 213877103</div>
<hr>
<h2>חשבונית מס קבלה</h2>
${inv.invoiceNumber ? `<div class="c b">מסמך ${esc(inv.invoiceNumber)}</div>` : ""}
<div class="c s">${esc(when)}</div>
<hr>
${inv.customerName ? `<div>לכבוד: ${esc(inv.customerName)}</div>` : ""}
${inv.customerPhone ? `<div class="s">טלפון: ${esc(inv.customerPhone)}</div>` : ""}
<hr>
<table>${rows}</table>
<hr>
<div class="s">סה"כ לפני מע"מ: ${money(withoutVat)}</div>
<div class="s">מע"מ ${inv.taxRate}%: ${money(vat)}</div>
<div class="tot">סה"כ לתשלום: ${money(inv.total)}</div>
<div class="c b">שולם באשראי</div>
<div class="c s" style="margin-top:8px">תודה ולהתראות!</div>
</body></html>`;
}

/** Writes the invoice into a window opened earlier (inside the click) and prints it. */
export function printInvoiceInWindow(w: Window, inv: InvoicePrintData) {
  w.document.open();
  w.document.write(buildInvoiceHtml(inv));
  w.document.close();
  setTimeout(() => {
    try {
      w.focus();
      w.print();
    } catch (e) {
      console.warn("[invoice] print failed", e);
    }
  }, 250);
}
