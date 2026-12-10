import { toInputDate } from "./format";
import { categoryName } from "./categories";
import { t } from "../i18n";

// French Excel friendly: ";" separator, decimal comma, UTF-8 BOM.
const cell = (value) => {
  const s = String(value ?? "");
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function exportTransactionsCsv(list, filename) {
  const header = [t("Date"), t("Type"), t("Name"), t("Category / Source"), t("Amount"), t("Note")];
  const rows = list.map((tx) => [
    toInputDate(tx.date),
    tx.type === "income" ? t("Income") : t("Expense"),
    tx.name || "",
    tx.type === "income" ? tx.label : categoryName(tx.label),
    (tx.type === "income" ? tx.amount : -tx.amount).toFixed(2).replace(".", ","),
    tx.note,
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
