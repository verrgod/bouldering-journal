import { getRouteHistory } from "./journal";
import type { Route, RouteLog, Session } from "./journal";

export const RANGE_MONTHS = { "1M": 1, "3M": 3, "6M": 6, "1Y": 12, ALL: Infinity };
export type Range = keyof typeof RANGE_MONTHS;
export type RadarMode = "top100" | "all";

// Preserve the journal's pure climbing-style axes, not holds or untagged routes.
const STYLE_GROUPS = [
  { style: "Slab / balance", tags: ["slab", "balance", "mantle"] },
  { style: "Vertical", tags: ["vertical"] },
  { style: "Overhang", tags: ["overhang", "roof"] },
  { style: "Dyno / dynamic", tags: ["dyno", "dynamic"] },
  { style: "Coordination", tags: ["coordination"] },
  { style: "Technical", tags: ["technical"] },
  { style: "Compression / tension", tags: ["compression", "tension"] },
] as const;

type Band = { low: number; high: number; midpoint: number };

function band(route: Pick<Route, "lowV" | "highV" | "grade">): Band | null {
  const { lowV, highV } = route;
  if (lowV != null && highV != null && Number.isFinite(lowV) && Number.isFinite(highV) && lowV <= highV) {
    return { low: lowV, high: highV, midpoint: (lowV + highV) / 2 };
  }
  // Preserve explicit manually entered V grades from the sheet, e.g.
  // Wild (V5-V7). A generic wildcard/comp wall still has no estimate.
  const raw = route.grade.trim();
  const explicit = raw.match(/\bV(\d{1,2})\s*[-–]\s*V?(\d{1,2})\b/i);
  const single = raw.match(/^V(\d{1,2})$/i);
  if (!explicit && !single) return null;
  const low = Number((explicit ?? single)![1]);
  const high = explicit ? Number(explicit[2]) : low;
  if (low < 0 || high > 30 || high < low) return null;
  return { low, high, midpoint: (low + high) / 2 };
}

export function gradeMidpoint(route: Pick<Route, "lowV" | "highV" | "grade">): number | null {
  return band(route)?.midpoint ?? null;
}

function gradeLabel(v: number) {
  if (v === -1) return "VB";
  if (v === -0.5) return "V0−";
  if (v === 0.5) return "V0+";
  return "V" + Number(v.toFixed(2)).toString();
}

export function formatGradeBand(route: Pick<Route, "lowV" | "highV" | "grade">) {
  const b = band(route);
  if (!b) return "Unrated";
  return b.low === b.high ? gradeLabel(b.low) : gradeLabel(b.low) + "–" + gradeLabel(b.high);
}

const isFirstSend = (log: RouteLog) =>
  log.derivedResult === "send" || log.derivedResult === "flash";

function monthIndex(date: string) {
  const [year, month] = date.split("-").map(Number);
  return Number.isInteger(year) && month >= 1 && month <= 12 ? year * 12 + month - 1 : NaN;
}

function monthNow(now: Date) {
  return now.getFullYear() * 12 + now.getMonth();
}

export function monthlyVolume(sessions: Session[], firstSends: RouteLog[], range: Range, now = new Date()) {
  const end = monthNow(now);
  const indices = sessions.map(s => monthIndex(s.date)).filter(Number.isFinite);
  const first = indices.reduce((earliest, month) => Math.min(earliest, month), end);
  const start = range === "ALL" ? first : end - RANGE_MONTHS[range] + 1;
  const counts = new Map<number, { sends: number; flashes: number; sessions: number }>();
  const get = (date: string) => {
    const key = monthIndex(date);
    if (!counts.has(key)) counts.set(key, { sends: 0, flashes: 0, sessions: 0 });
    return counts.get(key)!;
  };
  sessions.forEach(s => get(s.date).sessions++);
  firstSends.forEach(s => {
    const row = get(s.date);
    row.sends++;
    if (s.derivedResult === "flash") row.flashes++;
  });
  return Array.from({ length: end - start + 1 }, (_, i) => {
    const index = start + i;
    const row = counts.get(index) ?? { sends: 0, flashes: 0, sessions: 0 };
    const date = new Date(Math.floor(index / 12), index % 12, 1);
    return {
      month: date.toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
      ...row,
      regularSends: row.sends - row.flashes,
    };
  });
}

export function getDashboardAnalytics(sessions: Session[], now = new Date()) {
  // Calculate chronological send classification before any filtering.
  const firstSends = getRouteHistory(sessions).filter(isFirstSend);
  const flashes = firstSends.filter(log => log.derivedResult === "flash").length;
  const sendsThisMonth = firstSends.filter(log => monthIndex(log.date) === monthNow(now)).length;
  const counts = new Map<string, { grade: string; sends: number; low: number; high: number }>();
  const rated: { log: RouteLog; midpoint: number; index: number }[] = [];
  firstSends.forEach((log, index) => {
    const b = band(log);
    const label = formatGradeBand(log);
    const row = counts.get(label) ?? {
      grade: label, sends: 0, low: b?.low ?? Infinity, high: b?.high ?? Infinity,
    };
    row.sends++;
    counts.set(label, row);
    if (b) rated.push({ log, midpoint: b.midpoint, index });
  });

  const grades = [...counts.values()].sort((a, b) =>
    a.low - b.low || a.high - b.high || a.grade.localeCompare(b.grade));
  // As in the sheet: harder midpoint first, then newest send/log for ties.
  const ranked = [...rated].sort((a, b) => b.midpoint - a.midpoint || b.index - a.index);
  const stylePoints = STYLE_GROUPS.map(g => ({ style: g.style, top100: 0, all: 0 }));
  let top100Points = 0;
  let taggedRated = 0;
  let taggedTop100 = 0;
  ranked.forEach(({ log, midpoint }, rank) => {
    const base = 1 + midpoint;
    const weighted = rank < 100 ? base * Math.pow(0.95, rank) : 0;
    top100Points += weighted;
    const tags = new Set(log.styles.split(",").map(tag => tag.trim().toLowerCase()).filter(Boolean));
    const indices = STYLE_GROUPS.map((group, i) =>
      group.tags.some(tag => tags.has(tag)) ? i : -1).filter(i => i !== -1);
    if (!indices.length) return;
    taggedRated++;
    if (rank < 100) taggedTop100++;
    // A climb with multiple styles splits its points, rather than inflating them.
    indices.forEach(i => {
      stylePoints[i].all += base / indices.length;
      stylePoints[i].top100 += weighted / indices.length;
    });
  });

  const recent = [...firstSends].reverse().slice(0, 5);
  return {
    totalSends: firstSends.length,
    flashes,
    totalSessions: sessions.length,
    sendsThisMonth,
    firstSends,
    grades,
    stylePoints,
    recent,
    ratedCount: rated.length,
    top100Count: Math.min(100, rated.length),
    top100Points,
    taggedRated,
    taggedTop100,
  };
}

export type DashboardData = ReturnType<typeof getDashboardAnalytics>;
