import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, KeyRound, MessageSquare } from "lucide-react";
import ImportRules from "../components/ImportRules";
import RecoveryKeyCard from "../components/RecoveryKeyCard";
import api, { apiErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Field, Modal, PageHeader, PasswordInput, Spinner } from "../components/ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Section({ title, description, children, tone }) {
  return (
    <section className={`card grid gap-6 p-5 sm:p-6 lg:grid-cols-[260px_1fr] ${tone === "danger" ? "border-rose-200" : ""}`}>
      <div>
        <h2 className={`font-semibold tracking-tight ${tone === "danger" ? "text-rose-700" : ""}`}>{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      <div className="max-w-lg">{children}</div>
    </section>
  );
}

function ProfileForm() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user?.name || "", lastname: user?.lastname || "", email: user?.email || "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const changed =
    form.name.trim() !== (user?.name || "") ||
    form.lastname.trim() !== (user?.lastname || "") ||
    form.email.trim() !== (user?.email || "");

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = "Enter your first name.";
    if (!form.lastname.trim()) found.lastname = "Enter your last name.";
    if (!EMAIL_RE.test(form.email.trim())) found.email = "Enter a valid email address.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const res = await api.put("/user/me", {
        name: form.name.trim(),
        lastname: form.lastname.trim(),
        email: form.email.trim(),
      });
      updateUser(res.data.user);
      toast.success("Profile updated");
    } catch (err) {
      if (err.response?.status === 409) setErrors({ email: "An account already exists with this email." });
      else toast.error(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <Field label="First name" htmlFor="s-name" error={errors.name}>
          <input id="s-name" autoComplete="given-name" value={form.name} onChange={set("name")} className={`input ${errors.name ? "input-error" : ""}`} />
        </Field>
        <Field label="Last name" htmlFor="s-lastname" error={errors.lastname}>
          <input id="s-lastname" autoComplete="family-name" value={form.lastname} onChange={set("lastname")} className={`input ${errors.lastname ? "input-error" : ""}`} />
        </Field>
      </div>
      <Field label="Email" htmlFor="s-email" error={errors.email}>
        <input id="s-email" type="email" autoComplete="email" value={form.email} onChange={set("email")} className={`input ${errors.email ? "input-error" : ""}`} />
      </Field>
      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={saving || !changed}>
          {saving && <Spinner />}
          Save changes
        </button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!current) found.current = "Enter your current password.";
    if (next.length < 8) found.next = "Use at least 8 characters.";
    else if (next === current) found.next = "Choose a password different from the current one.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await api.put("/user/me/password", { currentPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      toast.success("Password changed");
    } catch (err) {
      if (err.response?.status === 400) setErrors({ current: apiErrorMessage(err) });
      else toast.error(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Current password" htmlFor="s-current" error={errors.current}>
        <PasswordInput id="s-current" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} invalid={!!errors.current} />
      </Field>
      <Field label="New password" htmlFor="s-new" error={errors.next} hint="At least 8 characters.">
        <PasswordInput id="s-new" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} invalid={!!errors.next} />
      </Field>
      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={saving || !current || !next}>
          {saving && <Spinner />}
          Update password
        </button>
      </div>
    </form>
  );
}

function RecoveryKey() {
  const { user } = useAuth();
  const [hasKey, setHasKey] = useState(null);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newKey, setNewKey] = useState("");

  useEffect(() => {
    api.get("/user/me").then((res) => setHasKey(Boolean(res.data.hasRecoveryKey))).catch(() => {});
  }, []);

  const close = () => {
    setOpen(false);
    setPassword("");
    setError("");
    setNewKey("");
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!password) return setError("Enter your password.");
    setSaving(true);
    setError("");
    try {
      const res = await api.post("/user/me/recovery-key", { password });
      setNewKey(res.data.recoveryKey);
      setHasKey(true);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 text-sm">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${hasKey === false ? "bg-amber-50 text-amber-600" : "bg-brand-50 text-brand-600"}`}>
          <KeyRound className="h-[18px] w-[18px]" />
        </span>
        <p className="text-ink-muted">
          {hasKey === false
            ? "You don't have a recovery key yet. Create one so you can reset your password even without email."
            : "A recovery key is set. Lost it? Create a new one: the old one stops working."}
        </p>
      </div>
      <div className="flex justify-end">
        <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
          {hasKey === false ? "Create a recovery key" : "Create a new key"}
        </button>
      </div>

      <Modal
        open={open}
        onClose={close}
        title={newKey ? "Your new recovery key" : "Create a new recovery key"}
        description={newKey ? undefined : "Your current key, if you have one, will stop working."}
      >
        {newKey ? (
          <RecoveryKeyCard recoveryKey={newKey} email={user?.email} onContinue={close} continueLabel="Done" />
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Password" htmlFor="rk-password" error={error}>
              <PasswordInput
                id="rk-password"
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                invalid={!!error}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={close}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving || !password}>
                {saving && <Spinner />}
                Create key
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

function DeleteAccount() {
  const { logout } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const close = () => {
    if (deleting) return;
    setOpen(false);
    setPassword("");
    setError("");
  };

  const confirm = async (e) => {
    e.preventDefault();
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    setDeleting(true);
    try {
      await api.delete("/user/me", { data: { password } });
      logout(); // ProtectedRoutes then goes to the home page
      toast.success("Your account has been deleted");
    } catch (err) {
      setError(apiErrorMessage(err));
      setDeleting(false);
    }
  };

  return (
    <>
      <button type="button" className="btn border border-rose-200 bg-white text-rose-600 hover:bg-rose-50" onClick={() => setOpen(true)}>
        Delete my account
      </button>

      <Modal
        open={open}
        onClose={close}
        title="Delete your account?"
        description="All your transactions and budgets will be permanently deleted. This can't be undone."
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={close} disabled={deleting}>
              Cancel
            </button>
            <button type="submit" form="delete-account" className="btn-danger" disabled={deleting}>
              {deleting && <Spinner />}
              Delete account
            </button>
          </>
        }
      >
        <form id="delete-account" onSubmit={confirm} noValidate>
          <div className="mb-4 flex gap-3 rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Tip: export your transactions as CSV first if you want to keep a copy.
          </div>
          <Field label="Your password" htmlFor="d-password" error={error}>
            <PasswordInput id="d-password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!error} />
          </Field>
        </form>
      </Modal>
    </>
  );
}

function Settings() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your account, security and import rules." />
      <div className="space-y-6">
        <Section title="Profile" description="Your name and the email you sign in with.">
          <ProfileForm key={`${user?.name}|${user?.lastname}|${user?.email}`} />
        </Section>
        <Section title="Password" description="Use a long password you don't use anywhere else.">
          <PasswordForm />
        </Section>
        <Section
          title="Recovery key"
          description="Lets you choose a new password if you forget yours, even without access to your email."
        >
          <RecoveryKey />
        </Section>
        <Section
          title="Import categories"
          description="What BlueTrack learnt from your statement imports. Change or forget a rule here."
        >
          <ImportRules />
        </Section>
        <Section title="Feedback" description="A bug, an idea? We read everything.">
          <Link to="/contact" className="btn-secondary w-fit">
            <MessageSquare className="h-4 w-4" /> Send feedback <ArrowRight className="h-4 w-4" />
          </Link>
        </Section>
        <Section
          title="Delete account"
          description="Permanently remove your account and all of its data."
          tone="danger"
        >
          <DeleteAccount />
        </Section>
      </div>
    </>
  );
}

export default Settings;
