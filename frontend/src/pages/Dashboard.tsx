// pages/Dashboard.tsx
import {
  faMountain,
  faArrowTrendUp,
  faBolt,
  faClock,
} from "@fortawesome/free-solid-svg-icons";
import StatCard from "../components/StatCard";

export default function Dashboard() {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="p-8 space-y-8">
      {/* Header section */}
      <div className="flex justify-between items-start border-b-2 border-black pb-4">
        <div>
          <h1 className="font-heading font-black text-5xl tracking-wide uppercase">
            Dashboard
          </h1>
          <p className="font-mono text-sm text-stone-600 mt-2">{today}</p>
        </div>
        <div className="bg-brand-orange text-white p-4 border-2 border-black shadow-[4px_4px_0px_0px_#000] text-center min-w-[100px]">
          <p className="text-xs font-mono uppercase tracking-wider">
            Peak Grade
          </p>
          <p className="text-3xl font-heading font-black">V7</p>
        </div>
      </div>

      {/* Row of Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard
          title="TOTAL SENDS"
          value="66"
          bgColor="bg-brand-orange"
          textColor="text-white"
          icon={faMountain}
        />
        <StatCard
          title="THIS MONTH"
          value="7 sends"
          bgColor="bg-brand-green"
          textColor="text-white"
          icon={faArrowTrendUp}
        />
        <StatCard
          title="SESSIONS"
          value="2"
          bgColor="bg-white"
          textColor="text-black"
          icon={faBolt}
        />
        <StatCard
          title="HOURS"
          value="5.5h"
          bgColor="bg-white"
          textColor="text-black"
          icon={faClock}
        />
      </div>

      {/* Grid Placeholder for Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-brand-paper border-2 border-black p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] min-h-[300px]">
          <h3 className="font-heading font-bold text-lg mb-4">WEEKLY VOLUME</h3>
          <p className="text-stone-500 font-mono text-sm">
            [Chart component placeholder]
          </p>
        </div>
        <div className="bg-brand-paper border-2 border-black p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] min-h-[300px]">
          <h3 className="font-heading font-bold text-lg mb-4">
            GRADE DISTRIBUTION
          </h3>
          <p className="text-stone-500 font-mono text-sm">
            [Chart component placeholder]
          </p>
        </div>
      </div>
    </div>
  );
}
