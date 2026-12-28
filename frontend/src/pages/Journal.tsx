import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  getRouteHistory,
  getRouteCandidates,
  routeIdentity,
  resultBadgeClass,
  resultLabel,
} from "../lib/journal";
import type { Route, Session } from "../lib/journal";
import { errorMessage, findGymGrade } from "../lib/journalApi";
import type { Catalogue } from "../lib/journalApi";
import ConfirmDialog from "../components/ConfirmDialog";
import type { ConfirmDialogOptions } from "../components/ConfirmDialog";

const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};

const newSession = (): Session => ({
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
  date: today(),
  gym: "",
  outlet: "",
  duration: "",
  notes: "",
  routes: [],
});

const newRoute = (): Route => ({
  id: crypto.randomUUID(),
  grade: "",
  routeLabel: "",
  wall: "",
  styles: "",
  holds: "",
  attempts: 1,
  result: "send",
  video: "",
  notes: "",
});

const card =
  "border-2 border-brand-dark bg-brand-cream p-5 shadow-[3px_3px_0_var(--color-brand-dark)]";

const input =
  "w-full border-2 border-brand-dark bg-brand-cream px-3 py-2 text-sm";
const lockedInput = input +
  " disabled:bg-stone-200 disabled:text-stone-500 disabled:border-stone-400 disabled:cursor-not-allowed";
const cardBase = "border-2 border-brand-dark p-5 shadow-[3px_3px_0_var(--color-brand-dark)]";
const goldCard = cardBase + " bg-[#F9E8B5]";

const button =
  "cursor-pointer border-2 border-brand-dark px-4 py-2 font-bold uppercase tracking-wide";

type JournalView = "compact" | "detailed" | "large";
const viewOptions: { value: JournalView; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "detailed", label: "Detailed" },
  { value: "large", label: "Large cards" },
];
const viewKey = "bouldering-journal:view";
function getSavedView(): JournalView {
  try {
    const saved = localStorage.getItem(viewKey);
    return saved === "compact" || saved === "large" ? saved : "detailed";
  } catch { return "detailed"; }
}

type JournalProps = {
  sessions: Session[];
  catalogue: Catalogue;
  onSave: (session: Session) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

export default function Journal({ sessions, catalogue, onSave, onDelete }: JournalProps) {
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<JournalView>(getSavedView);
  const [focusRequest, setFocusRequest] = useState<{ id: string } | null>(null);
  const bringIntoView = (id: string) => setFocusRequest({ id });

  // Run after the DOM reflects the requested action, not on every field change.
  // The next frame also lets a confirmation dialog finish restoring its focus.
  useEffect(() => {
    if (!focusRequest) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(focusRequest.id);
      if (!target) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView({
        block: "start",
        inline: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest]);

  function chooseView(next: JournalView) {
    setView(next);
    try { localStorage.setItem(viewKey, next); } catch { /* preference only */ }
  }
  const [draft, setDraft] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const [routesOpen, setRoutesOpen] = useState(false);
  const [dialog, setDialog] = useState<(ConfirmDialogOptions & { action: () => void }) | null>(null);
  const [unlocked, setUnlocked] = useState<Set<string>>(() => new Set());
  const [customGrades, setCustomGrades] = useState<Set<string>>(() => new Set());
  const [initialDraft, setInitialDraft] = useState<Session | null>(null);
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(initialDraft);

  function setMembership(setter: (fn: (prev: Set<string>) => Set<string>) => void,
                         id: string, enabled: boolean) {
    setter(prev => {
      const next = new Set(prev);
      if (enabled) next.add(id); else next.delete(id);
      return next;
    });
  }

  function resetDraft() {
    setDraft(null);
    setInitialDraft(null);
    setRoutesOpen(false);
    setUnlocked(new Set());
    setCustomGrades(new Set());
    setError("");
  }

  function cancelDraft() {
    if (!draft) return;
    const target = editingExisting ? "journal-session-" + draft.id : "journal-add-session";
    discardDraft(() => {
      resetDraft();
      bringIntoView(target);
    });
  }

  function discardDraft(action: () => void) {
    if (!dirty) { action(); return; }
    setDialog({
      title: "Discard changes?",
      message: "Your unsaved session changes will be lost.",
      confirmLabel: "Discard",
      cancelLabel: "Keep editing",
      tone: "warning",
      action,
    });
  }
  const editingExisting = draft !== null && sessions.some(s => s.id === draft.id);

  function openDraft(session: Session, expandRoutes: boolean) {
    if (busy) return;
    const open = () => {
      setDraft(session);
      setInitialDraft(session);
      setError("");
      setRoutesOpen(expandRoutes);
      setUnlocked(new Set());
      setCustomGrades(new Set());
      bringIntoView("journal-form-" + session.id);
    };
    if (draft && draft.id !== session.id) discardDraft(open);
    else open();
  }

  const withDraft = (value: Session) =>
    sessions.some((session) => session.id === value.id)
      ? sessions.map((session) => (session.id === value.id ? value : session))
      : [...sessions, value];

  const history = getRouteHistory(sessions);
  const candidates = draft
    ? getRouteCandidates(
        sessions.filter((s) => s.id !== draft.id),
        draft.gym,
        draft.outlet,
      )
    : [];
  const preview = draft ? getRouteHistory(withDraft(draft)) : [];

  const updateRoute = (id: string, patch: Partial<Route>) =>
    setDraft(s => s && {
      ...s,
      routes: s.routes.map(r => {
        if (r.id !== id) return r;
        const fields = ["grade", "routeLabel", "wall", "styles", "holds"] as const;
        const metadataChanged = fields.some(key => key in patch && patch[key] !== r[key]);
        return {
          ...r,
          ...patch,
          editMetadata: patch.editMetadata ?? (metadataChanged || r.editMetadata),
        };
      }),
    });

  async function saveSession(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !draft || !draft.gym.trim()) return;

    const invalidRoute = draft.routes.find(r => {
      if (!r.grade.trim() || !Number.isInteger(r.attempts) || r.attempts < 0 ||
          (r.result === "flash" && r.attempts !== 1)) return true;
      if (r.video.trim()) {
        try {
          const url = new URL(r.video);
          if (url.protocol !== "https:" && url.protocol !== "http:") return true;
        } catch { return true; }
      }
      return false;
    });
    if (invalidRoute) {
      setRoutesOpen(true);
      bringIntoView("journal-route-" + invalidRoute.id);
      setError("Each route needs a grade, a valid number of attempts if known, and a valid HTTP(S) video link if provided.");
      return;
    }

    const routeIds = draft.routes.map(routeIdentity);
    if (new Set(routeIds).size !== routeIds.length) {
      setRoutesOpen(true);
      setError("Log each physical route only once per session.");
      return;
    }
    const otherHistory = history.filter((log) => log.sessionId !== draft.id);
    if (
      draft.routes.some((r) =>
        otherHistory.some(
          (log) =>
            log.physicalRouteId === routeIdentity(r) &&
            (log.gym.trim().toLowerCase() !== draft.gym.trim().toLowerCase() ||
              log.outlet.trim().toLowerCase() !==
                draft.outlet.trim().toLowerCase()),
        ),
      )
    ) {
      setError(
        "An existing route belongs to a different gym or outlet. Select the correct location or log a new route.",
      );
      return;
    }

    setBusy(true);
    setError("");
    try {
      await onSave({
        ...draft,
        gym: draft.gym.trim(),
        outlet: draft.outlet.trim(),
      });
      resetDraft();
      bringIntoView("journal-session-" + draft.id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function deleteSession(id: string) {
    if (busy) return;
    setDialog({
      title: "Delete session?",
      message: "This will permanently delete the session and its logged attempts. Other sessions will not be deleted.",
      confirmLabel: "Delete session",
      tone: "danger",
      action: () => { void deleteConfirmed(id); },
    });
  }

  async function deleteConfirmed(id: string) {
    setBusy(true);
    setError("");
    try {
      await onDelete(id);
      if (draft?.id === id) resetDraft();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function addRoute() {
    if (!draft) return;
    const route = newRoute();
    setDraft({ ...draft, routes: [...draft.routes, route] });
    bringIntoView("journal-route-" + route.id);
  }

  function renderSessionForm() {
    if (!draft) return null;
    const selectedGym = catalogue.gyms.find(g => g.name === draft.gym);
    const outlets = catalogue.outlets.filter(o => o.gym_id === selectedGym?.id);
    const grades = catalogue.grades.filter(g => g.gym_id === selectedGym?.id);
    return (
        <form className={editingExisting ? "space-y-4 border-t-2 border-brand-dark pt-4" : card + " space-y-4"} onSubmit={saveSession}>
          <fieldset disabled={busy} className="space-y-4 min-w-0 disabled:opacity-70">
          <h2 id={"journal-form-" + draft.id} tabIndex={-1} className="journal-focus-target font-heading text-xl">{editingExisting ? "EDIT SESSION" : "SESSION DETAILS"}</h2>
          <p className="text-xs text-stone-600 font-mono">
            Select the gym and outlet to find routes from your previous sessions.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Date
              <input
                required
                type="date"
                className={input}
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
              />
            </label>
            <label>
              Gym
              <select
                required
                className={input}
                value={draft.gym}
                onChange={(e) => setDraft({ ...draft, gym: e.target.value, outlet: "" })}
              >
                <option value="">Select gym</option>
                {catalogue.gyms.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
              </select>
            </label>
            <label>
              Outlet
              <select
                className={input}
                value={draft.outlet}
                onChange={(e) => setDraft({ ...draft, outlet: e.target.value })}
                disabled={!selectedGym}
              >
                <option value="">Unspecified / no outlet</option>
                {outlets.map(o => <option key={o.id} value={o.name}>{o.name}</option>)}
              </select>
            </label>
            <label>
              Duration (min)
              <input
                type="number"
                min="1"
                className={input}
                value={draft.duration}
                onChange={(e) =>
                  setDraft({ ...draft, duration: e.target.value })
                }
              />
            </label>
          </div>

          <label className="block">
            Session notes
            <textarea
              className={input + " min-h-20"}
              placeholder="How did the session go?"
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 pt-4">
            <h3 id={"journal-routes-" + draft.id} tabIndex={-1} className="journal-focus-target font-bold uppercase">Routes ({draft.routes.length})</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={button + " bg-brand-paper"}
                aria-expanded={routesOpen}
                onClick={() => {
                  const next = !routesOpen;
                  setRoutesOpen(next);
                  if (next) bringIntoView(draft.routes.length ? "journal-route-" + draft.routes[0].id : "journal-routes-" + draft.id);
                  else bringIntoView("journal-routes-" + draft.id);
                }}
              >
                {routesOpen ? "Hide routes" : editingExisting ? "Edit routes" : "Show routes"}
              </button>
              {routesOpen && (
                <button
                  type="button"
                  className={button + " bg-brand-paper"}
                  onClick={addRoute}
                >
                  + Add Route
                </button>
              )}
            </div>
          </div>

          {routesOpen && (
            <div className="space-y-4">
          {draft.routes.map((r, i) => {
            const current = preview.find(
              (log) => log.sessionId === draft.id && log.id === r.id,
            );
            const available = candidates.filter(
              (c) =>
                !draft.routes.some(
                  (other) =>
                    other.id !== r.id && routeIdentity(other) === c.routeId,
                ),
            );
            const selected = available.find(
              (c) => c.routeId === routeIdentity(r),
            );
            const unavailableLink =
              !selected &&
              history.some(
                (log) =>
                  log.sessionId !== draft.id &&
                  log.physicalRouteId === routeIdentity(r),
              );
            const shared = !!selected || unavailableLink;
            const locked = shared && !unlocked.has(r.id);
            const matchedGrade = findGymGrade(grades, r.grade);
            const customGrade = customGrades.has(r.id) || (!!r.grade && !matchedGrade);
            return (
              <div
                key={r.id}
                className="space-y-3 border-2 border-brand-dark bg-brand-paper p-3"
              >
                <div className="flex justify-between">
                  <h4 id={"journal-route-" + r.id} tabIndex={-1} className="journal-focus-target font-mono">ROUTE {i + 1}</h4>
                  <button
                    type="button"
                    className="font-bold underline"
                    onClick={() => {
                      const remaining = draft.routes.filter(x => x.id !== r.id);
                      const next = remaining[Math.min(i, remaining.length - 1)];
                      setDraft({ ...draft, routes: remaining });
                      bringIntoView(next ? "journal-route-" + next.id : "journal-routes-" + draft.id);
                    }}
                  >
                    Remove
                  </button>
                </div>
                <label className="block">
                  Route identity
                  <select
                    className={input}
                    value={
                      selected?.routeId ??
                      (unavailableLink ? "unavailable" : "")
                    }
                    onChange={(e) => {
                      setMembership(setUnlocked, r.id, false);
                      setMembership(setCustomGrades, r.id, false);
                      const match = available.find(
                        (c) => c.routeId === e.target.value,
                      );
                      if (!match) {
                        updateRoute(r.id, {
                          routeId: crypto.randomUUID(),
                          editMetadata: false,
                          grade: "",
                          routeLabel: "",
                          wall: "",
                          styles: "",
                          holds: "",
                        });
                        return;
                      }
                      const proposed = { ...r, routeId: match.routeId };
                      const next = getRouteHistory(
                        withDraft({
                          ...draft,
                          routes: draft.routes.map((x) =>
                            x.id === r.id ? proposed : x,
                          ),
                        }),
                      ).find(
                        (log) => log.sessionId === draft.id && log.id === r.id,
                      );
                      updateRoute(r.id, {
                        ...(r.result === "flash" && next?.priorAttempted
                          ? { result: "send" as const }
                          : {}),
                        routeId: match.routeId,
                        editMetadata: false,
                        grade: match.grade,
                        routeLabel: match.routeLabel,
                        wall: match.wall,
                        styles: match.styles,
                        holds: match.holds,
                      });
                    }}
                  >
                    <option value="">New route</option>
                    {unavailableLink && (
                      <option value="unavailable" disabled>
                        Existing route unavailable at this location
                      </option>
                    )}
                    {available.map((c) => (
                      <option key={c.routeId} value={c.routeId}>
                        {[
                          c.grade,
                          c.routeLabel,
                          c.wall,
                          c.firstSendDate
                            ? "Sent " + c.firstSendDate
                            : "Project",
                          "Last " + c.lastDate,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </option>
                    ))}
                  </select>
                </label>
                {selected && (
                  <div className="border-2 border-brand-dark bg-brand-cream p-3 space-y-2">
                    <p className="font-mono text-xs">
                      {selected.firstSendDate ? "First sent " + selected.firstSendDate : "Not yet sent"}
                      {" · "}{selected.totalAttempts ?? "Unknown"} lifetime attempts
                    </p>
                    <p className="text-sm">
                      {locked
                        ? "Grade, label, wall and tags belong to the physical route and are locked. Attempts, result, video and notes are specific to this session."
                        : "Editing shared route details. Changes apply to every log of this boulder."}
                    </p>
                    {locked ? (
                      <button type="button" className={button + " bg-brand-paper text-xs"}
                        onClick={() => setDialog({
                          title: "Edit shared route details?",
                          message: "Changing this boulder's grade, label, wall or tags changes its details in every session where it was logged.",
                          confirmLabel: "Unlock details",
                          tone: "warning",
                          action: () => { setMembership(setUnlocked, r.id, true); bringIntoView("journal-route-" + r.id); },
                        })}>
                        Edit shared details
                      </button>
                    ) : (
                      <button type="button" className={button + " bg-brand-paper text-xs"}
                        onClick={() => {
                          updateRoute(r.id, {
                            grade: selected.grade, routeLabel: selected.routeLabel,
                            wall: selected.wall, styles: selected.styles, holds: selected.holds,
                            editMetadata: false,
                          });
                          setMembership(setUnlocked, r.id, false);
                          setMembership(setCustomGrades, r.id, false);
                        }}>
                        Revert &amp; lock details
                      </button>
                    )}
                  </div>
                )}
                {unavailableLink && (
                  <p className="text-sm text-red-700">This linked route belongs at another location.</p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block">
                      Gym grade
                      <select required className={lockedInput}
                        disabled={locked || !selectedGym}
                        value={customGrade ? "custom" : matchedGrade?.id ?? ""}
                        onChange={e => {
                          const custom = e.target.value === "custom";
                          setMembership(setCustomGrades, r.id, custom);
                          const grade = grades.find(g => g.id === e.target.value);
                          updateRoute(r.id, { grade: custom ? "" : grade?.label ?? "" });
                        }}>
                        <option value="">Select a grade</option>
                        {grades.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
                        <option value="custom">Other / unmapped grade</option>
                      </select>
                    </label>
                    {customGrade && (
                      <label className="block mt-2 text-sm">
                        Custom grade
                        <input required className={lockedInput} disabled={locked}
                          value={r.grade} placeholder="e.g. Competition grade"
                          onChange={e => updateRoute(r.id, { grade: e.target.value })} />
                      </label>
                    )}
                    {matchedGrade && r.grade !== matchedGrade.label && !customGrade && (
                      <p className="text-xs text-stone-600 mt-1">Original label: {r.grade}</p>
                    )}
                    {customGrade && <p className="text-xs text-stone-600 mt-1">
                      Unmapped grades are unscored unless you enter an explicit V grade.
                    </p>}
                  </div>
                  <label>
                    Result
                    <select
                      className={input}
                      value={r.result}
                      onChange={(e) => {
                        const result = e.target.value as Route["result"];
                        updateRoute(r.id, {
                          result,
                          ...(result === "flash" ? { attempts: 1 } : {}),
                        });
                      }}
                    >
                      <option value="send">Sent</option>
                      <option
                        value="flash"
                        disabled={
                          current?.priorAttempted === true &&
                          r.result !== "flash"
                        }
                      >
                        Flash
                      </option>
                      <option value="project">Not sent</option>
                    </select>
                  </label>
                  <label>
                    Attempts
                    <input
                      className={
                        input +
                        " disabled:bg-stone-200 disabled:text-stone-500 disabled:border-stone-400 disabled:cursor-not-allowed"
                      }
                      type="number"
                      min="1"
                      step="1"
                      placeholder="Unknown"
                      disabled={r.result === "flash"}
                      value={r.attempts || ""}
                      onChange={(e) =>
                        updateRoute(r.id, { attempts: Number(e.target.value) })
                      }
                    />
                    <p className="mt-1 text-xs text-stone-600">
                      {r.result === "flash"
                        ? "Flash: sent on your first-ever attempt. Locked to 1."
                        : current?.priorAttempted
                          ? "Previously attempted route. Flashes are unavailable."
                          : "Enter attempts in this session, or leave blank if unknown."}
                    </p>
                  </label>
                  <label>
                    Route label (optional)
                    <input
                      className={lockedInput}
                      disabled={locked}
                      placeholder="Orange pinch near cave"
                      value={r.routeLabel ?? ""}
                      onChange={(e) =>
                        updateRoute(r.id, { routeLabel: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Wall (optional)
                    <input
                      className={lockedInput}
                      disabled={locked}
                      placeholder="Comp wall"
                      value={r.wall ?? ""}
                      onChange={(e) =>
                        updateRoute(r.id, { wall: e.target.value })
                      }
                    />
                  </label>
                  {(["style", "hold"] as const).map(category => {
                    const field = category === "style" ? "styles" : "holds";
                    const names = r[field].split(",").map(v => v.trim()).filter(Boolean);
                    return (
                      <div key={category} className="sm:col-span-2">
                        <p className="mb-2">{category === "style" ? "Styles" : "Holds"}</p>
                        <div className="flex flex-wrap gap-2">
                          {catalogue.tags.filter(t => t.category === category).map(tag => {
                            const selected = names.includes(tag.name);
                            return (
                              <button type="button" key={tag.id} aria-pressed={selected}
                                disabled={locked}
                                className={"border-2 border-brand-dark px-3 py-1 text-sm font-bold disabled:opacity-65 disabled:cursor-not-allowed " +
                                  (selected ? "bg-brand-green text-white" : "bg-brand-cream")}
                                onClick={() => updateRoute(r.id, {
                                  [field]: (selected ? names.filter(n => n !== tag.name)
                                    : [...names, tag.name]).join(", "),
                                })}>
                                {tag.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  <label>
                    Beta video
                    <input
                      type="url"
                      className={input}
                      placeholder="https://..."
                      value={r.video}
                      onChange={(e) =>
                        updateRoute(r.id, { video: e.target.value })
                      }
                    />
                  </label>
                </div>
                <label className="block">
                  Route notes
                  <input
                    className={input}
                    value={r.notes}
                    onChange={(e) =>
                      updateRoute(r.id, { notes: e.target.value })
                    }
                  />
                </label>
                {current && current.derivedResult !== "project" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={resultBadgeClass(current.derivedResult)}>
                      {resultLabel(current.derivedResult)}
                    </span>
                    {r.result === "flash" &&
                      current.derivedResult !== "flash" && (
                        <p className="text-sm">
                          Earlier attempts found. This won't count as a flash.
                        </p>
                      )}
                  </div>
                )}
              </div>
            );
          })}
              {draft.routes.length > 0 && (
                <button type="button" onClick={addRoute} className={button + " bg-brand-paper"}>
                  + Add Another Route
                </button>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className={button + " bg-brand-green text-white"}
            >
              {busy ? "Saving..." : "Save Session"}
            </button>
            <button
              type="button"
              className={button}
              onClick={cancelDraft}
            >
              Cancel
            </button>
          </div>
        </fieldset>
        </form>
    );
  }

  return (
    <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
      {dialog && (
        <ConfirmDialog {...dialog}
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            const action = dialog.action;
            setDialog(null);
            action();
          }} />
      )}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl uppercase">Journal</h1>
          <p className="font-mono text-sm">YOUR CLIMBING SESSION LOG</p>
        </div>
        <button
          id="journal-add-session"
          className={button + " journal-focus-target bg-brand-orange text-white disabled:opacity-50"}
          disabled={busy}
          onClick={() => openDraft(newSession(), true)}
        >
          + Log Session
        </button>
      </header>

      {draft && !editingExisting && renderSessionForm()}


      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-xl">SESSION HISTORY ({sessions.length})</h2>
        <div role="group" aria-label="Journal view" className="flex flex-wrap gap-1 border-2 border-brand-dark bg-brand-paper p-1">
          {viewOptions.map(option => (
            <button key={option.value} type="button" aria-pressed={view === option.value}
              onClick={() => chooseView(option.value)}
              className={"border-2 px-2.5 py-1.5 text-xs font-bold uppercase " +
                (view === option.value ? "border-brand-dark bg-brand-dark text-brand-cream" : "border-transparent hover:border-brand-dark")}>
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {!draft && error && <p role="alert" className="text-red-700">{error}</p>}

      {sessions.length === 0 && (
        <div className={card + " text-center"}>
          <p className="font-bold">No sessions logged yet.</p>
          <p>Log your first climbing session to get started.</p>
        </div>
      )}

      <div className={view === "large" ? "grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3 items-start" : view === "compact" ? "space-y-2" : "space-y-6"}>
      {sessions.map((s) => {
        const editing = draft?.id === s.id;
        const logs = history.filter((log) => log.sessionId === s.id);
        const sends = logs.filter(
          (log) =>
            log.derivedResult === "send" || log.derivedResult === "flash",
        ).length;
        const flashes = logs.filter(
          (log) => log.derivedResult === "flash",
        ).length;
        const repeats = logs.filter(
          (log) => log.derivedResult === "repeat",
        ).length;
        const projects = logs.filter(
          (log) => log.derivedResult === "project",
        ).length;

        return (
          <article
            key={s.id}
            className={editing ? goldCard + " min-w-0 space-y-3 sm:col-span-full" :
              view === "compact" ? "min-w-0 border-2 border-brand-dark bg-brand-cream p-3 space-y-2" :
              card + " min-w-0 space-y-3"}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className={"min-w-0 break-words " + (view === "compact" && !editing ? "flex flex-wrap items-baseline gap-x-3 gap-y-1" : "")}>
                <p className="font-mono text-sm">{s.date}</p>
                <h3 id={"journal-session-" + s.id} tabIndex={-1} className={"journal-focus-target font-heading uppercase " + (view === "compact" && !editing ? "text-base" : "text-xl")}>{s.gym}</h3>
                <p className={view === "compact" && !editing ? "text-sm" : ""}>{[s.outlet, s.duration && s.duration + " min"].filter(Boolean).join(" · ")}</p>
              </div>
              {editing ? (
                <span className="border-2 border-brand-dark bg-[#E8B94A] px-3 py-2 font-mono text-xs font-bold">
                  EDITING SESSION
                </span>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={button + " bg-brand-paper " + (view === "compact" ? "text-xs !px-2 !py-1" : "")}
                    disabled={busy}
                    onClick={() => openDraft(s, false)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={button + " text-red-700 hover:bg-red-100 " + (view === "compact" ? "text-xs !px-2 !py-1" : "")}
                    disabled={busy}
                    onClick={() => void deleteSession(s.id)}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>

            {editing ? renderSessionForm() : (
              <>
            {view === "large" && (
              <div className="border-y border-brand-dark/30 py-3">
                <p className="font-heading text-4xl text-brand-orange">{sends}</p>
                <p className="font-mono text-xs font-bold uppercase">Unique sends</p>
              </div>
            )}
            <div className={"flex flex-wrap gap-3 font-mono font-bold " + (view === "compact" ? "text-xs" : "text-sm")}>
              {view !== "large" && <span className="text-brand-orange">{sends} SENDS</span>}
              <span>{flashes} FLASHES</span>
              {repeats > 0 && (
                <span className="text-[#486A84]">{repeats} REPEATS</span>
              )}
              <span>{projects} PROJECTS</span>
            </div>

            {view !== "compact" && s.notes && <p className="break-words">{s.notes}</p>}

            <details>
              <summary className="cursor-pointer font-bold">
                {view === "compact" ? "Session details" : "View routes"} ({s.routes.length})
              </summary>
              <div className="mt-3 space-y-2">
                {view === "compact" && s.notes && <p className="break-words text-sm">{s.notes}</p>}
                {logs.map((r) => (
                  <div
                    key={r.id}
                    className="border-2 border-brand-dark bg-brand-paper p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading">{r.grade}</span>
                      <span className={resultBadgeClass(r.derivedResult)}>
                        {resultLabel(r.derivedResult)}
                      </span>
                      <span className="font-mono text-xs">
                        {r.attempts > 0 ? r.attempts + " attempts" : "Unknown attempts"}
                      </span>
                    </div>
                    {(r.routeLabel || r.wall) && (
                      <p className="text-sm font-semibold">
                        {[r.routeLabel, r.wall].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    <p className="text-sm">
                      {[r.styles, r.holds].filter(Boolean).join(" · ")}
                    </p>
                    {r.notes && <p className="text-sm">{r.notes}</p>}
                    {r.video && /^https?:\/\//i.test(r.video) && (
                      <a
                        href={r.video}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm underline"
                      >
                        Beta video ↗
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </details>
              </>
            )}
          </article>
        );
      })}
      </div>
    </main>
  );
}
