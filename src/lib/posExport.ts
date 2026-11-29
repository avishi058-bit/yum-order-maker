// Register records for the owner to keep (books-of-account rules, appendix ה'):
//
// - Backup: every register table downloaded as one JSON file, plus a CSV of the
//   documents that opens in Excel. The owner keeps the files on his own computer.
// - Printout: all documents of a date range in issue order, with the running
//   record number, page numbers, a sequence check (no gaps or repeats) and an
//   end-of-report mark. Opens in a new tab and prints on A4 / saves as PDF.
//
// Both run in a normal browser (computer or phone). The register app's WebView
// cannot save files or open print windows.
import { supabase } from "@/integrations/supabase/client";

// The POS tables are not in the generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as { from: (table: string) => any };

const PAGE = 1000;

/** Reads a whole table page by page (PostgREST returns at most 1000 rows per call). */
const readAll = async (table: string, order: string, filter?: (q: any) => any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = db.from(table).select("*").order(order, { ascending: true }).range(from, from + PAGE - 1);
    if (filter) q = filter(q);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
};

const stamp = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
};

const saveFile = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

const csvCell = (v: unknown) => {
  const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const DOC_TITLE: Record<string, string> = { tax_invoice_receipt: "חשבונית מס קבלה", credit_invoice: "חשבונית זיכוי" };

const itemsText = (items: unknown) =>
  Array.isArray(items) ? items.map((i: { name: string; qty: number; price: number }) => `${i.qty}× ${i.name} (${Number(i.price).toFixed(2)})`).join("; ") : "";

/** Downloads the full backup. Returns how many documents it holds. */
export const downloadBackup = async (): Promise<number> => {
  const [documents, zReports, shifts, transactions, counters] = await Promise.all([
    readAll("pos_documents", "seq"),
    readAll("pos_z_reports", "z_number"),
    readAll("pos_shifts", "opened_at"),
    readAll("pos_transactions", "created_at"),
    readAll("pos_doc_counters", "doc_type").catch(() => []),
  ]);
  // The audit log is readable by admins only; a kitchen login backs up the rest.
  const auditLog = await readAll("pos_audit_log", "id").catch(() => null);

  const backup = {
    kind: "habikta-pos-backup",
    version: 1,
    created_at: new Date().toISOString(),
    counts: { documents: documents.length, z_reports: zReports.length, shifts: shifts.length, transactions: transactions.length, audit_log: auditLog?.length ?? null },
    pos_documents: documents,
    pos_z_reports: zReports,
    pos_shifts: shifts,
    pos_transactions: transactions,
    pos_doc_counters: counters,
    pos_audit_log: auditLog,
  };
  const name = stamp();
  saveFile(`habikta-pos-backup_${name}.json`, JSON.stringify(backup, null, 1), "application/json");

  const head = ["מס' רשומה", "סוג", "מספר", "תאריך", "הזמנה", "לקוח", "פריטים", "לפני מע\"מ", "מע\"מ", "סה\"כ", "התקבל במזומן", "עודף", "סיבת זיכוי", "הודפס", "חתימה"];
  const byId = new Map(documents.map((d) => [d.id, d]));
  const lines = documents.map((d) => [
    d.seq, DOC_TITLE[String(d.doc_type)] ?? d.doc_type, d.doc_number, new Date(String(d.issued_at)).toLocaleString("he-IL"),
    d.order_number, d.customer_name, itemsText(d.items),
    d.before_vat, d.vat_amount, d.doc_type === "credit_invoice" ? -Number(d.total) : d.total,
    d.cash_received, d.change_given,
    d.reason ? `${d.reason} (לחשבונית ${byId.get(d.refers_to as string)?.doc_number ?? ""})` : "",
    d.print_count, d.hash,
  ].map(csvCell).join(","));
  // BOM so Excel reads the Hebrew correctly.
  setTimeout(() => saveFile(`habikta-pos-documents_${name}.csv`, "﻿" + [head.join(","), ...lines].join("\r\n"), "text/csv;charset=utf-8"), 400);
  return documents.length;
};

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const money = (n: unknown) => Number(n ?? 0).toFixed(2);

/** Missing and repeated numbers in one document series. */
const sequenceIssues = (numbers: number[]) => {
  const sorted = [...numbers].sort((a, b) => a - b);
  const missing: number[] = [];
  const repeated: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1]) repeated.push(sorted[i]);
    for (let n = sorted[i - 1] + 1; n < sorted[i] && missing.length < 50; n++) missing.push(n);
  }
  return { missing, repeated };
};

/**
 * Opens the printable list of all documents between two dates (inclusive, local days).
 * Must be called straight from a click so the browser allows the new tab.
 */
export const openDocumentsReport = async (fromDay: string, toDay: string) => {
  const win = window.open("", "_blank");
  if (!win) throw new Error("הדפדפן חסם את החלון - אפשרו חלונות קופצים לאתר");
  win.document.write("<p dir='rtl' style='font-family:sans-serif;padding:24px'>טוען מסמכים…</p>");

  const start = new Date(`${fromDay}T00:00:00`);
  const end = new Date(`${toDay}T00:00:00`);
  end.setDate(end.getDate() + 1);
  const range = (q: any, col: string) => q.gte(col, start.toISOString()).lt(col, end.toISOString()); // eslint-disable-line @typescript-eslint/no-explicit-any

  let docs: Record<string, unknown>[];
  let zs: Record<string, unknown>[];
  let allNumbers: Record<string, unknown>[];
  try {
    [docs, zs, allNumbers] = await Promise.all([
      readAll("pos_documents", "seq", (q) => range(q, "issued_at")),
      readAll("pos_z_reports", "z_number", (q) => range(q, "closed_at")),
      // The sequence check runs on the whole series, not only the chosen dates.
      (async () => {
        const rows: Record<string, unknown>[] = [];
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await db.from("pos_documents").select("doc_type, doc_number").order("seq").range(from, from + PAGE - 1);
          if (error) throw new Error(error.message);
          rows.push(...(data ?? []));
          if (!data || data.length < PAGE) return rows;
        }
      })(),
    ]);
  } catch (e) {
    win.document.body.innerHTML = `<p dir='rtl' style='font-family:sans-serif;padding:24px;color:#b00'>טעינת המסמכים נכשלה: ${esc((e as Error).message)}</p>`;
    return;
  }

  const byId = new Map(docs.map((d) => [d.id, d]));
  const checks = (["tax_invoice_receipt", "credit_invoice"] as const).map((t) => {
    const nums = allNumbers.filter((r) => r.doc_type === t).map((r) => Number(r.doc_number));
    const { missing, repeated } = sequenceIssues(nums);
    const ok = missing.length === 0 && repeated.length === 0 && (nums.length === 0 || Math.min(...nums) === 1);
    return `<li><b>${DOC_TITLE[t]}:</b> ${nums.length} מסמכים${nums.length ? `, מס' ${Math.min(...nums)} עד ${Math.max(...nums)}` : ""} - ${
      ok ? "רצף תקין, אין מספרים חסרים או כפולים" : `<span class='bad'>חסרים: ${missing.join(", ") || "אין"} · כפולים: ${repeated.join(", ") || "אין"}</span>`
    }</li>`;
  }).join("");

  const sum = (t: string, k: string) => docs.filter((d) => d.doc_type === t).reduce((s, d) => s + Number(d[k] ?? 0), 0);
  const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("he-IL");
  const business = (docs[0]?.business as { name?: string; dealer_id?: string; address?: string } | undefined) ?? {};

  const rows = docs.map((d) => `<tr>
    <td>${esc(d.seq)}</td>
    <td>${esc(DOC_TITLE[String(d.doc_type)] ?? d.doc_type)}</td>
    <td class='num'>${esc(d.doc_number)}</td>
    <td>${esc(new Date(String(d.issued_at)).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }))}</td>
    <td>${esc(d.order_number ?? "")}${d.customer_name ? ` · ${esc(d.customer_name)}` : ""}</td>
    <td class='items'>${esc(itemsText(d.items))}${d.reason ? `<br><i>זיכוי לחשבונית ${esc(byId.get(d.refers_to)?.doc_number ?? "")}: ${esc(d.reason)}</i>` : ""}</td>
    <td class='num'>${money(d.before_vat)}</td>
    <td class='num'>${money(d.vat_amount)}</td>
    <td class='num'><b>${d.doc_type === "credit_invoice" ? "-" : ""}${money(d.total)}</b></td>
    <td class='num'>${esc(d.print_count)}</td>
    <td class='hash'>${esc(String(d.hash ?? "").slice(0, 12))}</td>
  </tr>`).join("");

  const zRows = zs.map((z) => {
    const r = (z.report ?? {}) as { invoices?: { count?: number; total?: number; first?: number; last?: number }; credits?: { count?: number; total?: number }; card_sales?: { total?: number }; expected_cash?: number; difference?: number };
    return `<tr>
      <td class='num'>${esc(z.z_number)}</td>
      <td>${esc(new Date(String(z.closed_at)).toLocaleString("he-IL"))}</td>
      <td>${esc(z.closed_by_name ?? "")}</td>
      <td>${r.invoices?.count ?? 0}${r.invoices?.count ? ` (${r.invoices.first}-${r.invoices.last})` : ""}</td>
      <td class='num'>${money(r.invoices?.total)}</td>
      <td class='num'>${money(r.credits?.total)}</td>
      <td class='num'>${money(r.card_sales?.total)}</td>
      <td class='num'>${money(r.expected_cash)}</td>
      <td class='num'>${z.counted_cash == null ? "" : money(z.counted_cash)}</td>
      <td class='num'>${r.difference == null ? "" : money(r.difference)}</td>
    </tr>`;
  }).join("");

  win.document.open();
  win.document.write(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">
<title>רשימת מסמכים ${esc(fmtDay(fromDay))} - ${esc(fmtDay(toDay))}</title>
<style>
  @page { size: A4; margin: 14mm 10mm 16mm; @bottom-center { content: "עמוד " counter(page) " מתוך " counter(pages); font: 10px Arial, sans-serif; } }
  body { font: 11px Arial, "Noto Sans Hebrew", sans-serif; color: #000; margin: 0; padding: 16px; background: #fff; }
  h1 { font-size: 18px; margin: 0 0 4px; } h2 { font-size: 14px; margin: 18px 0 6px; }
  .meta { color: #333; margin-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; } thead { display: table-header-group; }
  th, td { border: 1px solid #999; padding: 3px 4px; text-align: right; vertical-align: top; }
  th { background: #eee; } tr { page-break-inside: avoid; }
  .num { text-align: left; white-space: nowrap; direction: ltr; } .items { max-width: 220px; }
  .hash { font-family: monospace; font-size: 9px; direction: ltr; text-align: left; }
  .bad { color: #b00; font-weight: bold; } .totals td { font-weight: bold; background: #f6f6f6; }
  .end { margin-top: 18px; text-align: center; font-weight: bold; border-top: 2px solid #000; padding-top: 6px; }
  .bar { margin-bottom: 12px; } .bar button { font-size: 15px; padding: 8px 18px; }
  @media print { .bar { display: none; } body { padding: 0; } }
</style></head><body>
<div class="bar"><button onclick="window.print()">הדפסה / שמירה כ-PDF</button></div>
<h1>רשימת מסמכים - ${esc(business.name ?? "הבקתה")}</h1>
<div class="meta">${esc(business.dealer_id ? `עוסק מורשה ${business.dealer_id}` : "")} · ${esc(business.address ?? "")}<br>
תקופה: ${esc(fmtDay(fromDay))} עד ${esc(fmtDay(toDay))} · הופק: ${esc(new Date().toLocaleString("he-IL"))} · ${docs.length} מסמכים</div>
<h2>בדיקת רצף (כל המסמכים מאז ההתחלה)</h2><ul>${checks}</ul>
<h2>מסמכים לפי סדר הפקה</h2>
<table><thead><tr><th>מס' רשומה</th><th>סוג</th><th>מספר</th><th>תאריך ושעה</th><th>הזמנה · לקוח</th><th>פריטים</th><th>לפני מע"מ</th><th>מע"מ</th><th>סה"כ</th><th>הודפס</th><th>חתימה</th></tr></thead>
<tbody>${rows || "<tr><td colspan='11'>אין מסמכים בתקופה</td></tr>"}
<tr class="totals"><td colspan="6">סה"כ חשבוניות מס קבלה</td><td class="num">${money(sum("tax_invoice_receipt", "before_vat"))}</td><td class="num">${money(sum("tax_invoice_receipt", "vat_amount"))}</td><td class="num">${money(sum("tax_invoice_receipt", "total"))}</td><td colspan="2"></td></tr>
<tr class="totals"><td colspan="6">סה"כ חשבוניות זיכוי</td><td class="num">-${money(sum("credit_invoice", "before_vat"))}</td><td class="num">-${money(sum("credit_invoice", "vat_amount"))}</td><td class="num">-${money(sum("credit_invoice", "total"))}</td><td colspan="2"></td></tr>
</tbody></table>
<h2>דוחות Z בתקופה</h2>
<table><thead><tr><th>Z מס'</th><th>נסגר</th><th>ע"י</th><th>חשבוניות</th><th>סה"כ חשבוניות</th><th>זיכויים</th><th>אשראי</th><th>מזומן צפוי</th><th>נספר</th><th>הפרש</th></tr></thead>
<tbody>${zRows || "<tr><td colspan='10'>אין דוחות Z בתקופה</td></tr>"}</tbody></table>
<div class="end">*** סוף הדוח *** ${docs.length} מסמכים · ${zs.length} דוחות Z</div>
</body></html>`);
  win.document.close();
};
