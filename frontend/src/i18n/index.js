import { useEffect, useState } from "react";
import fr from "./fr.json";

// Two languages. The English text is the key: t("Sign in") shows "Sign in" in
// English and its entry in fr.json in French (or the English text if missing).
// Placeholders: t("Hello {name}", { name }).
export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
];
const DICTIONARIES = { fr };
const STORAGE_KEY = "bt:lang";

const detect = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    /* storage blocked: follow the browser */
  }
  return (navigator.language || "en").toLowerCase().startsWith("fr") ? "fr" : "en";
};

let current = detect();
document.documentElement.lang = current;

export const getLang = () => current;

// Locale for dates and amounts
export const locale = () => (current === "fr" ? "fr-FR" : "en-GB");

export function t(text, vars) {
  let out = DICTIONARIES[current]?.[text] ?? text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return out;
}

const listeners = new Set();

export function setLang(code) {
  if (code === current) return;
  current = code;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* not saved: this visit only */
  }
  document.documentElement.lang = code;
  listeners.forEach((fn) => fn(code));
}

// Current language; the component re-renders when it changes.
export function useLang() {
  const [lang, setState] = useState(current);
  useEffect(() => {
    listeners.add(setState);
    return () => listeners.delete(setState);
  }, []);
  return lang;
}
