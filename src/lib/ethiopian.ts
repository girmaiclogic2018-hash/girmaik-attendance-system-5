import type { CalendarMode, Lang } from "../types";

/** JDN of 1 Meskerem 1 E.C. (Amete Mihret). */
const AMETE_MIHRET_EPOCH = 1723856;

const ETH_MONTHS_AM = [
  "መስከረም",
  "ጥቅምት",
  "ኅዳር",
  "ታኅሣሥ",
  "ጥር",
  "የካቲት",
  "መጋቢት",
  "ሚያዝያ",
  "ግንቦት",
  "ሰኔ",
  "ሐምሌ",
  "ነሐሴ",
  "ጳጉሜን",
];

const ETH_MONTHS_LATIN = [
  "Meskerem",
  "Tikimt",
  "Hidar",
  "Tahsas",
  "Tir",
  "Yekatit",
  "Megabit",
  "Miazia",
  "Ginbot",
  "Sene",
  "Hamle",
  "Nehase",
  "Pagume",
];

export const GREG_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const WEEKDAY_NAMES: Record<string, string[]> = {
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  am: ["ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ", "እሁድ"],
  om: ["Wiixata", "Qibxata", "Roobii", "Kamisa", "Jimaata", "Sanbata", "Dilbata"],
  so: ["Isniin", "Talaado", "Arbaco", "Khamiis", "Jimco", "Sabti", "Axad"],
  wal: ["Sonttuwa", "Maksiña", "Roobuwa", "Hamusa", "Arbawa", "Sambata", "Qidaame"],
};

export function weekdayName(lang: string, index: number): string {
  const names = WEEKDAY_NAMES[lang] ?? WEEKDAY_NAMES.en;
  return names[((index % 7) + 7) % 7];
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function isoOf(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function todayISO(): string {
  return isoOf(new Date());
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysISO(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

export function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 400) {
    out.push(cur);
    cur = addDaysISO(cur, 1);
    guard += 1;
  }
  return out;
}

/** Day-of-week index with Monday = 0. */
export function weekdayIndex(iso: string): number {
  const js = parseISO(iso).getDay();
  return (js + 6) % 7;
}

export function gregorianToJDN(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): {
  year: number;
  month: number;
  day: number;
} {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * b + d - 4800 + Math.floor(m / 10),
  };
}

export function ethiopianToJDN(year: number, month: number, day: number): number {
  return (
    AMETE_MIHRET_EPOCH +
    365 +
    365 * (year - 1) +
    Math.floor(year / 4) +
    30 * month +
    day -
    31
  );
}

export function jdnToEthiopian(jdn: number): {
  year: number;
  month: number;
  day: number;
} {
  const r = (jdn - AMETE_MIHRET_EPOCH) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return {
    year:
      4 * Math.floor((jdn - AMETE_MIHRET_EPOCH) / 1461) +
      Math.floor(r / 365) -
      Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  };
}

export function toEthiopian(date: Date): {
  year: number;
  month: number;
  day: number;
} {
  return jdnToEthiopian(
    gregorianToJDN(date.getFullYear(), date.getMonth() + 1, date.getDate()),
  );
}

export function toGregorian(
  year: number,
  month: number,
  day: number,
): Date {
  const { year: gy, month: gm, day: gd } = jdnToGregorian(
    ethiopianToJDN(year, month, day),
  );
  return new Date(gy, gm - 1, gd);
}

export function ethMonthName(month: number, lang: Lang): string {
  const idx = Math.min(12, Math.max(0, month - 1));
  return lang === "am" ? ETH_MONTHS_AM[idx] : ETH_MONTHS_LATIN[idx];
}

export function ethiopianYear(date: Date): number {
  return toEthiopian(date).year;
}

export function formatGregorian(iso: string): string {
  const d = parseISO(iso);
  return `${d.getDate()} ${GREG_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatEthiopian(iso: string, lang: Lang): string {
  const e = toEthiopian(parseISO(iso));
  const suffix = lang === "am" ? "ዓ.ም" : "E.C.";
  return `${ethMonthName(e.month, lang)} ${e.day}, ${e.year} ${suffix}`;
}

export function formatDate(
  iso: string,
  mode: CalendarMode,
  lang: Lang,
): string {
  return mode === "greg" ? formatGregorian(iso) : formatEthiopian(iso, lang);
}

export function formatDual(iso: string, lang: Lang): string {
  return `${formatEthiopian(iso, lang)}  ·  ${formatGregorian(iso)}`;
}

export function formatClock(date: Date, lang: Lang): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(
    date.getSeconds(),
  )}`;
}

export function formatTimestamp(
  isoDateTime: string,
  lang: Lang,
  mode: CalendarMode = "eth",
): string {
  const d = new Date(isoDateTime);
  const dateIso = isoOf(d);
  return `${formatDate(dateIso, mode, lang)} · ${pad2(d.getHours())}:${pad2(
    d.getMinutes(),
  )}`;
}

export function daysInclusive(from: string, to: string): number {
  return datesBetween(from, to).length || 1;
}