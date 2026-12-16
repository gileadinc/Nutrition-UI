/** Decorative mini dashboard shown on the TrackThis! card of the feature tour. */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FOOD = [26, 38, 50, 66, 96, 54, 62];
const STEPS = [30, 36, 46, 56, 72, 74, 88];

const TILE = "h-[122px] overflow-hidden rounded-xl p-2.5 shadow-card";

function Bars({ values, className, peak }: { values: number[]; className: string; peak?: string }) {
  return (
    <div className="mt-1.5 flex items-end justify-between">
      {values.map((v, i) => (
        <span key={DAYS[i]} className="flex w-4 flex-col items-center gap-1">
          <span
            className={`w-2.5 rounded-sm ${peak && v === Math.max(...values) ? peak : className}`}
            style={{ height: `${v * 0.34}px` }}
          />
          <span className="text-[7px] leading-none">{DAYS[i]}</span>
        </span>
      ))}
    </div>
  );
}

export function TrackArt({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`grid w-[330px] max-w-full grid-cols-2 gap-1 text-[#0a1f5c] ${className}`}
    >
      <div className={`${TILE} bg-white`}>
        <p className="text-[10px] leading-none text-[#5b6b94]">Food</p>
        <p className="mt-1 text-lg leading-none">
          1,250 <span className="text-[10px]">kcal</span>
        </p>
        <p className="mt-0.5 text-[9px] leading-none text-[#5b6b94]">of 2,000 kcal</p>
        <Bars values={FOOD} className="bg-[#2f7cf6]" peak="bg-[#0a1f5c]" />
      </div>
      <div className={`${TILE} bg-white`}>
        <p className="flex justify-between text-[10px] leading-none text-[#5b6b94]">
          Weight
          <span className="rounded-full bg-[#dbeafe] px-1.5 text-[#1d4ed8]">−2.0%</span>
        </p>
        <p className="text-lg leading-tight">72.5 kg</p>
        <p className="w-fit rounded-full bg-[#dbeafe] px-1.5 text-[8px] leading-[13px] text-[#1d4ed8]">
          ↓ −1.5 kg this month
        </p>
        <svg viewBox="0 0 140 44" className="mt-1 h-11 w-full">
          <path d="M4 8 36 16 68 22 100 25 136 34V44H4Z" fill="#2f7cf6" opacity="0.18" />
          <polyline
            points="4,8 36,16 68,22 100,25 136,34"
            fill="none"
            stroke="#1d4ed8"
            strokeWidth="1.5"
          />
          {[
            [4, 8],
            [36, 16],
            [68, 22],
            [100, 25],
            [136, 34],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="2.5" fill="#1d4ed8" />
          ))}
        </svg>
      </div>
      <div className={`${TILE} bg-[#0a1f5c] text-white`}>
        <p className="text-[10px] leading-none">Activity</p>
        <p className="mt-1 text-lg leading-none">8,320</p>
        <p className="mt-0.5 text-[9px] leading-none text-white/70">of 10,000 steps</p>
        <Bars values={STEPS} className="bg-[#7fb2fb]" />
      </div>
      <div className={`${TILE} bg-white`}>
        <p className="text-base leading-none">Track</p>
        <p className="mt-1 text-[11px] leading-none text-[#5b6b94]">3 of 4 goals</p>
        <div className="mt-6 flex justify-between gap-1 text-[8px]">
          {["Move", "Eat", "Weigh"].map((goal) => (
            <span key={goal} className="rounded-full bg-[#0a1f5c] px-2 py-1 text-white">
              {goal}
            </span>
          ))}
          <span className="rounded-full bg-[#dbeafe] px-2 py-1 text-[#1d4ed8]">Sleep</span>
        </div>
      </div>
    </div>
  );
}
