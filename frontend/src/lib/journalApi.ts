import { supabase } from "./supabase";
import type { Session } from "./journal";
import { routeIdentity } from "./journal";

export type Gym = { id: string; name: string };
export type Outlet = { id: string; gym_id: string; name: string };
export type Grade = { id: string; gym_id: string; label: string; sort_order: number };
export type Tag = { id: string; name: string; category: "style" | "hold" | "other" };
export type Catalogue = { gyms: Gym[]; outlets: Outlet[]; grades: Grade[]; tags: Tag[] };

export const normalize = (value: string) => value.trim().toLowerCase();

// Historical labels preserve what was written in the sheet, while the
// matching catalogue grade keeps their V estimates stable when editing.
export function findGymGrade(grades: Grade[], raw: string): Grade | undefined {
  const value = normalize(raw);
  const exact = grades.find(g => normalize(g.label) === value);
  if (exact) return exact;
  const cleaned = value.replace(/^benchmark\s+/, "").replace(/\s+\([^)]*\)$/, "").trim();
  const alias = grades.find(g => normalize(g.label) === cleaned);
  if (alias) return alias;
  if (/^\d+$/.test(cleaned)) {
    return grades.find(g => new RegExp("^" + cleaned + " (?:petal|bar|bloc|pie)$").test(normalize(g.label)));
  }
  return undefined;
}

export async function loadCatalogue(): Promise<Catalogue> {
  const [gyms, outlets, grades, tags] = await Promise.all([
    supabase.from("gyms").select("id,name").order("name").throwOnError(),
    supabase.from("gym_outlets").select("id,gym_id,name").order("name").throwOnError(),
    supabase.from("gym_grades").select("id,gym_id,label,sort_order").order("sort_order").throwOnError(),
    supabase.from("tags").select("id,name,category").order("name").throwOnError(),
  ]);
  return {
    gyms: (gyms.data ?? []) as Gym[],
    outlets: (outlets.data ?? []) as Outlet[],
    grades: (grades.data ?? []) as Grade[],
    tags: (tags.data ?? []) as Tag[],
  };
}

type GradeBandRow = { id: string; low_v: number | null; high_v: number | null };

async function loadEffectiveGradeBands(userId: string) {
  const rows: GradeBandRow[] = [];
  // Request smaller pages than the default API cap, so growing histories
  // never silently lose bands past the first thousand completed logs.
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("route_log_history")
      .select("id,low_v,high_v")
      .eq("user_id", userId)
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as GradeBandRow[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return new Map(rows.map(row => [row.id, row]));
}

export async function loadJournal(userId: string): Promise<Session[]> {
  const { data, error } = await supabase.rpc("get_journal_sessions", {
    p_expected_user: userId,
  });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error("Invalid journal response");
  const sessions = data as Session[];
  if (!sessions.some(session => session.routes.length)) return sessions;

  // Read the database's effective grade bands, not a hardcoded grade table.
  // This includes user-specific overrides and respects the route's actual FK.
  const bands = await loadEffectiveGradeBands(userId);
  return sessions.map(session => ({
    ...session,
    routes: session.routes.map(route => ({
      ...route,
      lowV: bands.get(route.id)?.low_v ?? null,
      highV: bands.get(route.id)?.high_v ?? null,
    })),
  }));
}

function parseTags(value: string, category: "style" | "hold", catalogue: Catalogue) {
  return [...new Set(value.split(",").map(normalize).filter(Boolean))].map(name => {
    const tag = catalogue.tags.find(t => t.category === category && normalize(t.name) === name);
    if (!tag) throw new Error("Unknown " + category + ": " + name);
    return tag.id;
  });
}

export async function saveJournalSession(userId: string, session: Session, catalogue: Catalogue) {
  const gym = catalogue.gyms.find(g => normalize(g.name) === normalize(session.gym));
  if (!gym) throw new Error("Select a gym from the catalogue.");
  const outlet = catalogue.outlets.find(o =>
    o.gym_id === gym.id && normalize(o.name) === normalize(session.outlet));
  if (session.outlet.trim() && !outlet) throw new Error("Select a valid outlet for this gym.");

  const duration = session.duration === "" ? null : Number(session.duration);
  if (duration !== null && (!Number.isInteger(duration) || duration < 1)) {
    throw new Error("Duration must be a positive whole number.");
  }

  const payload = {
    id: session.id,
    gym_id: gym.id,
    outlet_id: outlet?.id ?? null,
    session_date: session.date,
    duration_min: duration,
    notes: session.notes,
    routes: session.routes.map(route => {
      const grade = findGymGrade(catalogue.grades.filter(g => g.gym_id === gym.id), route.grade);
      return {
        id: route.id,
        route_id: routeIdentity(route),
        update_metadata: route.editMetadata === true,
        gym_grade_id: grade?.id ?? null,
        original_grade: route.grade.trim(),
        route_label: route.routeLabel ?? "",
        wall: route.wall ?? "",
        attempt_count: route.attempts > 0 ? route.attempts : null,
        is_sent: route.result !== "project",
        is_flashed: route.result === "flash",
        notes: route.notes,
        beta_url: route.video.trim(),
        tag_ids: [
          ...parseTags(route.styles, "style", catalogue),
          ...parseTags(route.holds, "hold", catalogue),
        ],
      };
    }),
  };

  const { error } = await supabase.rpc("save_journal_session", {
    p_expected_user: userId,
    p_session: payload,
  });
  if (error) throw error;
}

export async function deleteJournalSession(userId: string, sessionId: string) {
  const { data, error } = await supabase.from("sessions").delete()
    .eq("id", sessionId).eq("user_id", userId).select("id");
  if (error) throw error;
  if (data?.length !== 1) throw new Error("Session is no longer available. Refresh and try again.");
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) return String(error.message);
  return "Something went wrong. Try again.";
}
