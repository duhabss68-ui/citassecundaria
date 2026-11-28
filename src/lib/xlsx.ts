import "server-only";
import ExcelJS from "exceljs";

/** Libro con estilo institucional: encabezado, filtros y columnas ajustadas. */
export function styledSheet(title: string, columns: { header: string; key: string; width?: number }[], brand = "1E4D3E") {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Severo Conecta"; wb.created = new Date();
  const ws = wb.addWorksheet(title.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = columns.map((c) => ({ ...c, width: c.width ?? Math.max(12, c.header.length + 4) }));
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${brand}` } };
  head.alignment = { vertical: "middle" };
  head.height = 22;
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  return { wb, ws };
}
