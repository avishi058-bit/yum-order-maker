// Bridge to the counter register (Sunmi T2 Mini).
//
// The Android app in `android-pos/` loads the /pos page in a WebView and adds
// `window.SunmiPOS` with two calls: open the cash drawer and print an image on
// the built-in 80mm printer. In a normal browser the bridge is missing, so the
// page still works (sales, terminal, history) and only says the drawer/printer
// are not available here.
//
// Receipts are drawn on a canvas (Hebrew, right to left, any font) and sent as
// a PNG, so the printer never has to understand Hebrew text itself.

interface SunmiBridge {
  openDrawer(): boolean;
  printImage(base64Png: string): boolean;
  isPrinterReady?(): boolean;
  deviceName?(): string;
}

declare global {
  interface Window {
    SunmiPOS?: SunmiBridge;
  }
}

export const isRegisterDevice = (): boolean => typeof window !== "undefined" && !!window.SunmiPOS;

export const registerDeviceName = (): string => {
  try {
    return window.SunmiPOS?.deviceName?.() || (isRegisterDevice() ? "Sunmi" : "דפדפן");
  } catch {
    return "דפדפן";
  }
};

/** Kicks the cash drawer. Returns false when there is no register device. */
export const openCashDrawer = (): boolean => {
  try {
    return window.SunmiPOS?.openDrawer() ?? false;
  } catch {
    return false;
  }
};

export type ReceiptLine =
  | { kind: "title"; text: string }
  | { kind: "text"; text: string; bold?: boolean; size?: number; align?: "right" | "center" | "left" }
  | { kind: "row"; right: string; left: string; bold?: boolean }
  | { kind: "divider" }
  | { kind: "space"; px?: number };

// 80mm paper = 576 dots wide on the T2 Mini printer.
const WIDTH = 576;
const PAD = 12;
const FONT = "Arial, 'Noto Sans Hebrew', sans-serif";

const lineHeight = (l: ReceiptLine): number => {
  switch (l.kind) {
    case "title": return 64;
    case "text": return Math.round((l.size ?? 26) * 1.45);
    case "row": return 40;
    case "divider": return 22;
    case "space": return l.px ?? 16;
  }
};

/** Draws the receipt lines to a PNG (base64, without the data: prefix). */
export const renderReceiptPng = (lines: ReceiptLine[]): string => {
  const height = lines.reduce((h, l) => h + lineHeight(l), PAD * 2) + 40;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = "#000";
  ctx.direction = "rtl";
  ctx.textBaseline = "middle";
  let y = PAD;
  for (const l of lines) {
    const h = lineHeight(l);
    const mid = y + h / 2;
    if (l.kind === "title") {
      ctx.font = `900 44px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(l.text, WIDTH / 2, mid);
    } else if (l.kind === "text") {
      ctx.font = `${l.bold ? "700" : "400"} ${l.size ?? 26}px ${FONT}`;
      const align = l.align ?? "right";
      ctx.textAlign = align;
      const x = align === "right" ? WIDTH - PAD : align === "left" ? PAD : WIDTH / 2;
      ctx.fillText(l.text, x, mid, WIDTH - PAD * 2);
    } else if (l.kind === "row") {
      ctx.font = `${l.bold ? "700" : "400"} ${l.bold ? 30 : 26}px ${FONT}`;
      ctx.textAlign = "right";
      ctx.fillText(l.right, WIDTH - PAD, mid, WIDTH * 0.68);
      ctx.textAlign = "left";
      ctx.fillText(l.left, PAD, mid);
    } else if (l.kind === "divider") {
      ctx.fillRect(PAD, mid - 1, WIDTH - PAD * 2, 2);
    }
    y += h;
  }
  return canvas.toDataURL("image/png").replace(/^data:image\/png;base64,/, "");
};

/** Prints the receipt on the register printer. Returns false when there is no register device. */
export const printReceipt = (lines: ReceiptLine[]): boolean => {
  if (!isRegisterDevice()) return false;
  try {
    const png = renderReceiptPng(lines);
    return png ? window.SunmiPOS!.printImage(png) : false;
  } catch {
    return false;
  }
};
