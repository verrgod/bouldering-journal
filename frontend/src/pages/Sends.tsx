import { useEffect, useState } from "react";
import { readSessions, isSend, isFlash } from "../lib/journal";

const input = "border-2 border-brand-dark bg-brand-cream px-3 py-2 text-sm";

const card =
  "border-2 border-brand-dark bg-brand-cream shadow-[3px_3px_0_var(--color-brand-dark)]";

type Filters = {
  gyms: string[];
  grades: string[];
  styles: string[];
  holds: string[];
};

const emptyFilters: Filters = {
  gyms: [],
  grades: [],
  styles: [],
  holds: [],
};

const normalize = (value: string) => value.trim().toLowerCase();

const tags = (value: string) => value.split(",").map(normalize).filter(Boolean);

const unique = (values: string[]) =>
  [...new Set(values.map(normalize).filter(Boolean))].sort();

const chip = (active: boolean) =>
  "border-2 border-brand-dark px-3 py-1.5 font-semibold capitalize " +
  (active
    ? "bg-brand-dark text-brand-cream"
    : "bg-brand-cream hover:bg-brand-paper");

function FilterGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <h3 className="font-bold uppercase tracking-wide">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            type="button"
            key={option}
            className={chip(selected.includes(option))}
            aria-pressed={selected.includes(option)}
            onClick={() => onToggle(option)}
          >
            {option}
          </button>
        ))}
        {options.length === 0 && <p className="text-sm">No options yet.</p>}
      </div>
    </div>
  );
}

export default function Sends() {
  const [sessions, setSessions] = useState(readSessions);
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  function toggleFilter(group: keyof Filters, value: string) {
    setFilters((prev) => ({
      ...prev,
      [group]: prev[group].includes(value)
        ? prev[group].filter((v) => v !== value)
        : [...prev[group], value],
    }));
  }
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
  const sends = sessions.flatMap((session) =>
    session.routes.filter(isSend).map((route) => ({
      ...route,
      date: session.date,
      gym: session.gym,
      outlet: session.outlet,
      sessionId: session.id,
    })),
  );

  const options: Record<keyof Filters, string[]> = {
    gyms: unique(sends.map((s) => s.gym)),
    grades: unique(sends.map((s) => s.grade)),
    styles: unique(sends.flatMap((s) => tags(s.styles))),
    holds: unique(sends.flatMap((s) => tags(s.holds))),
  };

  const activeCount =
    Object.values(filters).reduce((n, group) => n + group.length, 0) +
    (result !== "all" ? 1 : 0);
  const flashes = sends.filter(isFlash).length;

  const filtered = sends
    .filter(
      (s) => !filters.gyms.length || filters.gyms.includes(normalize(s.gym)),
    )
    .filter(
      (s) =>
        !filters.grades.length || filters.grades.includes(normalize(s.grade)),
    )
    .filter(
      (s) =>
        !filters.styles.length ||
        tags(s.styles).some((t) => filters.styles.includes(t)),
    )
    .filter(
      (s) =>
        !filters.holds.length ||
        tags(s.holds).some((t) => filters.holds.includes(t)),
    )
    .filter(
      (s) =>
        result === "all" || (result === "flash" ? isFlash(s) : !isFlash(s)),
    )
    .filter((s) =>
      [s.date, s.gym, s.outlet, s.grade, s.styles, s.holds, s.notes]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "newest"
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date),
    );

  return (
    <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
      <header>
        <h1 className="font-heading text-3xl uppercase">Sends Log</h1>
        <p className="font-mono text-sm">EVERY BOULDER YOU'VE CONQUERED</p>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            label: "Total Sends",
            value: sends.length,
            color: "text-brand-orange",
          },
          { label: "Flashes", value: flashes, color: "text-brand-dark" },
          {
            label: "Flash Rate",
            value: sends.length
              ? Math.round((flashes / sends.length) * 100) + "%"
              : "—",
            color: "text-brand-green",
          },
        ].map((stat) => (
          <div key={stat.label} className={card + " p-4"}>
            <p className="font-bold uppercase tracking-wide">{stat.label}</p>
            <p className={"font-heading text-3xl " + stat.color}>
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      <section className={card}>
        <div className="border-b-2 border-brand-dark p-4 space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              className={input + " min-w-0 flex-1"}
              placeholder="Search sends..."
              aria-label="Search sends"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />

            <select
              className={input}
              aria-label="Sort sends"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>

            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="send-filters"
              className={
                "border-2 border-brand-dark px-4 py-2 font-bold uppercase " +
                (filtersOpen
                  ? "bg-brand-dark text-brand-cream"
                  : "bg-brand-paper")
              }
              onClick={() => setFiltersOpen((open) => !open)}
            >
              Filters {activeCount > 0 && "(" + activeCount + ")"}
              {filtersOpen ? " −" : " +"}
            </button>
          </div>

          {filtersOpen && (
            <div
              id="send-filters"
              className="space-y-5 border-2 border-brand-dark bg-brand-paper p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg">REFINE RESULTS</h2>

                <button
                  type="button"
                  className="font-bold underline disabled:opacity-40"
                  disabled={activeCount === 0}
                  onClick={() => {
                    setFilters(emptyFilters);
                    setResult("all");
                  }}
                >
                  Clear all
                </button>
              </div>

              {(
                [
                  ["gyms", "Gym"],
                  ["grades", "Gym grade"],
                  ["styles", "Climbing style"],
                  ["holds", "Hold type"],
                ] as const
              ).map(([key, title]) => (
                <FilterGroup
                  key={key}
                  title={title}
                  options={options[key]}
                  selected={filters[key]}
                  onToggle={(value) => toggleFilter(key, value)}
                />
              ))}

              <div className="space-y-2">
                <h3 className="font-bold uppercase tracking-wide">Result</h3>
                <div className="flex flex-wrap gap-2">
                  {[
                    ["all", "All sends"],
                    ["flash", "Flashes"],
                    ["send", "Non-flash sends"],
                  ].map(([value, label]) => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={result === value}
                      className={chip(result === value)}
                      onClick={() => setResult(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <p className="font-mono text-xs uppercase">
            {filtered.length} of {sends.length} sends
          </p>
        </div>
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:hidden">
            {filtered.map((s) => (
              <article
                key={s.sessionId + ":" + s.id}
                className="min-w-0 space-y-3 border-2 border-brand-dark bg-brand-paper p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs">{s.date}</p>
                    <h3 className="font-bold uppercase">{s.gym}</h3>
                    <p className="text-sm">{s.outlet || "—"}</p>
                  </div>

                  <span className="border-2 border-brand-dark bg-brand-cream px-3 py-1 font-heading text-lg">
                    {s.grade}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-brand-dark/30 pt-3">
                  <span
                    className={
                      "border-2 border-brand-dark px-2 py-1 font-mono text-xs font-bold " +
                      (isFlash(s)
                        ? "bg-[#E8B94A]"
                        : "bg-brand-green text-white")
                    }
                  >
                    {isFlash(s) ? "FLASH" : "SENT"}
                  </span>

                  <span className="font-mono text-xs">
                    {s.attempts} {s.attempts === 1 ? "attempt" : "attempts"}
                  </span>
                </div>

                {(s.styles || s.holds) && (
                  <div className="flex flex-wrap gap-2">
                    {[s.styles, s.holds]
                      .filter(Boolean)
                      .join(",")
                      .split(",")
                      .map((tag) => tag.trim())
                      .filter(Boolean)
                      .map((tag, i) => (
                        <span
                          key={tag + i}
                          className="border border-brand-dark bg-brand-cream px-2 py-1 text-xs"
                        >
                          {tag}
                        </span>
                      ))}
                  </div>
                )}

                {s.notes && <p className="break-words text-sm">{s.notes}</p>}

                {s.video && /^https?:\/\//i.test(s.video) && (
                  <a
                    href={s.video}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block font-bold underline"
                  >
                    Watch beta ↗
                  </a>
                )}
              </article>
            ))}

            {filtered.length === 0 && (
              <p className="py-6 text-center sm:col-span-2">
                {sends.length
                  ? "No sends match your filters."
                  : "No sends logged yet. Add a session in Journal."}
              </p>
            )}
          </div>
          <div className="hidden overflow-x-auto xl:block">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-brand-dark text-brand-cream">
              <tr>
                {[
                  "Date",
                  "Gym / Outlet",
                  "Grade",
                  "Style",
                  "Holds",
                  "Attempts",
                  "Result",
                  "Notes",
                  "Beta",
                ].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className="px-4 py-3 font-mono text-xs uppercase tracking-wide"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filtered.map((s) => (
                <tr
                  key={s.sessionId + ":" + s.id}
                  className="border-b border-brand-dark/20 odd:bg-brand-cream even:bg-brand-paper"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono">
                    {s.date}
                  </td>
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
                  <td className="max-w-52 break-words px-4 py-3">
                    {s.notes || "—"}
                  </td>
                  <td className="px-4 py-3">
                    {s.video && /^https?:\/\//i.test(s.video) ? (
                      <a
                        href={s.video}
                        target="_blank"
                        rel="noreferrer"
                        className="whitespace-nowrap font-bold underline"
                      >
                        Watch ↗
                      </a>
                    ) : (
                      "—"
                    )}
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
