const SIZE = 92;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/** One ring per percentage, for numbers that each answer their own question rather than share a whole. */
export function RingGrid({ items }: { items: { label: string; value: number; note?: string }[] }) {
  return (
    <ul className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 sm:grid-cols-3">
      {items.map((item) => {
        const value = Math.min(100, Math.max(0, item.value));
        return (
          <li key={item.label} className="flex flex-col items-center text-center">
            <div
              role="meter"
              aria-label={item.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(value)}
              className="relative"
              style={{ width: SIZE, height: SIZE }}
            >
              <svg width={SIZE} height={SIZE} aria-hidden className="-rotate-90 text-brand-navy">
                <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="currentColor" strokeOpacity={0.16} strokeWidth={STROKE} />
                {value > 0 && (
                  <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={`${C} ${C}`} strokeDashoffset={C * (1 - value / 100)} />
                )}
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-[20px] type-numeral text-brand-navy">{Math.round(value)}%</span>
            </div>
            <p className="mt-2 max-w-[130px] text-xs font-semibold text-text-primary">{item.label}</p>
            {item.note && <p className="mt-0.5 text-[11px] text-text-secondary">{item.note}</p>}
          </li>
        );
      })}
    </ul>
  );
}
