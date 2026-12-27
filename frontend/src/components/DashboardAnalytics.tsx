// components/DashboardAnalytics.tsx

import { useMemo, useState, type ReactNode } from "react";
import type { Session } from "../lib/journal";
import { resultBadgeClass, resultLabel } from "../lib/journal";
import { monthlyVolume, RANGE_MONTHS, formatGradeBand } from "../lib/analytics";
import type { DashboardData, Range, RadarMode } from "../lib/analytics";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts";

const ORANGE = "var(--color-brand-orange)";
const GREEN = "var(--color-brand-green)";
const GOLD = "var(--color-brand-gold, #E8B94A)";

function Panel({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 bg-brand-cream border-2 border-black p-3 md:p-5 shadow-brutal ${className}`}
    >
      <h3 className="font-heading font-bold text-base sm:text-lg mb-3 md:mb-4 uppercase">{title}</h3>
      {children}
    </section>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`px-3 py-1 border-2 border-black font-mono text-xs font-bold transition-colors ${active ? "bg-brand-orange text-white" : "bg-brand-paper text-black hover:bg-brand-green hover:text-white"}`}
    >
      {children}
    </button>
  );
}

export default function DashboardAnalytics({ sessions, analytics }: { sessions: Session[]; analytics: DashboardData }) {
  const [range, setRange] = useState<Range>("6M");
  const [mode, setMode] = useState<RadarMode>("top100");
  const monthlyData = useMemo(() =>
    monthlyVolume(sessions, analytics.firstSends, range),
    [sessions, analytics.firstSends, range]);
  const grades = analytics.grades;
  const peak = Math.max(0, ...analytics.stylePoints.map(row => row[mode]));
  const radarData = analytics.stylePoints.map(row => ({
    style: row.style,
    score: peak > 0 ? Math.round((row[mode] / peak) * 100) : 0,
    points: row[mode],
  }));
  const ranked = [...radarData].sort((a, b) => b.points - a.points);
  const strengths = ranked.filter(row => row.points > 0).slice(0, 2);
  const weaknesses = peak > 0 ? [...ranked].reverse().slice(0, 2) : [];
  const recentSends = analytics.recent;

  return (
    <>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 md:gap-6">
        <Panel title="Monthly volume" className="xl:col-span-2">
          <div className="overflow-x-auto">
             <div className="h-[280px] md:h-[300px]" style={{ minWidth: monthlyData.length > 6 ? monthlyData.length * 40 + 40 : undefined }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} minTickGap={2} />
                <YAxis width={34} tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="regularSends"
                  name="Other sends"
                  stackId="sends"
                  fill={ORANGE}
                />
                <Bar
                  dataKey="flashes"
                  name="Flashes"
                  stackId="sends"
                  fill={GOLD}
                  stroke="#a16207"
                  strokeWidth={1}
                />
                <Bar dataKey="sessions" name="Sessions" fill={GREEN} />
              </BarChart>
            </ResponsiveContainer>
             </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {(Object.keys(RANGE_MONTHS) as Range[]).map((item) => (
              <FilterButton
                key={item}
                active={range === item}
                onClick={() => setRange(item)}
              >
                {item}
              </FilterButton>
            ))}
          </div>
        </Panel>

        <Panel title="Grade distribution">
          <p className="font-mono text-xs text-stone-600 mb-3">
            Estimated V-grade bands
          </p>
          {grades.length === 0 ? (
            <div className="h-[280px] flex items-center justify-center text-sm font-mono text-stone-600">
              Log a send to see your grade distribution.
            </div>
          ) : (
          <div style={{ height: Math.max(280, grades.length * 29) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={grades} layout="vertical" margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="grade"
                  width={72}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="sends" name="Unique sends" fill={ORANGE} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 md:gap-6">
        <Panel title="Climbing style graph" className="xl:col-span-2">
          <p className="font-mono text-xs text-stone-600 mb-4">
            Difficulty-weighted unique sends relative to your most represented style.
            Multi-style routes split their points across matching styles.
          </p>
          <p className="font-mono text-xs text-stone-600 mb-2">
            {mode === "top100"
              ? analytics.top100Count + " rated routes · " + analytics.top100Points.toFixed(1) + " weighted points"
              : analytics.ratedCount + " rated routes"}
            {" · "}{mode === "top100" ? analytics.taggedTop100 : analytics.taggedRated} style-tagged
          </p>
          {peak > 0 ? (
          <div className="h-[270px] sm:h-[330px] md:h-[455px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                data={radarData}
                outerRadius="90%"
                margin={{ top: 25, right: 46, bottom: 25, left: 46 }}
              >
                <PolarGrid />
                <PolarAngleAxis dataKey="style" tick={(props) => {
                  const { x, y, textAnchor, payload } = props;
                  const lines = String(payload.value).split(" / ");
                  return (
                    <text x={x} y={y} textAnchor={textAnchor} fill="currentColor" fontSize={11}>
                      {lines.map((line, index) => (
                        <tspan key={line} x={x} dy={index === 0 ? (lines.length > 1 ? "-0.4em" : "0.3em") : "1.15em"}>{line}</tspan>
                      ))}
                    </text>
                  );
                }} />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tickCount={5} axisLine={false} tickFormatter={(value) => value === 100 ? "" : String(value)} tick={{ fontSize: 10, fill: "#70665a" }} />
                <Radar
                  dataKey="score"
                  name="Relative score"
                  stroke={ORANGE}
                  fill={ORANGE}
                  fillOpacity={0.35}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          ) : (
            <div className="h-[270px] sm:h-[330px] md:h-[455px] flex items-center justify-center text-center font-mono text-sm text-stone-600">
              Log rated, style-tagged sends to build your climbing profile.
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            <FilterButton
              active={mode === "top100"}
              onClick={() => setMode("top100")}
            >
              Hardest 100 Routes
            </FilterButton>
            <FilterButton
              active={mode === "all"}
              onClick={() => setMode("all")}
            >
              All Routes
            </FilterButton>
          </div>
        </Panel>

        <div className="space-y-6">
          {[
            { title: "STRENGTHS", items: strengths, color: "bg-brand-green" },
            {
              title: "WEAKNESSES",
              items: weaknesses,
              color: "bg-brand-orange",
            },
          ].map((group) => (
            <section
              key={group.title}
              className={`${group.color} text-white border-2 border-black p-3 md:p-5 shadow-brutal`}
            >
              <h4 className="font-heading font-bold text-sm mb-3">
                {group.title}
              </h4>
              {group.items.length === 0 && (
                <p className="font-mono text-sm">Not enough weighted data yet.</p>
              )}
              {group.title === "WEAKNESSES" && group.items.length > 0 && (
                <p className="text-xs font-mono opacity-90 mb-2">Lower recorded exposure, not a skill rating.</p>
              )}
              {group.items.map((row) => (
                <div
                  key={row.style}
                  className="flex justify-between gap-2 font-mono text-sm py-1"
                >
                  <span>{row.style}</span>
                  <span>{row.score}%</span>
                </div>
              ))}
            </section>
          ))}

          <Panel title="Recent sends">
            <div className="space-y-3 font-mono text-xs">
              {recentSends.length === 0 && <p>No sends logged yet.</p>}
              {recentSends.map((send) => (
                <div key={send.id}
                  className="border-b border-stone-300 pb-2 last:border-b-0">
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-bold">
                      {send.grade} · {formatGradeBand(send)}
                    </span>
                    <span className="whitespace-nowrap text-stone-500">
                      {new Date(send.date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                  <p className="text-stone-600 mt-1">{[send.gym, send.outlet].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1">{[send.styles, send.holds].filter(Boolean).join(" · ") || "Untagged"}</p>
                  <div className="flex flex-wrap items-center mt-1 gap-2">
                    <span className={resultBadgeClass(send.derivedResult)}>{resultLabel(send.derivedResult)}</span>
                    <span>{send.attempts > 0 ? send.attempts + " att" : "Unknown attempts"}</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
