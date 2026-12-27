// pages/Dashboard.tsx
import {
  faMountain,
  faArrowTrendUp,
  faBolt,
  faCalendarDays,
} from "@fortawesome/free-solid-svg-icons";
import { useMemo } from "react";
import type { Session } from "../lib/journal";
import { getDashboardAnalytics } from "../lib/analytics";
import StatCard from "../components/StatCard";
import DashboardAnalytics from "../components/DashboardAnalytics";

export default function Dashboard({ sessions }: { sessions: Session[] }) {
  const analytics = useMemo(() => getDashboardAnalytics(sessions), [sessions]);
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="p-3 sm:p-4 md:p-8 space-y-5 md:space-y-8 min-w-0">
      <div className="flex justify-between items-start border-b-2 border-black pb-4">
        <div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl md:text-5xl tracking-wide uppercase">
            Dashboard
          </h1>
          <p className="font-mono text-sm text-stone-600 mt-2">{today}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-6">
        <StatCard
          title="UNIQUE SENDS"
          value={String(analytics.totalSends)}
          bgColor="bg-brand-orange"
          textColor="text-white"
          icon={faMountain}
        />
        <StatCard
          title="FLASHES"
          value={String(analytics.flashes)}
          bgColor="bg-[#E8B94A]"
          textColor="text-brand-dark"
          icon={faBolt}
        />
        <StatCard
          title="TOTAL SESSIONS"
          value={String(analytics.totalSessions)}
          bgColor="bg-brand-paper"
          textColor="text-black"
          icon={faCalendarDays}
        />
        <StatCard
          title="SENDS THIS MONTH"
          value={String(analytics.sendsThisMonth)}
          bgColor="bg-brand-paper"
          textColor="text-black"
          icon={faArrowTrendUp}
        />
      </div>
      <p className="font-mono text-xs text-stone-600">
  Only first sends count towards statistics and graphs.
  Repeat ascents remain in your Sends Log.
</p>
  <DashboardAnalytics sessions={sessions} analytics={analytics} />
  </div>
  );
}
