import { useRef, useState } from "react";
import emailjs from "@emailjs/browser";
import { Bug, CheckCircle2, Lightbulb, MessageCircle, Send } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { PageHeader, Spinner } from "../components/ui";
import { t } from "../i18n";

const serviceId = process.env.REACT_APP_EMAILJS_SERVICE_ID;
const templateId = process.env.REACT_APP_EMAILJS_TEMPLATE_ID;
const publicKey = process.env.REACT_APP_EMAILJS_PUBLIC_KEY;

const TOPICS = [
  { value: "Bug", get label() { return t("Report a bug"); }, icon: Bug },
  { value: "Idea", get label() { return t("Suggest an idea"); }, icon: Lightbulb },
  { value: "Other", get label() { return t("Something else"); }, icon: MessageCircle },
];

function Contact() {
  const form = useRef();
  const { user } = useAuth();
  const toast = useToast();

  const [topic, setTopic] = useState("Bug");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const sendEmail = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    if (!serviceId || !templateId || !publicKey) {
      toast.error(t("Feedback isn't configured yet (missing EmailJS keys)."));
      return;
    }

    setSending(true);
    try {
      await emailjs.sendForm(serviceId, templateId, form.current, { publicKey });
      setSent(true);
      setMessage("");
    } catch (err) {
      console.error("EmailJS error", err);
      toast.error(t("Your message couldn't be sent. Please try again."));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <PageHeader title={t("Feedback")} subtitle={t("Found a bug or have an idea? I read every message.")} />

      <div className="card max-w-2xl p-6 sm:p-8">
        {sent ? (
          <div className="flex flex-col items-center py-8 text-center animate-slide-up">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h2 className="mt-5 text-lg font-semibold">{t("Thanks for your message!")}</h2>
            <p className="mt-1 max-w-sm text-sm text-ink-muted">
              {t("Your feedback helps make BlueTrack better. I'll get back to you if needed.")}
            </p>
            <button className="btn-secondary mt-6" onClick={() => setSent(false)}>
              {t("Send another message")}
            </button>
          </div>
        ) : (
          <form ref={form} onSubmit={sendEmail} className="space-y-6">
            <input type="hidden" name="topic" value={topic} />
            <input type="hidden" name="user_email" value={user?.email || ""} />

            <div>
              <p className="label">{t("What is it about?")}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {TOPICS.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTopic(value)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium transition-colors ${
                      topic === value
                        ? "border-brand-500 bg-brand-50 text-brand-700"
                        : "border-line text-ink-soft hover:bg-canvas"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="message" className="label">
                {t("Message")}
              </label>
              <textarea
                id="message"
                name="message"
                rows="6"
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  topic === "Bug"
                    ? t("What happened, and what did you expect instead?")
                    : t("Tell me what you have in mind…")
                }
                className="input h-auto resize-none py-3"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <p className="text-[13px] text-ink-muted">{t("Sent from {email}", { email: user?.email || t("your account") })}</p>
              <button type="submit" className="btn-primary" disabled={sending || !message.trim()}>
                {sending ? <Spinner /> : <Send className="h-4 w-4" />}
                {t("Send message")}
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}

export default Contact;
