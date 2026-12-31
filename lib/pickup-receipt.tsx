import { parse } from "@shuding/opentype.js";
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm?module";
import receiptFont from "./assets/receipt-font.bin";

export interface PickupReceiptData {
  id: string;
  branch: string;
  pickupDate: string;
  pickupTime: string;
  customerName: string;
  customerPhone: string;
  items: { name: string; qty: number; price: number }[];
  subtotal: number;
  discount: number;
  couponCode?: string | null;
  total: number;
}

const WIDTH = 900;
const money = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

let wasmReady: Promise<void> | undefined;

function dateLabel(date: string) {
  const parsed = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? date
    : new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "UTC" }).format(parsed);
}

function fitSize(font: ReturnType<typeof parse>, text: string, maxWidth: number, preferred = 21) {
  let size = preferred;
  while (size > 14 && font.getAdvanceWidth(text, size) > maxWidth) size -= 1;
  return size;
}

function pathText(
  font: ReturnType<typeof parse>,
  value: string,
  x: number,
  baseline: number,
  size: number,
  color = "#111111",
  align: "left" | "right" = "left",
  bold = false,
) {
  const width = font.getAdvanceWidth(value, size);
  const left = align === "right" ? x - width : x;
  const path = font.getPath(value, left, baseline, size).toPathData(2);
  const stroke = bold ? ` stroke="${color}" stroke-width="0.55" stroke-linejoin="round"` : "";
  return `<path d="${path}" fill="${color}"${stroke}/>`;
}

function detailCard(font: ReturnType<typeof parse>, title: string, value: string, x: number, y: number) {
  const size = fitSize(font, value, 330, 21);
  return [
    `<rect x="${x}" y="${y}" width="369" height="98" rx="16" fill="#f6f5f1"/>`,
    pathText(font, title, x + 20, y + 34, 18, "#6d6d6d", "left", true),
    pathText(font, value, x + 20, y + 71, size, "#111111", "left", true),
  ].join("");
}

function createReceiptSvg(order: PickupReceiptData) {
  const font = parse(receiptFont);
  const rowHeight = 78;
  const height = 850 + order.items.length * rowHeight;
  const footerY = height - 90;
  const rowsTop = 610;
  const rowBottom = rowsTop + order.items.length * rowHeight;
  const summaryTop = rowBottom + 22;
  const marks: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">`,
    `<rect width="${WIDTH}" height="${height}" fill="#f4f2ec"/>`,
    `<rect x="28" y="28" width="844" height="${height - 56}" rx="25" fill="#fff" stroke="#dedbd2"/>`,
    `<path d="M53 28h794a25 25 0 0 1 25 25v119H28V53a25 25 0 0 1 25-25z" fill="#111"/>`,
    `<rect x="71" y="68" width="66" height="66" rx="20" fill="#ffe000"/>`,
    pathText(font, "MS", 84, 111, 28, "#111111", "left", true),
    pathText(font, "MR. SHAKY", 154, 100, 31, "#fff", "left", true),
    pathText(font, "NUTRIBAR", 155, 126, 13, "#d7d7d7", "left", true),
    `<rect x="667" y="77" width="162" height="49" rx="25" fill="#ffe000"/>`,
    pathText(font, "PARA RECOGER", 748 + font.getAdvanceWidth("PARA RECOGER", 17) / 2, 107, 17, "#111111", "right", true),
    pathText(font, "RECIBO DE PEDIDO", 75, 246, 37, "#111111", "left", true),
    pathText(font, `Pedido #${order.id.slice(0, 8).toUpperCase()} · Pago en efectivo al recoger`, 75, 281, 19, "#626262"),
    `<path d="M75 315H825" stroke="#e8e6df"/>`,
    detailCard(font, "CLIENTE", order.customerName, 75, 335),
    detailCard(font, "TELÉFONO", order.customerPhone, 458, 335),
    detailCard(font, "SUCURSAL", order.branch, 75, 447),
    detailCard(font, "FECHA Y HORA", `${dateLabel(order.pickupDate)} · ${order.pickupTime}`, 458, 447),
    pathText(font, "TU PEDIDO", 75, 582, 22, "#111111", "left", true),
    `<path d="M75 610H825" stroke="#e8e6df"/>`,
  ];

  order.items.forEach((item, index) => {
    const y = rowsTop + index * rowHeight;
    const itemNameSize = fitSize(font, item.name, 505, 20);
    marks.push(
      `<rect x="75" y="${y + 20}" width="38" height="38" rx="13" fill="#fff4a6"/>`,
      pathText(font, String(item.qty), 86, y + 46, 19, "#111111", "left", true),
      pathText(font, item.name, 129, y + 45, itemNameSize, "#222222", "left", true),
      pathText(font, money.format(item.price * item.qty), 825, y + 45, 20, "#111111", "right", true),
      `<path d="M75 ${y + rowHeight}H825" stroke="#e8e6df"/>`,
    );
  });

  let summaryY = summaryTop + 18;
  marks.push(
    pathText(font, "Subtotal", 525, summaryY, 17, "#555555"),
    pathText(font, money.format(order.subtotal), 825, summaryY, 17, "#555555", "right"),
  );
  summaryY += 32;
  if (order.discount > 0) {
    marks.push(
      pathText(font, order.couponCode ? `Descuento · ${order.couponCode}` : "Descuento", 525, summaryY, 17, "#247442"),
      pathText(font, `−${money.format(order.discount)}`, 825, summaryY, 17, "#247442", "right"),
    );
    summaryY += 29;
  }
  marks.push(
    `<path d="M525 ${summaryY - 12}H825" stroke="#111" stroke-width="2"/>`,
    pathText(font, "TOTAL", 525, summaryY + 17, 21, "#111111", "left", true),
    pathText(font, money.format(order.total), 825, summaryY + 17, 21, "#111111", "right", true),
    `<path d="M28 ${footerY}H872v34a28 28 0 0 1-28 28H56a28 28 0 0 1-28-28z" fill="#ffe000"/>`,
    pathText(font, "PAGA EN EFECTIVO AL RECOGER", 75, footerY + 38, 16, "#111111", "left", true),
    pathText(font, "¡GRACIAS POR ELEGIRNOS!", 825, footerY + 38, 16, "#111111", "right", true),
    "</svg>",
  );
  return { svg: marks.join(""), height };
}

export async function createPickupReceiptPng(order: PickupReceiptData) {
  wasmReady ??= initWasm(resvgWasm);
  await wasmReady;

  const { svg, height } = createReceiptSvg(order);
  const renderer = new Resvg(svg, { fitTo: { mode: "width", value: WIDTH }, background: "#f4f2ec" });
  const image = renderer.render();
  const png = image.asPng();
  image.free();
  renderer.free();
  return png;
}
