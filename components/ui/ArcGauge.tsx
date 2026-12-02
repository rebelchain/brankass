"use client";

interface ArcGaugeProps {
  /** Percentage from 0 to 100 controlling how many of the 40 radial ticks light up. */
  percent: number;
  /** Primary value rendered inside the arc (e.g. "100%", "3/3", "58s"). */
  centerLabel: string;
  /** Optional small caption directly under centerLabel inside/below the arc. */
  subLabel?: string;
  /** Active tick color (defaults to Brankass Coral #FA7F62). */
  color?: string;
  /** Optional left/right range labels below the arc. */
  minLabel?: string;
  maxLabel?: string;
}

const TOTAL_TICKS = 40;

export default function ArcGauge({
  percent,
  centerLabel,
  subLabel,
  color = "#FA7F62",
  minLabel,
  maxLabel,
}: ArcGaugeProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const activeCount = Math.round((clamped / 100) * TOTAL_TICKS);

  return (
    <div className="w-full max-w-[230px] mx-auto select-none">
      <svg viewBox="0 0 200 116" className="w-full h-auto overflow-visible" aria-hidden="true">
        {Array.from({ length: TOTAL_TICKS }).map((_, i) => {
          const angle = Math.PI + (i / (TOTAL_TICKS - 1)) * Math.PI;
          const rInner = 68;
          const rOuter = 82;
          const x1 = 100 + rInner * Math.cos(angle);
          const y1 = 100 + rInner * Math.sin(angle);
          const x2 = 100 + rOuter * Math.cos(angle);
          const y2 = 100 + rOuter * Math.sin(angle);
          const isActive = i < activeCount;

          return (
            <line
              key={i}
              x1={x1.toFixed(2)}
              y1={y1.toFixed(2)}
              x2={x2.toFixed(2)}
              y2={y2.toFixed(2)}
              stroke={isActive ? color : "#DEDAD2"}
              strokeWidth="2.7"
              strokeLinecap="round"
            />
          );
        })}

        <text
          x="100"
          y={subLabel ? "92" : "98"}
          textAnchor="middle"
          className="fill-[#151615] font-mono text-[22px] font-semibold tabular-nums"
        >
          {centerLabel}
        </text>

        {subLabel && (
          <text
            x="100"
            y="109"
            textAnchor="middle"
            className="fill-[#696C64] font-sans text-[10.5px] font-medium"
          >
            {subLabel}
          </text>
        )}
      </svg>

      {(minLabel || maxLabel) && (
        <div className="-mt-1 flex items-center justify-between px-3 text-[11px] font-mono text-[#696C64]">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  );
}
