// pages/Dashboard.tsx
import {
  faMountain,
  faArrowTrendUp,
  faBolt,
  faCalendarDays,
  faStar,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import StatCard from "../components/StatCard";
import DashboardAnalytics from "../components/DashboardAnalytics";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export default function Dashboard() {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="p-8 space-y-8">
      <div className="flex justify-between items-start border-b-2 border-black pb-4">
        <div>
          <h1 className="font-heading font-black text-5xl tracking-wide uppercase">
            Dashboard
          </h1>
          <p className="font-mono text-sm text-stone-600 mt-2">{today}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard
          title="TOTAL SENDS"
          value="153"
          bgColor="bg-brand-orange"
          textColor="text-white"
          icon={faMountain}
        />
        <StatCard
          title="FLASHES"
          value="—"
          bgColor="bg-brand-green"
          textColor="text-white"
          icon={faBolt}
        />
        <StatCard
          title="TOTAL SESSIONS"
          value="59"
          bgColor="bg-brand-paper"
          textColor="text-black"
          icon={faCalendarDays}
        />
        <StatCard
          title="SENDS THIS MONTH"
          value="—"
          bgColor="bg-brand-paper"
          textColor="text-black"
          icon={faArrowTrendUp}
        />
      </div>
  <DashboardAnalytics />
  </div>
  );
}
