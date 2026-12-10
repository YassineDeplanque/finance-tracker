import {
  Home,
  ShoppingCart,
  UtensilsCrossed,
  Car,
  ShoppingBag,
  Clapperboard,
  HeartPulse,
  GraduationCap,
  Receipt,
  Plane,
  Repeat,
  CircleDashed,
  Wallet,
} from "lucide-react";
import { t } from "../i18n";

export const EXPENSE_CATEGORIES = [
  "Housing",
  "Groceries",
  "Dining",
  "Transport",
  "Shopping",
  "Entertainment",
  "Health",
  "Education",
  "Bills & Utilities",
  "Travel",
  "Subscriptions",
  "Other",
];

const META = {
  Housing: { icon: Home, color: "#3b66f5" },
  Groceries: { icon: ShoppingCart, color: "#10b981" },
  Food: { icon: ShoppingCart, color: "#10b981" },
  Dining: { icon: UtensilsCrossed, color: "#f59e0b" },
  Restaurant: { icon: UtensilsCrossed, color: "#f59e0b" },
  Transport: { icon: Car, color: "#06b6d4" },
  Shopping: { icon: ShoppingBag, color: "#ec4899" },
  Entertainment: { icon: Clapperboard, color: "#8b5cf6" },
  Health: { icon: HeartPulse, color: "#ef4444" },
  Education: { icon: GraduationCap, color: "#14b8a6" },
  "Bills & Utilities": { icon: Receipt, color: "#64748b" },
  Travel: { icon: Plane, color: "#0ea5e9" },
  Subscriptions: { icon: Repeat, color: "#a855f7" },
  Other: { icon: CircleDashed, color: "#94a3b8" },
};

const FALLBACK_COLORS = ["#f97316", "#84cc16", "#22d3ee", "#e879f9", "#facc15"];

export const categoryMeta = (name, index = 0) =>
  META[name] || {
    icon: CircleDashed,
    color: FALLBACK_COLORS[index % FALLBACK_COLORS.length],
  };

export const incomeMeta = { icon: Wallet, color: "#10b981" };

// Shown name of a category. Categories are stored in English; the user's own
// categories (not in the list) are shown as typed.
export const categoryName = (name) => t(name);
