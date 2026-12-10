import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Pause, Play, Plus, RefreshCw, Repeat, Trash2 } from "lucide-react";
import { apiErrorMessage } from "../api/axios";
import { useToast } from "../context/ToastContext";
import { categoryMeta, categoryName, incomeMeta } from "../lib/categories";
import { formatCurrency, formatDate } from "../lib/format";
import useRecurring, {
  FREQUENCY_OPTIONS,
  KIND_OPTIONS,
  KIND_SECTIONS,
  PER,
  SUGGESTIONS,
  dayToDate,
  datesBetween,
  defaultCategory,
  deleteRecurring,
  isEnded,
  isRunning,
  monthlyAmount,
  saveRecurring,
  setRecurringActive,
  todayDay,
  upcoming,
} from "../lib/recurring";
import CategoryGrid from "../components/CategoryGrid";
import DetectedSubscriptions from "../components/DetectedSubscriptions";
import { EmptyState, Field, Modal, PageHeader, SegmentedControl, Skeleton, Spinner } from "../components/ui";
import { t as tr } from "../i18n";

const day = (d) => formatDate(dayToDate(d));
const paymentsAdded = (n) => tr(n === 1 ? "1 payment added" : "{n} payments added", { n });
const metaOf = (r) => (r.kind === "income" ? incomeMeta : categoryMeta(r.label));

const emptyForm = (kind = "subscription") => ({
  kind,
  name: "",
  label: defaultCategory(kind),
  amount: "",
  frequency: "monthly",
  start_date: todayDay(),
  end_date: "",
  note: "",
  backfill: true,
});

const formFrom = (r) => ({
  kind: r.kind,
  name: r.name,
  label: r.kind === "income" ? "" : r.label,
  amount: Number(r.amount).toFixed(2).replace(".", tr("0.00")[1]),
  frequency: r.frequency,
  start_date: r.start_date,
  end_date: r.end_date || "",
  note: r.note || "",
  backfill: true,
});

// ---------------------------------------------------------------------------

function RecurringModal({ open, onClose, editing, preset, onSaved, onDeleted }) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setBusy(false);
    setConfirmDelete(false);
    setForm(editing ? formFrom(editing) : { ...emptyForm(preset?.kind), ...(preset || {}) });
  }, [open, editing, preset]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const isIncome = form.kind === "income";

  // Payments between the first date and today that would be added right away
  const past = useMemo(() => {
    if (editing || !/^\d{4}-\d{2}-\d{2}$/.test(form.start_date)) return [];
    const today = todayDay();
    const until = form.end_date && form.end_date < today ? form.end_date : today;
    return datesBetween(form.start_date, form.frequency, form.start_date, until, 500);
  }, [editing, form.start_date, form.end_date, form.frequency]);

  const kindOptions = editing
    ? KIND_OPTIONS.filter((o) => (o.value === "income") === (editing.kind === "income"))
    : KIND_OPTIONS;

  const submit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(String(form.amount).replace(/\s/g, "").replace(",", "."));
    const found = {};
    if (!form.name.trim()) found.name = tr("Give it a name.");
    if (!(amount > 0)) found.amount = tr("Enter an amount greater than 0.");
    if (!isIncome && !form.label) found.label = tr("Pick a category.");
    if (!form.start_date) found.start_date = tr("Pick a date.");
    if (form.end_date && form.end_date < form.start_date) found.end_date = tr("Must be after the first payment.");
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const data = await saveRecurring(
        {
          kind: form.kind,
          name: form.name.trim(),
          label: isIncome ? form.name.trim() : form.label,
          amount,
          frequency: form.frequency,
          start_date: form.start_date,
          end_date: form.end_date || null,
          note: form.note.trim(),
          backfill: form.backfill,
        },
        editing?.id
      );
      onSaved(data, !!editing);
    } catch (err) {
      toast.error(apiErrorMessage(err));
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteRecurring(editing.id);
      onDeleted(editing);
    } catch (err) {
      toast.error(apiErrorMessage(err));
      setBusy(false);
    }
  };

  const nextHint = editing
    ? isEnded(editing)
      ? tr("This recurring payment has ended.")
      : !editing.active
      ? tr("Paused: nothing is added until you resume it.")
      : tr("Next payment on {date}. Changes apply from then on.", { date: day(editing.next_date) })
    : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="max-w-lg"
      title={editing ? tr("Edit {name}", { name: editing.name }) : tr("New recurring payment")}
      description={editing ? nextHint : tr("Added to your transactions automatically on each due date.")}
      footer={
        confirmDelete ? (
          <>
            <p className="mr-auto text-[13px] text-ink-muted">{tr("Past transactions stay in your history.")}</p>
            <button type="button" className="btn-secondary" onClick={() => setConfirmDelete(false)}>
              {tr("Keep")}
            </button>
            <button type="button" className="btn-danger" onClick={remove} disabled={busy}>
              {busy && <Spinner />} {tr("Delete")}
            </button>
          </>
        ) : (
          <>
            {editing && (
              <button
                type="button"
                className="btn-icon mr-auto hover:bg-rose-50 hover:text-rose-600"
                onClick={() => setConfirmDelete(true)}
                aria-label={tr("Delete recurring payment")}
                title={tr("Delete")}
              >
                <Trash2 className="h-[18px] w-[18px]" />
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={onClose}>
              {tr("Cancel")}
            </button>
            <button type="submit" form="recurring-form" className="btn-primary" disabled={busy}>
              {busy && <Spinner />}
              {editing ? tr("Save") : tr("Add")}
            </button>
          </>
        )
      }
    >
      <form id="recurring-form" onSubmit={submit} className="space-y-5" noValidate>
        {kindOptions.length > 1 && (
          <SegmentedControl
            value={form.kind}
            onChange={(kind) =>
              setForm((f) => ({
                ...f,
                kind,
                label: editing ? f.label || defaultCategory(kind) : defaultCategory(kind),
                name: editing ? f.name : "",
              }))
            }
            options={kindOptions}
          />
        )}

        <Field label={tr("Name")} htmlFor="rec-name" error={errors.name}>
          <input
            id="rec-name"
            value={form.name}
            onChange={set("name")}
            maxLength={100}
            placeholder={isIncome ? tr("e.g. Salary") : form.kind === "bill" ? tr("e.g. Rent") : tr("e.g. Netflix")}
            className={`input ${errors.name ? "input-error" : ""}`}
          />
          {!editing && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {SUGGESTIONS[form.kind].map(([key, category]) => [tr(key), category]).map(([name, category]) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, name, label: category || f.label }))}
                  className={`rounded-full border px-3 py-1 text-[13px] transition-colors ${
                    form.name === name
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-line text-ink-soft hover:bg-canvas"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tr("Amount")} htmlFor="rec-amount" error={errors.amount}>
            <div className="relative">
              <input
                id="rec-amount"
                inputMode="decimal"
                placeholder={tr("0.00")}
                value={form.amount}
                onChange={set("amount")}
                className={`input pr-9 text-lg font-semibold tabular-nums ${errors.amount ? "input-error" : ""}`}
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-faint">€</span>
            </div>
          </Field>
          <Field label={tr("Repeats")}>
            <SegmentedControl
              value={form.frequency}
              onChange={(frequency) => setForm((f) => ({ ...f, frequency }))}
              options={FREQUENCY_OPTIONS}
            />
          </Field>
        </div>

        {!isIncome && (
          <Field label={tr("Category")} error={errors.label}>
            <CategoryGrid value={form.label} onChange={(label) => setForm((f) => ({ ...f, label }))} />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={editing ? tr("Started on") : tr("First payment")} htmlFor="rec-start" error={errors.start_date}>
            <input
              id="rec-start"
              type="date"
              value={form.start_date}
              onChange={set("start_date")}
              className={`input ${errors.start_date ? "input-error" : ""}`}
            />
          </Field>
          <Field label={tr("Ends")} htmlFor="rec-end" error={errors.end_date} hint={tr("Optional")}>
            <input
              id="rec-end"
              type="date"
              value={form.end_date}
              min={form.start_date}
              onChange={set("end_date")}
              className={`input ${errors.end_date ? "input-error" : ""}`}
            />
          </Field>
        </div>

        {past.length > 0 && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-canvas/60 p-3.5 text-sm">
            <input
              type="checkbox"
              checked={form.backfill}
              onChange={(e) => setForm((f) => ({ ...f, backfill: e.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded accent-brand-600"
            />
            <span>
              <span className="font-medium">
                {past.length === 1
                  ? tr("Add the payment since {date}", { date: day(form.start_date) })
                  : tr("Add the {n} payments since {date}", { n: past.length, date: day(form.start_date) })}
              </span>
              <span className="block text-[13px] text-ink-muted">
                {past.length === 1 ? tr("Untick if you already entered it yourself.") : tr("Untick if you already entered them yourself.")}
              </span>
            </span>
          </label>
        )}

        <Field label={tr("Note")} htmlFor="rec-note">
          <input
            id="rec-note"
            value={form.note}
            onChange={set("note")}
            maxLength={255}
            placeholder={tr("Optional")}
            className="input"
          />
        </Field>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------

function RuleRow({ rule, onOpen, onToggle }) {
  const { icon: Icon, color } = metaOf(rule);
  const ended = isEnded(rule);
  const status = ended ? tr("Ended") : !rule.active ? tr("Paused") : tr("Next {date}", { date: day(rule.next_date) });
  const details = [
    FREQUENCY_OPTIONS.find((f) => f.value === rule.frequency)?.label,
    rule.kind !== "income" && categoryName(rule.label),
    status,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li
      className={`group flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-canvas/60 sm:px-5 ${
        isRunning(rule) ? "" : "opacity-60"
      }`}
      onClick={() => onOpen(rule)}
      onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && onOpen(rule)}
      tabIndex={0}
      role="button"
      aria-label={tr("Edit {name}", { name: rule.name })}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `${color}14`, color }}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{rule.name}</p>
        <p className="truncate text-[13px] text-ink-muted">{details}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-[15px] font-semibold tabular-nums ${rule.kind === "income" ? "text-emerald-600" : ""}`}>
          {rule.kind === "income" ? "+" : "−"}
          {formatCurrency(rule.amount)}
        </p>
        <p className="text-[12px] text-ink-muted">{tr("per {per}", { per: PER[rule.frequency] })}</p>
      </div>
      {!ended && (
        <button
          type="button"
          className="btn-icon shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            onToggle(rule);
          }}
          aria-label={rule.active ? tr("Pause {name}", { name: rule.name }) : tr("Resume {name}", { name: rule.name })}
          title={rule.active ? tr("Pause") : tr("Resume")}
        >
          {rule.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      )}
    </li>
  );
}

function Stat({ label, value, sub, tone = "" }) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-[13px] font-medium text-ink-muted">{label}</p>
      <p className={`mt-1 text-xl font-semibold tracking-tight tabular-nums sm:text-[22px] ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[12px] text-ink-muted">{sub}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------

function Recurring() {
  const toast = useToast();
  const { rules, loading, error, reload } = useRecurring();
  const [modal, setModal] = useState(null); // { editing } | { preset } | {}

  const running = rules.filter(isRunning);
  const perMonth = (kind) =>
    running.filter((r) => r.kind === kind).reduce((s, r) => s + monthlyAmount(r), 0);
  const subs = perMonth("subscription");
  const bills = perMonth("bill");
  const income = perMonth("income");
  const next = useMemo(() => upcoming(rules, 30), [rules]);
  const nextOut = next.filter((n) => n.rule.kind !== "income").reduce((s, n) => s + n.rule.amount, 0);

  const handleSaved = ({ created, recurring }, edited) => {
    setModal(null);
    const added = created > 0 ? ` · ${paymentsAdded(created)}` : "";
    const when = recurring && isRunning(recurring) ? ` · ${tr("next on {date}", { date: day(recurring.next_date) })}` : "";
    const name = recurring?.name || tr("Recurring payment");
    toast.success(`${edited ? tr("{name} updated", { name }) : tr("{name} added", { name })}${added || when}`);
  };

  const handleDeleted = (rule) => {
    setModal(null);
    toast.success(tr("{name} deleted", { name: rule.name }));
  };

  const toggle = async (rule) => {
    try {
      const { created } = await setRecurringActive(rule.id, !rule.active);
      toast.success(
        rule.active
          ? tr("{name} paused", { name: rule.name })
          : `${tr("{name} resumed", { name: rule.name })}${created > 0 ? ` · ${paymentsAdded(created)}` : ""}`
      );
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  const quickStart = [
    ["bill", tr("Rent"), "Housing"],
    ["subscription", "Netflix", "Subscriptions"],
    ["income", tr("Salary"), ""],
  ];

  return (
    <>
      <PageHeader
        title={tr("Recurring")}
        subtitle={tr("Subscriptions, bills and income, added to your transactions automatically.")}
        actions={
          rules.length > 0 && (
            <button className="btn-primary" onClick={() => setModal({})}>
              <Plus className="h-4 w-4" /> {tr("New recurring")}
            </button>
          )
        }
      />

      {!loading && !error && <DetectedSubscriptions />}

      {error ? (
        <div className="card">
          <EmptyState
            icon={RefreshCw}
            title={tr("Couldn't load recurring payments")}
            text={error}
            action={<button className="btn-secondary" onClick={reload}>{tr("Try again")}</button>}
          />
        </div>
      ) : loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : rules.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Repeat}
            title={tr("Nothing recurring yet")}
            text={tr("Add your rent, subscriptions or salary once: they'll be added to your transactions on every due date.")}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {quickStart.map(([kind, name, label]) => (
                  <button
                    key={name}
                    className="btn-secondary"
                    onClick={() => setModal({ preset: { kind, name, label } })}
                  >
                    <Plus className="h-4 w-4" /> {name}
                  </button>
                ))}
                <button className="btn-primary" onClick={() => setModal({})}>
                  <Plus className="h-4 w-4" /> {tr("Other")}
                </button>
              </div>
            }
          />
        </div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat label={tr("Subscriptions")} value={formatCurrency(subs)} sub={tr("per month")} />
            <Stat label={tr("Bills")} value={formatCurrency(bills)} sub={tr("per month")} />
            <Stat label={tr("Income")} value={formatCurrency(income)} sub={tr("per month")} tone="text-emerald-600" />
            <Stat
              label={tr("Left after fixed costs")}
              value={formatCurrency(income - subs - bills)}
              sub={tr("per month")}
              tone={income - subs - bills < 0 ? "text-rose-600" : ""}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-6">
              {KIND_SECTIONS.map(({ kind, title, empty }) => {
                const list = rules.filter((r) => r.kind === kind);
                return (
                  <section key={kind} className="card overflow-hidden">
                    <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-5">
                      <h2 className="font-semibold">
                        {title}
                        {list.length > 0 && <span className="ml-2 text-sm font-normal text-ink-muted">{list.length}</span>}
                      </h2>
                      <button
                        className="btn-ghost h-8 px-2.5 text-[13px]"
                        onClick={() => setModal({ preset: { kind, label: defaultCategory(kind) } })}
                      >
                        <Plus className="h-4 w-4" /> {tr("Add")}
                      </button>
                    </div>
                    {list.length === 0 ? (
                      <p className="px-5 py-6 text-center text-sm text-ink-muted">{empty}</p>
                    ) : (
                      <ul className="divide-y divide-line">
                        {list.map((r) => (
                          <RuleRow key={r.id} rule={r} onOpen={(rule) => setModal({ editing: rule })} onToggle={toggle} />
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>

            <aside className="card h-fit overflow-hidden lg:sticky lg:top-10">
              <div className="border-b border-line px-5 py-3.5">
                <h2 className="font-semibold">{tr("Next 30 days")}</h2>
                <p className="text-[13px] text-ink-muted">
                  {next.length === 0 ? tr("Nothing planned.") : tr("{amount} going out", { amount: formatCurrency(nextOut) })}
                </p>
              </div>
              {next.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-ink-muted">
                  <CalendarClock className="mx-auto mb-2 h-5 w-5 text-ink-faint" />
                  {tr("No payment due in the next 30 days.")}
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {next.slice(0, 12).map(({ rule, date }) => {
                    const { icon: Icon, color } = metaOf(rule);
                    return (
                      <li key={`${rule.id}-${date}`} className="flex items-center gap-3 px-5 py-2.5">
                        <Icon className="h-4 w-4 shrink-0" style={{ color }} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{rule.name}</p>
                          <p className="text-[12px] text-ink-muted">{day(date)}</p>
                        </div>
                        <p
                          className={`shrink-0 text-sm font-medium tabular-nums ${
                            rule.kind === "income" ? "text-emerald-600" : ""
                          }`}
                        >
                          {rule.kind === "income" ? "+" : "−"}
                          {formatCurrency(rule.amount)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </aside>
          </div>
        </>
      )}

      <RecurringModal
        open={!!modal}
        onClose={() => setModal(null)}
        editing={modal?.editing || null}
        preset={modal?.preset || null}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
      />
    </>
  );
}

export default Recurring;
