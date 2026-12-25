// components/DashboardAnalytics.tsx

import { useState, type ReactNode } from "react";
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
const GOLD = "var(--color-brand-gold)";

// Snapshot from All Things Bouldering, December 2026.
const monthlyRows: [string, number, number, number][] = [
  ["Jun 25", 1, 0, 0],
  ["Jul 25", 5, 1, 0],
  ["Aug 25", 5, 1, 2],
  ["Sep 25", 6, 1, 4],
  ["Oct 25", 0, 0, 2],
  ["Nov 25", 10, 2, 4],
  ["Dec 25", 4, 0, 3],
  ["Jan 26", 0, 0, 1],
  ["Feb 26", 4, 2, 1],
  ["Mar 26", 0, 0, 0],
  ["Apr 26", 7, 4, 3],
  ["May 26", 8, 4, 5],
  ["Jun 26", 22, 3, 7],
  ["Jul 26", 23, 4, 6],
  ["Aug 26", 14, 4, 7],
  ["Sep 26", 15, 6, 5],
  ["Oct 26", 9, 5, 3],
  ["Nov 26", 16, 6, 4],
  ["Dec 26", 4, 2, 2],
];

const monthly = monthlyRows.map(([month, sends, flashes, sessions]) => ({
  month,
  sends,
  regularSends: sends - flashes,
  flashes,
  sessions,
}));

const grades = [
  { grade: "V2–V3", sends: 2 },
  { grade: "V3–V4", sends: 24 },
  { grade: "V3–V5", sends: 42 },
  { grade: "V4–V5", sends: 73 },
  { grade: "V4–V6", sends: 2 },
  { grade: "V5–V6", sends: 3 },
  { grade: "V5–V7", sends: 1 },
  { grade: "Unrated", sends: 6 },
];

// Prototype style mapping from existing route tags.
const stylePoints = [
  { style: "Slab / balance", top100: 41.5, all: 249.4 },
  { style: "Overhang", top100: 22.8, all: 144.8 },
  { style: "Dyno / dynamic", top100: 22.4, all: 132.6 },
  { style: "Coordination", top100: 8.8, all: 63.3 },
  { style: "Technical", top100: 12.3, all: 111.7 },
  { style: "Compression / tension", top100: 1.6, all: 2.8 },
];

const recentSends = [
  {
    date: "18 Dec",
    gym: "The Climb · Yeonnam",
    grade: "Pink (7)",
    band: "V4–V6",
    attempts: "2 att",
    style: "Dyno, overhang",
  },
  {
    date: "10 Dec",
    gym: "Boulder Planet · Sembawang",
    grade: "7",
    band: "V4–V5",
    attempts: "2 att",
    style: "Dyno",
  },
  {
    date: "10 Dec",
    gym: "Boulder Planet · Sembawang",
    grade: "Comp wall",
    band: "Unrated",
    attempts: "Flash",
    style: "Overhang, crimp",
  },
  {
    date: "10 Dec",
    gym: "Boulder Planet · Sembawang",
    grade: "6",
    band: "V3–V5",
    attempts: "Flash",
    style: "Overhang",
  },
  {
    date: "29 Nov",
    gym: "Boulder Movement · Bugis",
    grade: "5 petal",
    band: "V4–V5",
    attempts: "Flash",
    style: "Pinch, slab",
  },
];

const ranges = { "1M": 1, "3M": 3, "6M": 6, "1Y": 12, ALL: Infinity };
type Range = keyof typeof ranges;
type RadarMode = "top100" | "all";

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
      className={`min-w-0 bg-brand-cream border-2 border-black p-5 shadow-brutal ${className}`}
    >
      <h3 className="font-heading font-bold text-lg mb-4 uppercase">{title}</h3>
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

export default function DashboardAnalytics() {
  const [range, setRange] = useState<Range>("6M");
  const [mode, setMode] = useState<RadarMode>("top100");

  const monthlyData = range === "ALL" ? monthly : monthly.slice(-ranges[range]);

  const peak = Math.max(1, ...stylePoints.map((row) => row[mode]));
  const radarData = stylePoints.map((row) => ({
    style: row.style,
    score: Math.round((row[mode] / peak) * 100),
  }));

  const ranked = [...radarData].sort((a, b) => b.score - a.score);
  const strengths = ranked.slice(0, 2);
  const weaknesses = ranked.slice(-2).reverse();

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel title="Monthly volume" className="lg:col-span-2">
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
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

          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {(Object.keys(ranges) as Range[]).map((item) => (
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
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={grades} layout="vertical">
                <XAxis type="number" allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="grade"
                  width={72}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="sends" fill={ORANGE} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel title="Climbing style graph" className="lg:col-span-2">
          <p className="font-mono text-xs text-stone-600 mb-4">
            Difficulty-weighted sends relative to your most represented style.
          </p>
          <div className="h-[360px] md:h-[455px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                data={radarData}
                outerRadius="78%"
                margin={{ top: 20, right: 40, bottom: 20, left: 40 }}
              >
                <PolarGrid />
                <PolarAngleAxis dataKey="style" tick={{ fontSize: 12 }} />
                <PolarRadiusAxis domain={[0, 100]} tickCount={5} />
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
          <div className="flex justify-center gap-2 mt-4">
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
              className={`${group.color} text-white border-2 border-black p-5 shadow-brutal`}
            >
              <h4 className="font-heading font-bold text-sm mb-3">
                {group.title}
              </h4>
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
              {recentSends.map((send, i) => (
                <div
                  key={i}
                  className="border-b border-stone-300 pb-2 last:border-b-0"
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-bold">
                      {send.grade} · {send.band}
                    </span>
                    <span className="whitespace-nowrap text-stone-500">
                      {send.date}
                    </span>
                  </div>
                  <p className="text-stone-600 mt-1">{send.gym}</p>
                  <p className="mt-1">{send.style}</p>
                  <span
                    className={`inline-block mt-1 px-2 py-0.5 border border-black font-bold ${send.attempts === "Flash" ? "bg-brand-green text-white" : "bg-brand-paper"}`}
                  >
                    {send.attempts}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
