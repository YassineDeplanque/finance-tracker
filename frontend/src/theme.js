import { useEffect, useState } from "react";

// Light or dark look. The choice is "system" (follow the phone / computer),
// "light" or "dark", kept on the device. public/index.html applies it before
// the page shows, so there is no white flash.
const STORAGE_KEY = "bt:theme";
const CHOICES = ["system", "light", "dark"];
const media = window.matchMedia?.("(prefers-color-scheme: dark)");

const read = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (CHOICES.includes(saved)) return saved;
  } catch {
    /* storage blocked: follow the system */
  }
  return "system";
};

let choice = read();
const resolve = () => (choice === "system" ? (media?.matches ? "dark" : "light") : choice);
let current = resolve();

const listeners = new Set();

function apply() {
  current = resolve();
  const root = document.documentElement;
  root.classList.toggle("dark", current === "dark");
  root.style.colorScheme = current;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", current === "dark" ? "#0f1115" : "#ffffff");
  listeners.forEach((fn) => fn({ choice, theme: current }));
}

apply();
media?.addEventListener?.("change", () => choice === "system" && apply());

export const getTheme = () => current;

export function setThemeChoice(next) {
  if (!CHOICES.includes(next)) return;
  choice = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* not saved: this visit only */
  }
  apply();
}

// { choice: "system" | "light" | "dark", theme: "light" | "dark" }; re-renders on change.
export function useTheme() {
  const [state, setState] = useState({ choice, theme: current });
  useEffect(() => {
    listeners.add(setState);
    setState({ choice, theme: current });
    return () => listeners.delete(setState);
  }, []);
  return state;
}

// Colors for Chart.js, which can't read CSS classes.
export const chartColors = () =>
  current === "dark"
    ? { grid: "#262a33", tick: "#7d8494", tickStrong: "#c3c7d0", surface: "#171a21", tooltip: "#2a2f3a" }
    : { grid: "#eef0f3", tick: "#9aa0ad", tickStrong: "#4b5160", surface: "#ffffff", tooltip: "#0b0d12" };
