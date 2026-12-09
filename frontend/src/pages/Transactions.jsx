import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, Download, Plus, RefreshCw, Search, SearchX, Upload } from "lucide-react";
import { useTransactionModal } from "../context/TransactionModalContext";
import useTransactions from "../lib/useTransactions";
import { exportTransactionsCsv } from "../lib/csv";
import { PERIODS, formatCurrency, toInputDate } from "../lib/format";
import TransactionRow from "../components/TransactionRow";
import { EmptyState, Kbd, PageHeader, SegmentedControl, Skeleton } from "../components/ui";

const TYPES = [
  { value: "all", label: "All" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expenses" },
];

const dayLabel = (key) => {
  const today = toInputDate();
  const yesterday = toInputDate(new Date(Date.now() - 864e5));
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return new Date(`${key}T00:00:00`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

function Transactions() {
  const modal = useTransactionModal();
  const [period, setPeriod] = useState("/month");
  const [type, setType] = useState("all");
  const [query, setQuery] = useState("");

  const { income, expenses, totalIncome, totalExpenses, loading, error, reload } = useTransactions(period);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...(type !== "expense" ? income : []), ...(type !== "income" ? expenses : [])]
      .filter(
        (t) =>
          !q ||
          t.label.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.note.toLowerCase().includes(q) ||
          String(t.amount).includes(q.replace(",", "."))
      )
      .sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id);
  }, [income, expenses, type, query]);

  const groups = useMemo(() => {
    const map = new Map();
    visible.forEach((t) => {
      const k = toInputDate(t.date);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(t);
    });
    return [...map.entries()];
  }, [visible]);

  const periodLabel = PERIODS.find((p) => p.value === period)?.label.toLowerCase();
  const hasAny = income.length + expenses.length > 0;

  const handleExport = () => {
    const slug = periodLabel.replace(/\s+/g, "-");
    exportTransactionsCsv(visible, `bluetrack-${slug}-${toInputDate()}.csv`);
  };

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle="Every income and expense, in one place."
        actions={
          <>
            <Link to="/import" className="btn-secondary" aria-label="Import a bank statement" title="Import a bank statement">
              <Upload className="h-4 w-4" /> <span className="hidden sm:inline">Import</span>
            </Link>
            <button
              className="btn-secondary"
              onClick={handleExport}
              disabled={loading || visible.length === 0}
              aria-label="Export CSV"
              title="Export CSV"
            >
              <Download className="h-4 w-4" /> <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button className="btn-primary" onClick={() => modal.add()}>
              <Plus className="h-4 w-4" /> Add transaction <Kbd>N</Kbd>
            </button>
          </>
        }
      />

      {/* SUMMARY */}
      <div className="mb-6 grid grid-cols-3 divide-x divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        {[
          { label: "Income", value: totalIncome, tone: "text-emerald-600" },
          { label: "Expenses", value: totalExpenses, tone: "text-ink" },
          { label: "Net", value: totalIncome - totalExpenses, tone: totalIncome - totalExpenses < 0 ? "text-rose-600" : "text-ink" },
        ].map((s) => (
          <div key={s.label} className="px-4 py-4 sm:px-6">
            <p className="text-[13px] text-ink-muted">{s.label}</p>
            {loading ? (
              <Skeleton className="mt-1.5 h-6 w-20" />
            ) : (
              <p className={`mt-0.5 text-base font-semibold tabular-nums sm:text-xl ${s.tone}`}>{formatCurrency(s.value)}</p>
            )}
          </div>
        ))}
      </div>

      <section className="card overflow-clip">
        {/* TOOLBAR */}
        <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap gap-2">
            <SegmentedControl options={TYPES} value={type} onChange={setType} size="sm" />
            <SegmentedControl options={PERIODS} value={period} onChange={setPeriod} size="sm" />
          </div>
          <div className="relative xl:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, category, note, amount"
              className="input h-9 pl-9 text-sm"
              aria-label="Search transactions"
            />
          </div>
        </div>

        {error ? (
          <EmptyState
            icon={RefreshCw}
            title="Couldn't load transactions"
            text={error}
            action={<button className="btn-secondary" onClick={reload}>Try again</button>}
          />
        ) : loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !hasAny ? (
          <EmptyState
            icon={ArrowLeftRight}
            title={`No transactions ${period === "/year" ? "yet" : `for ${periodLabel}`}`}
            text="Add an income or an expense to start tracking your budget."
            action={
              <button className="btn-primary" onClick={() => modal.add()}>
                <Plus className="h-4 w-4" /> Add transaction
              </button>
            }
          />
        ) : groups.length === 0 ? (
          <EmptyState icon={SearchX} title="No matching transactions" text="Try another search or filter." />
        ) : (
          <div>
            {groups.map(([day, list]) => (
              <div key={day}>
                <div className="sticky top-14 z-10 flex items-center justify-between border-b border-line bg-canvas/95 px-4 py-2 text-[13px] font-medium text-ink-muted backdrop-blur sm:px-5 md:top-0">
                  <span>{dayLabel(day)}</span>
                </div>
                <ul className="divide-y divide-line">
                  {list.map((tx) => (
                    <TransactionRow key={`${tx.type}-${tx.id}`} tx={tx} showDate={false} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default Transactions;
