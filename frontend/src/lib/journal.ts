export type Route = {
  id: string;
  grade: string;
  styles: string;
  holds: string;
  attempts: number;
  result: "send" | "flash" | "project";
  video: string;
  notes: string;
};

export type Session = {
  id: string;
  date: string;
  gym: string;
  outlet: string;
  duration: string;
  notes: string;
  routes: Route[];
};

const STORAGE_KEY = "bouldering-journal:sessions";

export const isSend = (r: Route) =>
  r.result === "send" || r.result === "flash";

export const isFlash = (r: Route) => r.result === "flash";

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