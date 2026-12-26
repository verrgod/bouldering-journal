export type Route = {
  id: string;
  routeId?: string; // Stable physical boulder identity; legacy rows fall back to id.
  editMetadata?: boolean; // Draft-only: user intentionally edited physical route details.
  routeLabel?: string;
  wall?: string;
  grade: string;
  lowV?: number | null; // Effective grade estimate returned by route_log_history.
  highV?: number | null;
  styles: string;
  holds: string;
  attempts: number;
  result: "send" | "flash" | "project";
  video: string;
  notes: string;
};

export type Session = {
  id: string;
  createdAt?: string;
  date: string;
  gym: string;
  outlet: string;
  duration: string;
  notes: string;
  routes: Route[];
};

export type DerivedResult = Route["result"] | "repeat";

export type RouteLog = Route & {
  physicalRouteId: string;
  sessionId: string;
  date: string;
  gym: string;
  outlet: string;
  derivedResult: DerivedResult;
  priorAttempted: boolean;
};

export type RouteCandidate = {
  routeId: string;
  grade: string;
  routeLabel?: string;
  wall?: string;
  styles: string;
  holds: string;
  firstSendDate?: string;
  lastDate: string;
  totalAttempts: number | null;
};

const STORAGE_KEY = "bouldering-journal:sessions";

export const isSend = (r: Route) =>
  r.result === "send" || r.result === "flash";

export const isFlash = (r: Route) => r.result === "flash";

export const routeIdentity = (r: Route) => r.routeId || r.id;

export function readSessions(): Session[] {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function writeSessions(sessions: Session[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
}

// Chronological, not display order. Never infer identity from matching gym or grade.
export function getRouteHistory(sessions: Session[]): RouteLog[] {
  const ordered = sessions
    .map((session, index) => ({ session, index }))
    .sort((a, b) =>
      a.session.date.localeCompare(b.session.date) ||
      (a.session.createdAt ?? "").localeCompare(b.session.createdAt ?? "") ||
      a.session.id.localeCompare(b.session.id) || a.index - b.index
    );

  const attempted = new Set<string>();
  const sent = new Set<string>();
  const history: RouteLog[] = [];

  for (const { session } of ordered) {
    for (const route of session.routes) {
      const id = routeIdentity(route);
      const priorAttempted = attempted.has(id);
      const derivedResult: DerivedResult =
        !isSend(route) ? "project" :
        sent.has(id) ? "repeat" :
        isFlash(route) && route.attempts === 1 && !priorAttempted ? "flash" : "send";

      history.push({
        ...route,
        physicalRouteId: id,
        sessionId: session.id,
        date: session.date,
        gym: session.gym,
        outlet: session.outlet,
        derivedResult,
        priorAttempted,
      });

      attempted.add(id);
      if (isSend(route)) sent.add(id);
    }
  }

  return history;
}

export function getRouteCandidates(
  sessions: Session[],
  gym: string,
  outlet: string
): RouteCandidate[] {
  const norm = (value: string) => value.trim().toLowerCase();
  const candidates = new Map<string, RouteCandidate>();
  if (!gym.trim()) return [];

  for (const log of getRouteHistory(sessions)) {
    if (norm(log.gym) !== norm(gym) || norm(log.outlet) !== norm(outlet)) continue;
    const prior = candidates.get(log.physicalRouteId);
    const attempts = Number.isInteger(log.attempts) && log.attempts > 0 ? log.attempts : null;
    const totalAttempts = attempts === null || prior?.totalAttempts === null
      ? null : (prior?.totalAttempts ?? 0) + attempts;
    const firstSendDate = prior?.firstSendDate ??
      (log.derivedResult === "send" || log.derivedResult === "flash" ? log.date : undefined);

    candidates.set(log.physicalRouteId, {
      routeId: log.physicalRouteId,
      grade: log.grade,
      routeLabel: log.routeLabel || prior?.routeLabel,
      wall: log.wall || prior?.wall,
      styles: log.styles,
      holds: log.holds,
      firstSendDate,
      lastDate: log.date,
      totalAttempts,
    });
  }

  return [...candidates.values()].sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

export function resultBadgeClass(result: DerivedResult) {
  return "inline-block border-2 border-brand-dark px-2 py-1 font-mono text-xs font-bold " +
    (result === "flash" ? "bg-[#E8B94A] text-brand-dark" :
      result === "repeat" ? "bg-[#486A84] text-white" :
      result === "send" ? "bg-brand-green text-white" : "bg-brand-paper");
}

export function resultLabel(result: DerivedResult) {
  return result === "send" ? "SENT" : result.toUpperCase();
}

