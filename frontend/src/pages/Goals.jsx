import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Check, Minus, PiggyBank, Plus, RefreshCw, Trash2 } from "lucide-react";
import api, { apiErrorMessage } from "../api/axios";
import { useToast } from "../context/ToastContext";
import { formatCurrency, formatDate } from "../lib/format";
import { dayToDate, todayDay } from "../lib/recurring";
import { EmptyState, Field, Modal, PageHeader, Skeleton, Spinner } from "../components/ui";
import { t as tr } from "../i18n";

const COLORS = ["#3b66f5", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#06b6d4", "#ef4444", "#64748b"];
const IDEAS = [
  // names translated when shown: tr(name)
  ["Emergency fund", 3000],
  ["Holidays", 1200],
  ["New laptop", 1000],
  ["Driving licence", 1500],
];

const parseMoney = (v) => parseFloat(String(v).replace(/\s/g, "").replace(",", "."));

// Whole months from today to the deadline (at least 1 while it is ahead)
function monthsLeft(deadline) {
  const today = dayToDate(todayDay());
  const end = dayToDate(deadline);
  if (end < today) return 0;
  return Math.max(1, (end.getFullYear() - today.getFullYear()) * 12 + end.getMonth() - today.getMonth());
}

// "Put 125 € aside a month to make it" / "On track" / "Done"
function plan(goal) {
  const left = Math.max(0, goal.target - goal.saved);
  if (left === 0) return { done: true, text: tr("Goal reached") };
  if (!goal.deadline) return { text: tr("{amount} to go", { amount: formatCurrency(left) }) };
  const months = monthsLeft(goal.deadline);
  if (months === 0) return { late: true, text: tr("Deadline passed · {amount} to go", { amount: formatCurrency(left) }) };
  return { perMonth: left / months, text: tr("{amount} a month to make it", { amount: formatCurrency(Math.ceil(left / months)) }) };
}

function useGoals() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    setError("");
    try {
      const res = await api.get("/goal");
      setGoals(res.data.map((g) => ({ ...g, target: Number(g.target), saved: Number(g.saved) })));
    } catch (err) {
      setError(apiErrorMessage(err, tr("Couldn't load your goals.")));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { goals, loading, error, reload };
}

// ---------------------------------------------------------------------------

function GoalModal({ open, onClose, editing, preset, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setConfirmDelete(false);
    setForm(
      editing
        ? { name: editing.name, target: String(editing.target), deadline: editing.deadline || "", color: editing.color, saved: "" }
        : { name: preset?.name || "", target: preset?.target ? String(preset.target) : "", deadline: "", color: COLORS[0], saved: "" }
    );
  }, [open, editing, preset]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const target = parseMoney(form.target);
    const saved = form.saved ? parseMoney(form.saved) : 0;
    const found = {};
    if (!form.name.trim()) found.name = tr("Give your goal a name.");
    if (!(target > 0)) found.target = tr("Enter an amount greater than 0.");
    if (form.saved && !(saved >= 0)) found.saved = tr("Enter a valid amount.");
    if (form.deadline && form.deadline < todayDay() && !editing) found.deadline = tr("Pick a date in the future.");
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = { name: form.name.trim(), target, deadline: form.deadline || null, color: form.color, saved };
      if (editing) await api.put(`/goal/${editing.id}`, body);
      else await api.post("/goal", body);
      toast.success(editing ? tr("Goal updated") : tr("Goal added"));
      onSaved();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/goal/${editing.id}`);
      toast.success(tr("{name} deleted", { name: editing.name }));
      onSaved();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? tr("Edit goal") : tr("New savings goal")}
      description={tr("Money you put aside for something. It doesn't count as spending.")}
      footer={
        confirmDelete ? (
          <>
            <span className="mr-auto text-sm text-ink-soft">{tr("Delete this goal?")}</span>
            <button type="button" className="btn-secondary" onClick={() => setConfirmDelete(false)}>
              {tr("Keep it")}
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
                aria-label={tr("Delete goal")}
                title={tr("Delete goal")}
              >
                <Trash2 className="h-[18px] w-[18px]" />
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={onClose}>
              {tr("Cancel")}
            </button>
            <button type="submit" form="goal-form" className="btn-primary" disabled={busy}>
              {busy && <Spinner />}
              {editing ? tr("Save") : tr("Add goal")}
            </button>
          </>
        )
      }
    >
      <form id="goal-form" onSubmit={submit} className="space-y-5" noValidate>
        <Field label={tr("Name")} error={errors.name} htmlFor="goal-name">
          <input id="goal-name" className="input" value={form.name || ""} onChange={set("name")} placeholder={tr("Holidays in Portugal")} maxLength={100} autoFocus />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={tr("Target")} error={errors.target} htmlFor="goal-target">
            <div className="relative">
              <input id="goal-target" className="input pr-8" inputMode="decimal" value={form.target || ""} onChange={set("target")} placeholder="1200" />
              <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-ink-muted">€</span>
            </div>
          </Field>
          <Field label={tr("By (optional)")} error={errors.deadline} htmlFor="goal-deadline">
            <input id="goal-deadline" type="date" className="input" value={form.deadline || ""} onChange={set("deadline")} />
          </Field>
        </div>
        {!editing && (
          <Field label={tr("Already saved (optional)")} error={errors.saved} htmlFor="goal-saved">
            <div className="relative">
              <input id="goal-saved" className="input pr-8" inputMode="decimal" value={form.saved || ""} onChange={set("saved")} placeholder="0" />
              <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-ink-muted">€</span>
            </div>
          </Field>
        )}
        <div>
          <span className="label">{tr("Colour")}</span>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm((f) => ({ ...f, color: c }))}
                className={`grid h-8 w-8 place-items-center rounded-full ring-offset-2 ${form.color === c ? "ring-2 ring-ink/70" : ""}`}
                style={{ backgroundColor: c }}
                aria-label={tr("Colour {color}", { color: c })}
              >
                {form.color === c && <Check className="h-4 w-4 text-white" />}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------

function MoneyModal({ goal, mode, onClose, onDone }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const adding = mode === "add";

  useEffect(() => {
    setAmount("");
    setError("");
  }, [goal, mode]);

  const submit = async (e) => {
    e.preventDefault();
    const value = parseMoney(amount);
    if (!(value > 0)) return setError(tr("Enter an amount greater than 0."));
    if (!adding && value > goal.saved) return setError(tr("There is {amount} in this goal.", { amount: formatCurrency(goal.saved) }));
    setBusy(true);
    try {
      const res = await api.post(`/goal/${goal.id}/money`, { amount: adding ? value : -value });
      const g = res.data.goal;
      if (adding && Number(g.saved) >= Number(g.target) && goal.saved < goal.target) toast.success(`🎉 ${tr("{name}: goal reached!", { name: goal.name })}`);
      else
        toast.success(
          adding
            ? tr("{amount} put aside for {name}", { amount: formatCurrency(value), name: goal.name })
            : tr("{amount} taken out of {name}", { amount: formatCurrency(value), name: goal.name })
        );
      onDone();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const left = goal ? Math.max(0, goal.target - goal.saved) : 0;

  return (
    <Modal
      open={!!goal}
      onClose={onClose}
      title={adding ? tr("Put money aside") : tr("Take money out")}
      description={goal ? `${goal.name} · ${tr("{saved} of {target}", { saved: formatCurrency(goal.saved), target: formatCurrency(goal.target) })}` : ""}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr("Cancel")}
          </button>
          <button type="submit" form="money-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner />}
            {adding ? tr("Add") : tr("Take out")}
          </button>
        </>
      }
    >
      <form id="money-form" onSubmit={submit} noValidate>
        <Field label={tr("Amount")} error={error} htmlFor="money-amount">
          <div className="relative">
            <input id="money-amount" className="input pr-8" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
            <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-ink-muted">€</span>
          </div>
        </Field>
        {adding && goal && (
          <div className="mt-3 flex flex-wrap gap-2">
            {[...new Set([20, 50, 100, Math.ceil(plan(goal).perMonth || 0), Math.ceil(left)])]
              .filter((v) => v > 0 && v <= Math.max(left, 20))
              .sort((a, b) => a - b)
              .map((v) => (
                <button key={v} type="button" className="btn-secondary h-8 px-3 text-[13px]" onClick={() => setAmount(String(v))}>
                  {v === Math.ceil(left) ? tr("All that's left · {amount}", { amount: formatCurrency(v) }) : formatCurrency(v)}
                </button>
              ))}
          </div>
        )}
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------

function GoalCard({ goal, onEdit, onMoney }) {
  const ratio = Math.min(1, goal.saved / goal.target);
  const p = plan(goal);
  return (
    <article className="card flex flex-col p-5">
      <button className="flex items-start gap-3 text-left" onClick={() => onEdit(goal)} title={tr("Edit goal")}>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: goal.color }}>
          {p.done ? <Check className="h-5 w-5" /> : <PiggyBank className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{goal.name}</h3>
          <p className="flex items-center gap-1 text-[13px] text-ink-muted">
            {goal.deadline ? (
              <>
                <CalendarDays className="h-3.5 w-3.5" /> {tr("by {date}", { date: formatDate(dayToDate(goal.deadline)) })}
              </>
            ) : (
              tr("No deadline")
            )}
          </p>
        </div>
        <span className="text-sm font-semibold tabular-nums">{Math.floor(ratio * 100)}%</span>
      </button>

      <div className="mt-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-lg font-semibold tabular-nums">{formatCurrency(goal.saved)}</span>
          <span className="text-ink-muted tabular-nums">{tr("of {amount}", { amount: formatCurrency(goal.target) })}</span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-canvas">
          <div className="h-full rounded-full transition-all" style={{ width: `${ratio * 100}%`, backgroundColor: goal.color }} />
        </div>
        <p className={`mt-2 text-[13px] ${p.done ? "font-medium text-emerald-600" : p.late ? "text-rose-600" : "text-ink-muted"}`}>{p.text}</p>
      </div>

      <div className="mt-4 flex gap-2 pt-1">
        <button className="btn-secondary h-9 flex-1 text-[13px]" onClick={() => onMoney(goal, "take")} disabled={goal.saved <= 0}>
          <Minus className="h-4 w-4" /> {tr("Take out")}
        </button>
        <button className="btn-primary h-9 flex-1 text-[13px]" onClick={() => onMoney(goal, "add")}>
          <Plus className="h-4 w-4" /> {tr("Add money")}
        </button>
      </div>
    </article>
  );
}

function Goals() {
  const { goals, loading, error, reload } = useGoals();
  const [modal, setModal] = useState(null); // { editing? , preset? }
  const [money, setMoney] = useState(null); // { goal, mode }

  const saved = goals.reduce((s, g) => s + g.saved, 0);
  const target = goals.reduce((s, g) => s + g.target, 0);
  const monthly = goals.reduce((s, g) => s + (plan(g).perMonth || 0), 0);

  return (
    <>
      <PageHeader
        title={tr("Savings goals")}
        subtitle={tr("Put money aside for what matters, and see how much to save each month.")}
        actions={
          goals.length > 0 && (
            <button className="btn-primary" onClick={() => setModal({})}>
              <Plus className="h-4 w-4" /> {tr("New goal")}
            </button>
          )
        }
      />

      {error ? (
        <div className="card">
          <EmptyState icon={RefreshCw} title={tr("Couldn't load your goals")} text={error} action={<button className="btn-secondary" onClick={reload}>{tr("Try again")}</button>} />
        </div>
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={PiggyBank}
            title={tr("No savings goal yet")}
            text={tr("Holidays, a new laptop, a safety net… Set a target and a date: we'll tell you how much to put aside each month.")}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {IDEAS.map(([key, amount]) => [tr(key), amount]).map(([name, amount]) => (
                  <button key={name} className="btn-secondary" onClick={() => setModal({ preset: { name, target: amount } })}>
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
          <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <div className="card p-4 sm:p-5">
              <p className="text-sm font-medium text-ink-muted">{tr("Saved")}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{formatCurrency(saved)}</p>
              <p className="text-[13px] text-ink-muted">{tr("of {amount}", { amount: formatCurrency(target) })}</p>
            </div>
            <div className="card p-4 sm:p-5">
              <p className="text-sm font-medium text-ink-muted">{tr("To put aside")}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{formatCurrency(Math.ceil(monthly))}</p>
              <p className="text-[13px] text-ink-muted">{tr("per month, to meet every deadline")}</p>
            </div>
            <div className="card col-span-2 p-4 sm:p-5 lg:col-span-1">
              <p className="text-sm font-medium text-ink-muted">{tr("Goals reached")}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">
                {goals.filter((g) => g.saved >= g.target).length} / {goals.length}
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {goals.map((g) => (
              <GoalCard key={g.id} goal={g} onEdit={(goal) => setModal({ editing: goal })} onMoney={(goal, mode) => setMoney({ goal, mode })} />
            ))}
          </div>
        </>
      )}

      <GoalModal
        open={!!modal}
        editing={modal?.editing}
        preset={modal?.preset}
        onClose={() => setModal(null)}
        onSaved={() => {
          setModal(null);
          reload();
        }}
      />
      <MoneyModal
        goal={money?.goal}
        mode={money?.mode}
        onClose={() => setMoney(null)}
        onDone={() => {
          setMoney(null);
          reload();
        }}
      />
    </>
  );
}

export default Goals;
