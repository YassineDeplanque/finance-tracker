import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import TransactionModal from "../components/TransactionModal";
import { useToast } from "./ToastContext";
import { deleteWithUndo } from "../lib/transactionApi";

const TransactionModalContext = createContext(null);

const isTyping = (el) =>
  !!el?.closest?.("input, textarea, select, [contenteditable='true']");

// One transaction dialog for the whole app: pages open it to add, edit or
// duplicate, and the "N" key opens it from anywhere.
export function TransactionModalProvider({ children }) {
  const toast = useToast();
  const [state, setState] = useState(null); // { type } | { transaction } | { template }

  const close = useCallback(() => setState(null), []);

  const actions = useMemo(
    () => ({
      add: (type = "expense") => setState({ type }),
      edit: (transaction) => setState({ transaction }),
      duplicate: (template) => setState({ template }),
      remove: (transaction) => deleteWithUndo(transaction, toast),
    }),
    [toast]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "n" && e.key !== "N") return;
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector("[role='dialog']")) return;
      e.preventDefault();
      setState({ type: "expense" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <TransactionModalContext.Provider value={actions}>
      {children}
      <TransactionModal
        open={!!state}
        transaction={state?.transaction || null}
        template={state?.template || null}
        defaultType={state?.type}
        onClose={close}
        onDuplicate={actions.duplicate}
        onDelete={(tx) => {
          close();
          actions.remove(tx);
        }}
      />
    </TransactionModalContext.Provider>
  );
}

export const useTransactionModal = () => useContext(TransactionModalContext);
