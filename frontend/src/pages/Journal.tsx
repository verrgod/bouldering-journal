import { useState } from "react";
import type { FormEvent } from "react";
import { isFlash, isSend, readSessions, writeSessions } from "../lib/journal";
import type { Route, Session } from "../lib/journal";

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

const button =
  "cursor-pointer border-2 border-brand-dark px-4 py-2 font-bold uppercase tracking-wide";

export default function Journal() {
  const [sessions, setSessions] = useState<Session[]>(readSessions);
  const [draft, setDraft] = useState<Session | null>(null);
  const [error, setError] = useState("");

  const updateRoute = (id: string, patch: Partial<Route>) =>
    setDraft(
      (s) =>
        s && {
          ...s,
          routes: s.routes.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        },
    );

  function saveSession(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft || !draft.gym.trim()) return;

    const updated = [
      ...sessions.filter((s) => s.id !== draft.id),
      { ...draft, gym: draft.gym.trim() },
    ].sort((a, b) => b.date.localeCompare(a.date));

    try {
      writeSessions(updated);
      setSessions(updated);
      setDraft(null);
      setError("");
    } catch {
      setError("Could not save this session. Please try again.");
    }
  }

  return (
    <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl uppercase">Journal</h1>
          <p className="font-mono text-sm">YOUR CLIMBING SESSION LOG</p>
        </div>
        <button
          className={button + " bg-brand-orange text-white"}
          onClick={() => {
            setDraft(newSession());
            setError("");
          }}
        >
          + Log Session
        </button>
      </header>

      {draft && (
        <form className={card + " space-y-4"} onSubmit={saveSession}>
          <h2 className="font-heading text-xl">SESSION DETAILS</h2>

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
              <input
                required
                className={input}
                placeholder="Boulder Planet"
                value={draft.gym}
                onChange={(e) => setDraft({ ...draft, gym: e.target.value })}
              />
            </label>
            <label>
              Outlet
              <input
                className={input}
                placeholder="Sembawang"
                value={draft.outlet}
                onChange={(e) => setDraft({ ...draft, outlet: e.target.value })}
              />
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

          <div className="flex items-center justify-between border-t-2 pt-4">
            <h3 className="font-bold uppercase">
              Routes ({draft.routes.length})
            </h3>
            <button
              type="button"
              className={button + " bg-brand-paper"}
              onClick={() =>
                setDraft({ ...draft, routes: [...draft.routes, newRoute()] })
              }
            >
              + Add Route
            </button>
          </div>

          {draft.routes.map((r, i) => (
            <div
              key={r.id}
              className="space-y-3 border-2 border-brand-dark bg-brand-paper p-3"
            >
              <div className="flex justify-between">
                <span className="font-mono">ROUTE {i + 1}</span>
                <button
                  type="button"
                  className="font-bold underline"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      routes: draft.routes.filter((x) => x.id !== r.id),
                    })
                  }
                >
                  Remove
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  Gym grade
                  <input
                    required
                    className={input}
                    placeholder="7 / Pink / 5 petal"
                    value={r.grade}
                    onChange={(e) =>
                      updateRoute(r.id, { grade: e.target.value })
                    }
                  />
                </label>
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
                    <option value="flash">Flash</option>
                    <option value="project">Not sent</option>
                  </select>
                </label>
                <label>
                  Attempts
                  <input
                    required
                    className={input + " disabled:bg-stone-200 disabled:text-stone-500 disabled:border-stone-400 disabled:cursor-not-allowed"}
                    type="number"
                    min="1"
                    step="1"
                    disabled={r.result === "flash"}
                    value={r.attempts || ""}
                    onChange={(e) =>
                      updateRoute(r.id, {
                        attempts: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Styles
                  <input
                    className={input}
                    placeholder="Dyno, overhang"
                    value={r.styles}
                    onChange={(e) =>
                      updateRoute(r.id, { styles: e.target.value })
                    }
                  />
                </label>
                <label>
                  Holds
                  <input
                    className={input}
                    placeholder="Crimp, pinch"
                    value={r.holds}
                    onChange={(e) =>
                      updateRoute(r.id, { holds: e.target.value })
                    }
                  />
                </label>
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
                  onChange={(e) => updateRoute(r.id, { notes: e.target.value })}
                />
              </label>
              {isFlash(r) && (
                <span className="inline-block border-2 border-brand-dark bg-[#E8B94A] px-2 font-mono font-bold">
                  FLASH
                </span>
              )}
            </div>
          ))}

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
              Save Session
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                setDraft(null);
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <h2 className="font-heading text-xl">
        SESSION HISTORY ({sessions.length})
      </h2>

      {sessions.length === 0 && (
        <div className={card + " text-center"}>
          <p className="font-bold">No sessions logged yet.</p>
          <p>Log your first climbing session to get started.</p>
        </div>
      )}

      {sessions.map((s) => {
        const sends = s.routes.filter(isSend).length;
        const flashes = s.routes.filter(isFlash).length;

        return (
          <article key={s.id} className={card + " space-y-3"}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-mono text-sm">{s.date}</p>
                <h3 className="font-heading text-xl uppercase">{s.gym}</h3>
                <p>
                  {[s.outlet, s.duration && s.duration + " min"]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <button
                className={button + " bg-brand-paper"}
                onClick={() => {
                  setDraft(s);
                  setError("");
                }}
              >
                Edit
              </button>
            </div>

            <div className="flex flex-wrap gap-3 font-mono text-sm font-bold">
              <span className="text-brand-orange">{sends} SENDS</span>
              <span>{flashes} FLASHES</span>
              <span>{s.routes.length - sends} PROJECTS</span>
            </div>

            {s.notes && <p>{s.notes}</p>}

            <details>
              <summary className="cursor-pointer font-bold">
                View routes ({s.routes.length})
              </summary>
              <div className="mt-3 space-y-2">
                {s.routes.map((r) => (
                  <div
                    key={r.id}
                    className="border-2 border-brand-dark bg-brand-paper p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading">{r.grade}</span>
                      <span
                        className={
                          "border-2 border-brand-dark px-2 font-mono text-xs " +
                          (isFlash(r)
                            ? "bg-[#E8B94A]"
                            : r.result === "send"
                              ? "bg-brand-green text-white"
                              : "bg-brand-paper")
                        }
                      >
                        {isFlash(r)
                          ? "FLASH"
                          : r.result === "send"
                            ? "SENT"
                            : "PROJECT"}
                      </span>
                      <span className="font-mono text-xs">
                        {r.attempts} attempts
                      </span>
                    </div>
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
          </article>
        );
      })}
    </main>
  );
}
