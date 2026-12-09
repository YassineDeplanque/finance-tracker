import { toInputDate } from "./format";

// French Excel friendly: ";" separator, decimal comma, UTF-8 BOM.
const cell = (value) => {
  const s = String(value ?? "");
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function exportTransactionsCsv(list, filename) {
  const header = ["Date", "Type", "Name", "Category / Source", "Amount", "Note"];
  const rows = list.map((t) => [
    toInputDate(t.date),
    t.type === "income" ? "Income" : "Expense",
    t.name || "",
    t.label,
    (t.type === "income" ? t.amount : -t.amount).toFixed(2).replace(".", ","),
    t.note,
  ]);
  const csv = [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");

  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
