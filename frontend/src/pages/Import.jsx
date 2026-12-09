import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, FileUp, Link2, Lock, RefreshCw, SlidersHorizontal, Sparkles } from "lucide-react";
import api, { apiErrorMessage } from "../api/axios";
import { useToast } from "../context/ToastContext";
import { EXPENSE_CATEGORIES } from "../lib/categories";
import { formatCurrency, formatDate } from "../lib/format";
import { dayToDate } from "../lib/recurring";
import { notifyTransactionsChanged } from "../lib/useTransactions";
import {
  categorize,
  cleanLabel,
  csvLines,
  isOfx,
  merchantKey,
  readCsv,
  readFileText,
  readOfx,
} from "../lib/bankImport";
import { EmptyState, PageHeader, SegmentedControl, Spinner } from "../components/ui";

const INCOME_SOURCES = ["Salary", "Freelance", "Refund", "Gift", "Investments", "Allowance"];
const day = (d) => formatDate(dayToDate(d));

// ---------------------------------------------------------------------------

function DropZone({ onFile, busy }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onFile(file);
        }}
        className={`card flex min-h-[260px] flex-col items-center justify-center gap-3 border-2 border-dashed p-8 text-center transition-colors ${
          over ? "border-brand-500 bg-brand-50" : "border-line hover:border-brand-300 hover:bg-canvas/60"
        }`}
      >
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          {busy ? <Spinner className="h-5 w-5" /> : <FileUp className="h-6 w-6" />}
        </span>
        <span className="text-base font-semibold">Drop your bank statement here</span>
        <span className="text-sm text-ink-muted">or click to choose a file · CSV or OFX</span>
        <input
          ref={input}
          type="file"
          accept=".csv,.ofx,.qfx,.txt,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onFile(file);
          }}
        />
      </button>

      <aside className="card space-y-4 p-5 text-sm">
        <div>
          <h2 className="font-semibold">Where do I get it?</h2>
          <p className="mt-1 text-ink-muted">
            On your bank's website or app, open your account, then <b className="text-ink-soft">Download</b> or{" "}
            <b className="text-ink-soft">Export</b> your transactions. Pick <b className="text-ink-soft">CSV</b> (Excel) or{" "}
            <b className="text-ink-soft">OFX</b> (Money, Quicken).
          </p>
        </div>
        <div className="flex gap-3">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <p className="text-ink-muted">
            Categories are filled in for you and remembered: correct one once, it's right next time.
          </p>
        </div>
        <div className="flex gap-3">
          <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <p className="text-ink-muted">
            No duplicates: lines already imported, or already added by hand or by a recurring payment, are spotted.
          </p>
        </div>
        <div className="flex gap-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <p className="text-ink-muted">The file is read on your device. Only the lines you import are saved.</p>
        </div>
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ColumnPicker({ csv, mapping, onChange }) {
  const options = csv.header.map((h, i) => ({ value: i, label: h || `Column ${i + 1}` }));
  const mode = mapping.amount > -1 ? "single" : "split";
  const Select = ({ field, label }) => (
    <label className="block">
      <span className="label">{label}</span>
      <select
        className="input"
        value={mapping[field]}
        onChange={(e) => onChange({ ...mapping, [field]: Number(e.target.value) })}
      >
        <option value={-1}>—</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="card mb-6 p-5">
      <h2 className="font-semibold">Columns</h2>
      <p className="mt-1 text-sm text-ink-muted">Tell us which column holds what. First line of the file: </p>
      <p className="mt-1 truncate rounded-lg bg-canvas px-3 py-2 font-mono text-[12px] text-ink-soft">
        {(csv.rows[0] || []).join("  ·  ")}
      </p>
      <div className="mt-4">
        <SegmentedControl
          size="sm"
          value={mode}
          onChange={(m) =>
            onChange(
              m === "single"
                ? { ...mapping, amount: mapping.debit > -1 ? mapping.debit : 0, debit: -1, credit: -1 }
                : { ...mapping, amount: -1, debit: mapping.amount > -1 ? mapping.amount : 0, credit: -1 }
            )
          }
          options={[
            { value: "single", label: "One amount column" },
            { value: "split", label: "Debit + credit columns" },
          ]}
        />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select field="date" label="Date" />
        <Select field="description" label="Description" />
        {mode === "single" ? (
          <Select field="amount" label="Amount" />
        ) : (
          <>
            <Select field="debit" label="Debit (money out)" />
            <Select field="credit" label="Credit (money in)" />
          </>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

function ReviewRow({ item, onToggle, onCategory }) {
  const isIncome = item.type === "income";
  const disabled = item.status === "imported";
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-5 ${disabled ? "opacity-50" : ""}`}>
      <input
        type="checkbox"
        className="h-4 w-4 shrink-0 rounded accent-brand-600"
        checked={item.include}
        disabled={disabled}
        onChange={() => onToggle(item)}
        aria-label={`Import ${item.label}`}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium" title={item.description}>
          {item.label}
        </p>
        <p className="truncate text-[12px] text-ink-muted">
          {day(item.date)}
          {item.status === "imported" && " · already imported"}
          {item.status === "match" &&
            ` · ${item.include ? "will be added again" : "already in BlueTrack"}: ${item.match.name || item.match.label}, ${day(item.match.date)}`}
        </p>
      </div>
      <div className="order-last w-full sm:order-none sm:w-48 sm:shrink-0">
        {item.status === "match" && !item.include ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-medium text-emerald-700">
            <Link2 className="h-3.5 w-3.5" /> Linked, not duplicated
          </span>
        ) : isIncome ? (
          <>
            <input
              className="input h-9 text-sm"
              list="income-sources"
              value={item.category}
              disabled={disabled}
              placeholder="Source"
              onChange={(e) => onCategory(item, e.target.value)}
            />
          </>
        ) : (
          <select
            className={`input h-9 text-sm ${item.by ? "" : "text-ink-muted"}`}
            value={item.category}
            disabled={disabled}
            onChange={(e) => onCategory(item, e.target.value)}
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
      </div>
      <p
        className={`w-24 shrink-0 text-right text-[15px] font-semibold tabular-nums ${isIncome ? "text-emerald-600" : ""}`}
      >
        {isIncome ? "+" : "−"}
        {formatCurrency(Math.abs(item.amount))}
      </p>
    </li>
  );
}

// ---------------------------------------------------------------------------

function Import() {
  const toast = useToast();
  const navigate = useNavigate();
  const [file, setFile] = useState(null); // { name, csv?, lines? }
  const [mapping, setMapping] = useState(null);
  const [showColumns, setShowColumns] = useState(false);
  const [items, setItems] = useState(null);
  const [rules, setRules] = useState([]); // learnt from this import
  const [filter, setFilter] = useState("todo");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  // Statement lines → review items (status from the API, category guessed)
  const review = async (lines) => {
    if (lines.length === 0) {
      setItems([]);
      return;
    }
    setBusy(true);
    try {
      const res = await api.post("/import/preview", {
        rows: lines.map(({ external_id, date, amount }) => ({ external_id, date, amount })),
      });
      const byId = Object.fromEntries(res.data.rows.map((r) => [r.external_id, r]));
      setItems(
        lines.map((l) => {
          const type = l.amount < 0 ? "expense" : "income";
          const label = cleanLabel(l.description || "Bank transaction");
          const guess = categorize(l.description, type, res.data.rules);
          const { status, match } = byId[l.external_id] || { status: "new" };
          return {
            ...l,
            type,
            label,
            key: merchantKey(label),
            category: guess.category || (type === "income" ? label : "Other"),
            by: guess.by,
            status,
            match,
            include: status === "new",
          };
        })
      );
      setRules([]);
      setFilter("todo");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (f) => {
    if (f.size > 5 * 1024 * 1024) return toast.error("This file is too big (5 MB max).");
    setBusy(true);
    setDone(null);
    try {
      const text = await readFileText(f);
      if (isOfx(text)) {
        const lines = readOfx(text);
        setFile({ name: f.name, lines });
        setMapping(null);
        await review(lines);
      } else {
        const csv = readCsv(text);
        const lines = csvLines(csv.rows, csv.mapping);
        setFile({ name: f.name, csv });
        setMapping(csv.mapping);
        setShowColumns(lines.length === 0);
        await review(lines);
      }
    } catch (err) {
      toast.error("Couldn't read this file. Is it a CSV or OFX statement?");
      setBusy(false);
    }
  };

  const changeMapping = (m) => {
    setMapping(m);
    review(csvLines(file.csv.rows, m));
  };

  const toggle = (item) =>
    setItems((list) => list.map((i) => (i.external_id === item.external_id ? { ...i, include: !i.include } : i)));

  // A new category applies to every line of the same merchant, and is remembered.
  const setCategory = (item, category) => {
    setItems((list) =>
      list.map((i) =>
        i.external_id === item.external_id ||
        (item.key && i.key === item.key && i.type === item.type && i.status !== "imported")
          ? { ...i, category, by: "rule" }
          : i
      )
    );
    if (item.key && category.trim()) {
      setRules((list) => [
        ...list.filter((r) => !(r.keyword === item.key && r.type === item.type)),
        { type: item.type, keyword: item.key, category: category.trim() },
      ]);
    }
  };

  const counts = useMemo(() => {
    const list = items || [];
    return {
      todo: list.filter((i) => i.status !== "imported").length,
      known: list.filter((i) => i.status !== "new").length,
      all: list.length,
      add: list.filter((i) => i.include).length,
      link: list.filter((i) => i.status === "match" && !i.include).length,
      auto: list.filter((i) => i.status === "new" && i.by).length,
      newOnes: list.filter((i) => i.status === "new").length,
    };
  }, [items]);

  const visible = (items || []).filter((i) =>
    filter === "todo" ? i.status !== "imported" : filter === "known" ? i.status !== "new" : true
  );
  const allChecked = visible.filter((i) => i.status !== "imported").every((i) => i.include);

  const runImport = async () => {
    const add = items.filter((i) => i.include);
    if (add.some((i) => !String(i.category).trim())) return toast.error("Give every income a source.");
    const link = items.filter((i) => i.status === "match" && !i.include);
    setBusy(true);
    try {
      const res = await api.post("/import", {
        rows: [
          ...add.map((i) => ({
            external_id: i.external_id,
            date: i.date,
            amount: i.amount,
            label: i.category,
            note: i.type === "income" && i.category === i.label ? "" : i.label,
          })),
          ...link.map((i) => ({ external_id: i.external_id, date: i.date, amount: i.amount, match_id: i.match.id })),
        ],
        rules,
      });
      notifyTransactionsChanged();
      setDone(res.data);
      setItems(null);
      setFile(null);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setItems(null);
    setFile(null);
    setDone(null);
  };

  return (
    <>
      <Link to="/transactions" className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Transactions
      </Link>
      <PageHeader
        title="Import a bank statement"
        subtitle="Add all your bank transactions at once, already sorted."
        actions={
          file && (
            <button className="btn-secondary" onClick={reset} disabled={busy}>
              <RefreshCw className="h-4 w-4" /> Another file
            </button>
          )
        }
      />

      {done ? (
        <div className="card">
          <EmptyState
            icon={CheckCircle2}
            title={`${done.added} transaction${done.added === 1 ? "" : "s"} imported`}
            text={[
              done.linked > 0 && `${done.linked} matched what was already there.`,
              done.skipped > 0 && `${done.skipped} had been imported before.`,
              rules.length > 0 && "Your category choices are remembered for next time.",
            ]
              .filter(Boolean)
              .join(" ") || "Everything is in your transactions."}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button className="btn-secondary" onClick={reset}>
                  Import another file
                </button>
                <button className="btn-primary" onClick={() => navigate("/transactions")}>
                  See transactions
                </button>
              </div>
            }
          />
        </div>
      ) : !file ? (
        <DropZone onFile={handleFile} busy={busy} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted">
              <span className="font-medium text-ink">{file.name}</span> · {counts.all} line{counts.all === 1 ? "" : "s"}
              {counts.newOnes > 0 && ` · ${counts.auto} of ${counts.newOnes} new sorted automatically`}
            </p>
            {file.csv && (
              <button className="btn-ghost h-8 px-2.5 text-[13px]" onClick={() => setShowColumns((v) => !v)}>
                <SlidersHorizontal className="h-4 w-4" /> {showColumns ? "Hide columns" : "Adjust columns"}
              </button>
            )}
          </div>

          {file.csv && showColumns && <ColumnPicker csv={file.csv} mapping={mapping} onChange={changeMapping} />}

          {busy && !items ? (
            <div className="card grid place-items-center py-16">
              <Spinner className="h-6 w-6" />
            </div>
          ) : !items || items.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={SlidersHorizontal}
                title="No transactions found"
                text={file.csv ? "Check which column holds the date and the amount." : "This OFX file has no transactions."}
                action={
                  file.csv &&
                  !showColumns && (
                    <button className="btn-secondary" onClick={() => setShowColumns(true)}>
                      Adjust columns
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <section className="card overflow-clip">
              <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded accent-brand-600"
                  checked={allChecked}
                  onChange={() => {
                    const ids = new Set(visible.filter((i) => i.status !== "imported").map((i) => i.external_id));
                    setItems((list) => list.map((i) => (ids.has(i.external_id) ? { ...i, include: !allChecked } : i)));
                  }}
                  aria-label="Select all"
                />
                <SegmentedControl
                  size="sm"
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: "todo", label: `To review (${counts.todo})` },
                    { value: "known", label: `Already there (${counts.known})` },
                    { value: "all", label: `All (${counts.all})` },
                  ]}
                />
              </div>
              {visible.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-ink-muted">Nothing here.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {visible.map((item) => (
                    <ReviewRow key={item.external_id} item={item} onToggle={toggle} onCategory={setCategory} />
                  ))}
                </ul>
              )}
              <datalist id="income-sources">
                {INCOME_SOURCES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </section>
          )}

          {items && items.length > 0 && (
            <div className="sticky bottom-20 z-20 mt-4 md:bottom-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 px-4 py-3 shadow-pop backdrop-blur sm:px-5">
                <p className="text-sm text-ink-muted">
                  <span className="font-semibold text-ink">{counts.add}</span> to add
                  {counts.link > 0 && ` · ${counts.link} linked to existing ones`}
                </p>
                <button className="btn-primary" onClick={runImport} disabled={busy || counts.add + counts.link === 0}>
                  {busy && <Spinner />}
                  Import {counts.add} transaction{counts.add === 1 ? "" : "s"}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

export default Import;
