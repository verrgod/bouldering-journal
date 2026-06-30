// pages/Dashboard.tsx
import {
  faMountain,
  faArrowTrendUp,
  faBolt,
  faClock,
  faStar,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import StatCard from "../components/StatCard";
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
        <div className="bg-brand-orange text-white p-4 border-2 border-black shadow-[4px_4px_0px_0px_#000] text-center min-w-[100px]">
          <p className="text-xs font-mono uppercase tracking-wider">
            Peak Grade
          </p>
          <p className="text-3xl font-heading font-black">V7</p>
        </div>
      </div>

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
          bgColor="bg-brand-paper"
          textColor="text-black"
          icon={faBolt}
        />
        <StatCard
          title="HOURS"
          value="5.5h"
          bgColor="bg-brand-paper"
          textColor="text-black"
          icon={faClock}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-brand-cream border-2 border-black p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] min-h-[300px]">
          <h3 className="font-heading font-bold text-lg mb-4">WEEKLY VOLUME</h3>
          <p className="text-stone-500 font-mono text-sm">
            [Chart component placeholder]
          </p>
        </div>
        <div className="bg-brand-cream border-2 border-black p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] min-h-[300px]">
          <h3 className="font-heading font-bold text-lg mb-4">
            GRADE DISTRIBUTION
          </h3>
          <p className="text-stone-500 font-mono text-sm">
            [Chart component placeholder]
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-brand-cream border-2 border-black p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] min-h-[400px]">
          <h3 className="font-heading font-bold text-lg uppercase tracking-wide">
            Hold-Type Skill Map
          </h3>
          <p className="font-mono text-xs text-stone-500 mt-1 mb-6">
            Based on sends per hold type - relative to your most-climbed type.
          </p>
          <p className="text-stone-500 font-mono text-sm">
            [Chart placeholder]
          </p>
        </div>

        <div className="space-y-6 flex flex-col justify-between">
          <div className="bg-brand-green text-white border-2 border-black p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <h4 className="font-heading font-bold text-sm tracking-wider uppercase mb-3">
              <FontAwesomeIcon icon={faStar} className="text-xs" /> STRENGTHS
            </h4>
            <div className="font-mono text-sm space-y-1">
              <div className="flex justify-between">
                <span>Crimp</span>
                <span>.</span>
              </div>
              <div className="flex justify-between">
                <span>Overhang</span>
                <span>.</span>
              </div>
              <div className="flex justify-between">
                <span>Slab</span>
                <span>.</span>
              </div>
            </div>
          </div>

          <div className="bg-brand-orange text-white border-2 border-black p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <h4 className="font-heading font-bold text-sm tracking-wider uppercase mb-3">
              <FontAwesomeIcon icon={faTriangleExclamation} className="text-xs" /> WEAKNESSES
            </h4>
            <div className="font-mono text-sm space-y-1 mb-4">
              <div className="flex justify-between">
                <span>Compression</span>
                <span>0% rel.</span>
              </div>
              <div className="flex justify-between">
                <span>Pinch</span>
                <span>10% rel.</span>
              </div>
              <div className="flex justify-between">
                <span>Smear</span>
                <span>10% rel.</span>
              </div>
            </div>
            <p className="text-xs font-mono text-orange-100 border-t border-orange-400/40 pt-2 mt-2">
              Focus on compression problems next session.
            </p>
          </div>

          <div className="bg-brand-paper border-2 border-black p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex-1">
            <h4 className="font-heading font-bold text-sm tracking-wider uppercase mb-3 text-brand-dark">
              RECENT SENDS
            </h4>
            <div className="font-mono text-xs space-y-3">
              <div className="flex justify-between border-b border-stone-300 pb-1">
                <div>
                  <span className="font-bold">V6</span>{" "}
                  <span className="text-stone-600">technical</span>
                </div>
                <div className="text-right text-stone-500">
                  sent
                  <br />
                  Jun 10
                </div>
              </div>
              <div className="flex justify-between border-b border-stone-300 pb-1">
                <div>
                  <span className="font-bold">V5</span>{" "}
                  <span className="text-stone-600">crimp</span>
                </div>
                <div className="text-right text-stone-500">
                  flash
                  <br />
                  Jun 10
                </div>
              </div>
              <div className="flex justify-between">
                <div>
                  <span className="font-bold">V6</span>{" "}
                  <span className="text-stone-600">sloper</span>
                </div>
                <div className="text-right text-stone-500">
                  sent
                  <br />
                  Jun 10
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
