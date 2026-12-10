import api, { apiErrorMessage } from "../api/axios";
import { toInputDate } from "./format";
import { notifyTransactionsChanged } from "./useTransactions";
import { t } from "../i18n";
import { categoryName } from "./categories";

export const resourceOf = (type) => (type === "income" ? "income" : "expenses");

// API body for a transaction ({ type, amount, label, date, note }).
// A recurring payment's name ("Netflix") is kept at the start of the note, so it
// survives an edit, a copy or the recurring payment being deleted.
export const bodyFor = ({ type, amount, label, date, note, name }) => ({
  amount,
  [type === "income" ? "source" : "category"]: label,
  date: toInputDate(date),
  note: [name, note].filter(Boolean).join(" · ").slice(0, 255) || null,
});

export const saveTransaction = (tx, id = null) =>
  id
    ? api.put(`/transaction/${resourceOf(tx.type)}/${id}`, bodyFor(tx))
    : api.post(`/transaction/${resourceOf(tx.type)}`, bodyFor(tx));

// Deletes right away; the toast offers "Undo", which adds the same transaction back.
export async function deleteWithUndo(tx, toast) {
  try {
    await api.delete(`/transaction/${resourceOf(tx.type)}/${tx.id}`);
    notifyTransactionsChanged();
    toast.success(t("{name} deleted", { name: tx.name || (tx.type === "income" ? tx.label : categoryName(tx.label)) }), {
      action: {
        label: t("Undo"),
        onClick: async () => {
          try {
            await saveTransaction(tx);
            notifyTransactionsChanged();
            toast.success(t("Transaction restored"));
          } catch (err) {
            toast.error(apiErrorMessage(err));
          }
        },
      },
    });
  } catch (err) {
    toast.error(apiErrorMessage(err));
  }
}
