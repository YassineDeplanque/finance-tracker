// Reading bank statements (CSV or OFX) in the browser: the file never leaves
// the device, only the lines the user imports are sent to the API.

// ---------------------------------------------------------------------------
// File → text

// French banks often export in Windows-1252: try UTF-8 first, then fall back.
export async function readFileText(file) {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer).replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

export const isOfx = (text) => /<OFX>|OFXHEADER/i.test(text.slice(0, 2000));

// ---------------------------------------------------------------------------
// Small helpers

// Short stable id from a string (two 32-bit FNV-1a hashes)
function hash(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x5bd1e995);
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}

const pad = (n) => String(n).padStart(2, "0");

// "03/12/2026", "03/12/26", "2026-12-03", "03.12.2026", "20261203" → "2026-12-03"
export function parseDay(value) {
  const s = String(value || "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  return null;
}
function valid(y, mo, d) {
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

// "-1 234,56 €", "1,234.56", "+12.5", "(12,00)" → number (NaN if not a number)
export function parseAmount(value) {
  let s = String(value ?? "").trim();
  if (!s) return NaN;
  let negative = /^\(.*\)$/.test(s) || /-/.test(s);
  s = s.replace(/[^\d.,]/g, "");
  if (!s) return NaN;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // the last separator is the decimal one
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma > -1) {
    s = s.replace(/,(?=\d{3}(\D|$))(?!\d{1,2}$)/g, "").replace(",", ".");
  }
  const n = parseFloat(s);
  return negative ? -n : n;
}

// ---------------------------------------------------------------------------
// CSV

function detectSeparator(lines) {
  const sample = lines.slice(0, 20).join("\n");
  const count = (c) => sample.split(c).length - 1;
  return [";", ",", "\t", "|"].sort((a, b) => count(b) - count(a))[0];
}

// RFC 4180 style: quotes, doubled quotes, separators and line breaks inside quotes
export function parseCsv(text, separator) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === separator) {
      row.push(cell.trim());
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const HEADER_WORDS = {
  date: ["date operation", "date d'operation", "date de l'operation", "date", "dateop", "date op", "date comptable", "date valeur", "dateval", "booking date"],
  description: ["libelle", "libelle operation", "libelle simplifie", "description", "detail", "intitule", "label", "operation", "nature", "beneficiaire", "payee", "memo"],
  amount: ["montant", "montant(euros)", "montant (eur)", "amount", "somme"],
  debit: ["debit", "debit euros", "debit (eur)", "sortie", "depense"],
  credit: ["credit", "credit euros", "credit (eur)", "entree", "recette"],
};

// Which column holds what, guessed from the header (or from the values).
function guessColumns(header, sample) {
  const h = header.map(norm);
  const find = (key, exclude = []) => {
    const words = HEADER_WORDS[key];
    // exact name first, then "contains"
    let i = h.findIndex((x, idx) => !exclude.includes(idx) && words.includes(x));
    if (i === -1) i = h.findIndex((x, idx) => !exclude.includes(idx) && words.some((w) => x.startsWith(w) || x.includes(w)));
    return i;
  };
  const date = find("date");
  const debit = find("debit");
  const credit = find("credit", [debit]);
  const amount = find("amount", [date, debit, credit]);
  let description = find("description", [date, amount, debit, credit]);

  // No usable header: look at the values instead
  const cols = header.map((_, i) => sample.map((r) => r[i] || ""));
  const isDates = (i) => cols[i].filter(Boolean).every((v) => parseDay(v));
  const isAmounts = (i) => cols[i].filter(Boolean).every((v) => !parseDay(v) && !Number.isNaN(parseAmount(v)));
  const result = { date, description, amount: debit > -1 && credit > -1 ? -1 : amount, debit, credit };
  if (result.date === -1) result.date = cols.findIndex((_, i) => isDates(i));
  if (result.amount === -1 && (result.debit === -1 || result.credit === -1)) {
    result.debit = -1;
    result.credit = -1;
    // last numeric column that isn't the date: usually the amount (balance columns come after, rarely)
    result.amount = cols.findIndex((_, i) => i !== result.date && cols[i].some(Boolean) && isAmounts(i));
  }
  if (description === -1) {
    // the longest text column
    let best = -1;
    let bestLen = 0;
    cols.forEach((c, i) => {
      if ([result.date, result.amount, result.debit, result.credit].includes(i)) return;
      const len = c.reduce((s, v) => s + v.length, 0);
      if (len > bestLen) {
        best = i;
        bestLen = len;
      }
    });
    description = best;
  }
  result.description = description;
  return result;
}

/**
 * Reads a CSV statement. Returns { columns, header, rows (raw cells), mapping }.
 * Banks often put the account details above the table: the header is the
 * first line that looks like one.
 */
export function readCsv(text) {
  const lines = text.split(/\r?\n/);
  const separator = detectSeparator(lines);
  const all = parseCsv(text, separator);
  const width = Math.max(...all.slice(0, 50).map((r) => r.length));

  let headerIndex = all.findIndex(
    (r) => r.length >= 2 && r.some((c) => HEADER_WORDS.date.includes(norm(c))) && r.some((c) => {
      const n = norm(c);
      return [...HEADER_WORDS.amount, ...HEADER_WORDS.debit, ...HEADER_WORDS.credit].some((w) => n.startsWith(w));
    })
  );
  let hasHeader = headerIndex > -1;
  if (!hasHeader) {
    const firstDated = all.findIndex((r) => r.length >= Math.min(3, width) && r.some((c) => parseDay(c)));
    const above = all[firstDated - 1];
    // a line of words with as many columns, just above the first dated line
    if (firstDated > 0 && above.length === all[firstDated].length && above.every((c) => !parseDay(c) && Number.isNaN(parseAmount(c)))) {
      hasHeader = true;
      headerIndex = firstDated - 1;
    } else headerIndex = Math.max(firstDated, 0);
  }

  const header = hasHeader ? all[headerIndex] : all[headerIndex].map((_, i) => `Column ${i + 1}`);
  const rows = all.slice(hasHeader ? headerIndex + 1 : headerIndex).filter((r) => r.length >= 2);
  const mapping = guessColumns(header, rows.slice(0, 30));
  return { header, rows, mapping };
}

/**
 * Turns CSV cells into statement lines with the chosen mapping:
 * { date, description, amount } where amount < 0 is money going out.
 */
export function csvLines(rows, mapping) {
  const out = [];
  for (const r of rows) {
    const date = parseDay(r[mapping.date]);
    let amount = NaN;
    if (mapping.amount > -1) amount = parseAmount(r[mapping.amount]);
    else if (mapping.debit > -1 || mapping.credit > -1) {
      const debit = Math.abs(parseAmount(r[mapping.debit]) || 0);
      const credit = Math.abs(parseAmount(r[mapping.credit]) || 0);
      amount = credit - debit;
    }
    const description = String(r[mapping.description] || "").replace(/\s+/g, " ").trim();
    if (!date || !Number.isFinite(amount) || amount === 0) continue;
    out.push({ date, description, amount: Math.round(amount * 100) / 100 });
  }
  return withIds(out, "csv");
}

// ---------------------------------------------------------------------------
// OFX (SGML or XML): one <STMTTRN> per line

export function readOfx(text) {
  const tag = (block, name) => {
    const m = block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, "i"));
    return m ? m[1].trim() : "";
  };
  const account = tag(text, "ACCTID");
  const out = [];
  const blocks = text.match(/<STMTTRN>[\s\S]*?(<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>))/gi) || [];
  for (const b of blocks) {
    const date = parseDay(tag(b, "DTPOSTED"));
    const amount = parseAmount(tag(b, "TRNAMT"));
    const name = tag(b, "NAME");
    const memo = tag(b, "MEMO");
    const description = [name, memo && memo !== name ? memo : ""].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    if (!date || !Number.isFinite(amount) || amount === 0) continue;
    const fitid = tag(b, "FITID");
    out.push({
      date,
      description,
      amount: Math.round(amount * 100) / 100,
      ...(fitid && { external_id: `ofx:${hash(`${account}|${fitid}`)}` }),
    });
  }
  return withIds(out, "ofx");
}

// Lines without a bank id get one from their content. Two identical lines on
// the same day (two coffees) are told apart by their rank.
function withIds(lines, prefix) {
  const seen = {};
  return lines.map((l) => {
    if (l.external_id) return l;
    const key = `${l.date}|${l.amount.toFixed(2)}|${l.description.toUpperCase()}`;
    seen[key] = (seen[key] || 0) + 1;
    return { ...l, external_id: `${prefix}:${hash(`${key}|${seen[key]}`)}` };
  });
}

// ---------------------------------------------------------------------------
// Labels and categories

// Bank noise removed from labels: "CB CARREFOUR CITY 03/12 X1234" → "Carrefour City"
const NOISE = [
  /\b(PAIEMENT|PAIEMT|ACHAT)\s+(PAR\s+)?(CB|CARTE)\b/gi,
  /\bCARTE\s+X?\d{4}\b/gi,
  /\bCARTE\b/gi,
  /\bCB\*?\s?\d{0,4}\b/gi,
  /\b(PRLV|PRELEVEMENT|PRELEV|PRÉLÈVEMENT)(\s+SEPA)?\b/gi,
  /\b(VIR|VIREMENT)(\s+(SEPA|INST|INSTANTANE|RECU|EMIS|PERMANENT))*\b/gi,
  /\b(RETRAIT|RET)\s+(DAB|GAB)\b/gi,
  /\/(DE|MOTIF|REF|BEN|FRM|LIB|NOM)\b/gi,
  /\b(ECH|MDT|REF|REFERENCE|ID EMETTEUR|EMETTEUR|ICS|RUM|NOTPROVIDED)\b\s*[:/]?\s*[A-Z0-9/-]*/gi,
  /\b(FROM|BENEF|BENEFICIAIRE)\s*:?\s*[A-Z0-9-]{6,}\b/gi,
  /\b\d{1,2}[/.]\d{1,2}([/.]\d{2,4})?\b/g,
  /\bX\d{4}\b/gi,
  /\b\d{5,}\b/g,
  /[*/]+/g,
];

const titleCase = (s) =>
  s
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase());

export function cleanLabel(description) {
  let s = ` ${description} `;
  NOISE.forEach((re) => {
    s = s.replace(re, " ");
  });
  s = s.replace(/\s+/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "").trim();
  return titleCase(s || description).slice(0, 120);
}

// Word(s) used to remember a choice: "CARREFOUR" for "Carrefour City Paris"
// Generic words that don't identify a merchant ("Restaurant Le Zinc" → "ZINC")
const GENERIC = new Set(
  "RESTAURANT BOULANGERIE PATISSERIE PHARMACIE BAR CAFE BRASSERIE TABAC PRESSE SARL SAS SA EURL SASU SCI LE LA LES DU DE DES ET THE AU AUX EN PARIS LYON MARSEILLE FRANCE FR MAGASIN SUPERMARCHE STATION ACHAT PAIEMENT".split(" ")
);

export function merchantKey(label) {
  const words = label
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9& ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w));
  const useful = words.filter((w) => !GENERIC.has(w));
  const list = useful.length ? useful : words;
  if (!list.length) return "";
  // short first words are too broad on their own: "UBER EATS", not "UBER"
  return (list[0].length >= 5 || list.length === 1 ? list[0] : list.slice(0, 2).join(" ")).slice(0, 100);
}

// Built-in rules, checked in this order (Uber Eats before Uber, TotalEnergies before Total…)
const BUILT_IN = [
  ["Subscriptions", ["NETFLIX", "SPOTIFY", "DISNEY", "DEEZER", "CANAL", "PRIME VIDEO", "AMAZON PRIME", "AMZN PRIME", "APPLE.COM", "APPLE COM BILL", "ICLOUD", "GOOGLE STORAGE", "GOOGLE ONE", "YOUTUBE", "OPENAI", "CHATGPT", "ADOBE", "MICROSOFT", "DROPBOX", "CRUNCHYROLL", "PARAMOUNT", "MAX.COM", "AUDIBLE", "TWITCH"]],
  ["Dining", ["UBER EATS", "UBEREATS", "DELIVEROO", "JUST EAT", "MCDONALD", "MC DONALD", "BURGER KING", "KFC", "STARBUCKS", "RESTAURANT", "BRASSERIE", "BOULANGERIE", "SUSHI", "PIZZA", "O TACOS", "DOMINO", "QUICK", "FIVE GUYS", "BAGELSTEIN", "PRET A MANGER", "COLUMBUS CAFE"]],
  ["Bills & Utilities", ["TOTALENERGIES", "TOTAL ENERGIES", "EDF", "ENGIE", "VEOLIA", "SUEZ", "EAU DE", "ORANGE", "SOSH", "SFR", "RED BY SFR", "BOUYGUES", "FREE MOBILE", "FREE TELECOM", "FREEBOX", "ASSURANCE", "MAIF", "MACIF", "MAAF", "AXA", "ALLIANZ", "GMF", "MATMUT", "GROUPAMA", "DIRECT ASSURANCE", "LUKO", "ALAN", "IMPOT", "DGFIP", "TRESOR PUBLIC", "AMENDE", "COTISATION", "FRAIS BANCAIRES", "COMMISSION"]],
  ["Groceries", ["CARREFOUR", "LECLERC", "AUCHAN", "LIDL", "ALDI", "INTERMARCHE", "MONOPRIX", "FRANPRIX", "CASINO", "SUPER U", "HYPER U", "U EXPRESS", "SYSTEME U", "PICARD", "GRAND FRAIS", "NETTO", "BIOCOOP", "NATURALIA", "LEADER PRICE", "COCCINELLE", "SPAR", "G20", "CORA", "MATCH", "PROXI", "LA VIE CLAIRE"]],
  ["Transport", ["SNCF", "RATP", "NAVIGO", "UBER", "BOLT", "HEETCH", "BLABLACAR", "TOTAL", "ESSO", "SHELL", "AVIA", "PEAGE", "VINCI", "AUTOROUTE", "SANEF", "APRR", "TCL", "TISSEO", "TRANSPOLE", "ILEVIA", "LIME", "DOTT", "TIER", "PARKING", "INDIGO", "Q-PARK", "GETAROUND", "LEASYS", "STATION SERVICE", "CARBURANT"]],
  ["Housing", ["LOYER", "FONCIA", "NEXITY", "CITYA", "SYNDIC", "HABITAT", "CROUS", "AGENCE IMMO", "LEROY MERLIN", "CASTORAMA", "BRICO", "MR BRICOLAGE"]],
  ["Health", ["PHARMACIE", "PHARMA", "DOCTOLIB", "MEDECIN", "DENTISTE", "OPTIC", "OPTIQUE", "MUTUELLE", "LABORATOIRE", "LABO", "HOPITAL", "CLINIQUE", "KINE", "OSTEO", "BASIC FIT", "BASIC-FIT", "FITNESS PARK", "ON AIR", "KEEP COOL", "NEONESS", "L ORANGE BLEUE"]],
  ["Travel", ["AIRBNB", "BOOKING", "HOTEL", "IBIS", "AIR FRANCE", "EASYJET", "RYANAIR", "TRANSAVIA", "VUELING", "VOLOTEA", "OUIGO", "TRAINLINE", "EXPEDIA", "FLIXBUS", "EUROSTAR", "ACCOR"]],
  ["Entertainment", ["CINEMA", "UGC", "PATHE", "GAUMONT", "MK2", "CGR", "STEAM", "PLAYSTATION", "NINTENDO", "XBOX", "TICKETMASTER", "FNAC SPECTACLES", "BOWLING", "CONCERT", "MUSEE", "THEATRE", "ESCAPE"]],
  ["Education", ["UDEMY", "COURSERA", "OPENCLASSROOMS", "LIBRAIRIE", "EPITECH", "UNIVERSITE", "ECOLE", "CAMPUS", "CNED"]],
  ["Shopping", ["AMAZON", "AMZN", "FNAC", "DARTY", "BOULANGER", "DECATHLON", "ZARA", "H&M", "H & M", "IKEA", "PRIMARK", "KIABI", "SEPHORA", "NOCIBE", "CDISCOUNT", "ALIEXPRESS", "SHEIN", "TEMU", "VINTED", "LEBONCOIN", "APPLE STORE", "UNIQLO", "CELIO", "JULES", "ZALANDO", "ACTION", "GIFI", "NORAUTO", "MAISONS DU MONDE", "BUT ", "CONFORAMA"]],
];

const INCOME_BUILT_IN = [
  ["Salary", ["SALAIRE", "PAIE", "SALARY", "REMUNERATION"]],
  ["Allowance", ["CAF", "ALLOCATION", "POLE EMPLOI", "FRANCE TRAVAIL", "CPAM", "AMELI", "BOURSE"]],
  ["Refund", ["REMBOURSEMENT", "REMB", "AVOIR", "REFUND"]],
];

const prepare = (s) =>
  ` ${String(s)
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9&.@ -]/g, " ")
    .replace(/\s+/g, " ")} `;

const hasWord = (text, keyword) => {
  const k = keyword.trim();
  const i = text.indexOf(k);
  if (i === -1) return false;
  const before = text[i - 1];
  const after = text[i + k.length];
  return !/[A-Z0-9]/.test(before || " ") && !/[A-Z0-9]/.test(after || " ");
};

/**
 * Category of an expense / source of an income for a statement line.
 * The user's own rules (learnt from earlier imports) win, longest keyword first.
 * Returns { category, by: "rule" | "auto" | null }.
 */
export function categorize(description, type, rules = []) {
  const text = prepare(description);
  const mine = rules
    .filter((r) => r.type === type)
    .sort((a, b) => b.keyword.length - a.keyword.length)
    .find((r) => hasWord(text, prepare(r.keyword).trim()));
  if (mine) return { category: mine.category, by: "rule" };
  const table = type === "income" ? INCOME_BUILT_IN : BUILT_IN;
  for (const [category, words] of table) {
    if (words.some((w) => hasWord(text, w))) return { category, by: "auto" };
  }
  return { category: type === "income" ? "" : "Other", by: null };
}
