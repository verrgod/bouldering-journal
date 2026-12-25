import { useEffect, useState } from "react";
import { readSessions, isSend, isFlash } from "../lib/journal";

const input =
  "border-2 border-brand-dark bg-brand-cream px-3 py-2 text-sm";

const card =
  "border-2 border-brand-dark bg-brand-cream shadow-[3px_3px_0_var(--color-brand-dark)]";

export default function Sends() {
  const [sessions, setSessions] = useState(readSessions);
  const [query, setQuery] = useState("");
  const [gym, setGym] = useState("all");
  const [result, setResult] = useState("all");
  const [sort, setSort] = useState("newest");

  useEffect(() => {
    const sync = () => setSessions(readSessions());
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  // Convert session-based data into individual send records.
  const sends = sessions.flatMap(session =>
    session.routes.filter(isSend).map(route => ({
      ...route,
      date: session.date,
      gym: session.gym,
      outlet: session.outlet,
      sessionId: session.id,
    }))
  );

  const gymOptions = [...new Set(sends.map(s => s.gym))].sort();
  const flashes = sends.filter(isFlash).length;

  const filtered = sends
    .filter(s => gym === "all" || s.gym === gym)
    .filter(s =>
      result === "all" ||
      (result === "flash" ? isFlash(s) : !isFlash(s))
    )
    .filter(s =>
      [s.date, s.gym, s.outlet, s.grade, s.styles, s.holds, s.notes]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
    .sort((a, b) =>
      sort === "newest"
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date)
    );

  return (
    <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
      <header>
        <h1 className="font-heading text-3xl uppercase">Sends Log</h1>
        <p className="font-mono text-sm">EVERY BOULDER YOU'VE CONQUERED</p>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Total Sends", value: sends.length, color: "text-brand-orange" },
          { label: "Flashes", value: flashes, color: "text-brand-dark" },
          {
            label: "Flash Rate",
            value: sends.length ? Math.round(flashes / sends.length * 100) + "%" : "—",
            color: "text-brand-green",
          },
        ].map(stat => (
          <div key={stat.label} className={card + " p-4"}>
            <p className="font-bold uppercase tracking-wide">{stat.label}</p>
            <p className={"font-heading text-3xl " + stat.color}>{stat.value}</p>
          </div>
        ))}
      </section>

      <section className={card}>
        <div className="border-b-2 border-brand-dark p-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <input
              className={input + " w-full"}
              placeholder="Search grade, style, note..."
              aria-label="Search sends"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />

            <select className={input} aria-label="Filter gym"
              value={gym} onChange={e => setGym(e.target.value)}>
              <option value="all">All gyms</option>
              {gymOptions.map(name => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>

            <select className={input} aria-label="Filter send result"
              value={result} onChange={e => setResult(e.target.value)}>
              <option value="all">All sends</option>
              <option value="flash">Flashes only</option>
              <option value="send">Non-flash sends</option>
            </select>

            <select className={input} aria-label="Sort sends"
              value={sort} onChange={e => setSort(e.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>

          <p className="mt-3 font-mono text-xs uppercase">
            {filtered.length} of {sends.length} sends
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-brand-dark text-brand-cream">
              <tr>
                {["Date", "Gym / Outlet", "Grade", "Style", "Holds", "Attempts", "Result", "Notes", "Beta"].map(label => (
                  <th key={label} scope="col"
                    className="px-4 py-3 font-mono text-xs uppercase tracking-wide">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filtered.map(s => (
                <tr
                  key={s.sessionId + ":" + s.id}
                  className="border-b border-brand-dark/20 odd:bg-brand-cream even:bg-brand-paper"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono">{s.date}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold">{s.gym}</p>
                    <p className="text-xs">{s.outlet || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block whitespace-nowrap border-2 border-brand-dark bg-brand-cream px-2 py-1 font-mono font-bold">
                      {s.grade}
                    </span>
                  </td>
                  <td className="px-4 py-3">{s.styles || "—"}</td>
                  <td className="px-4 py-3">{s.holds || "—"}</td>
                  <td className="px-4 py-3 font-mono">{s.attempts}</td>
                  <td className="px-4 py-3">
                    {isFlash(s) ? (
                      <span className="inline-block border-2 border-brand-dark bg-[#E8B94A] px-2 py-1 font-mono text-xs font-bold">
                        FLASH
                      </span>
                    ) : (
                      <span className="font-mono text-xs font-bold text-brand-green">
                        SENT
                      </span>
                    )}
                  </td>
                  <td className="max-w-52 break-words px-4 py-3">{s.notes || "—"}</td>
                  <td className="px-4 py-3">
                    {s.video && /^https?:\/\//i.test(s.video) ? (
                      <a href={s.video} target="_blank" rel="noreferrer"
                        className="whitespace-nowrap font-bold underline">
                        Watch ↗
                      </a>
                    ) : "—"}
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-10 text-center">
                    {sends.length
                      ? "No sends match your filters."
                      : "No sends logged yet. Add a session in Journal."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}