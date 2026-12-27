// components/StatCard.tsx
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';

interface StatCardProps {
    title: string;
    value: string;
    bgColor: string;
    textColor: string;
    icon: IconDefinition;
}

export default function StatCard({ title, value, bgColor, textColor, icon }: StatCardProps) {
  return (
    <div className={`${bgColor} ${textColor} border-2 border-black p-3 md:p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between min-w-0 min-h-[94px] md:min-h-[110px]`}>
      <div className="flex items-start justify-between gap-1">
        <span className="min-w-0 text-[10px] sm:text-xs font-mono tracking-wide md:tracking-widest uppercase opacity-80">{title}</span>
        <FontAwesomeIcon icon={icon} className="opacity-60 text-sm shrink-0" />
      </div>
      <span className="text-3xl md:text-4xl font-black mt-2 md:mt-3 block tracking-tight">{value}</span>
    </div>
  );
}