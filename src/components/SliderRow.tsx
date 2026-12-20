import React from "react";

interface SliderRowProps {
  label: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  formatValue?: (val: number) => string;
  onChange: (next: number) => void;
}

export const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  defaultValue,
  min,
  max,
  step,
  formatValue,
  onChange,
}) => {
  const isModified = Math.abs(value - defaultValue) > step * 0.25;
  const display = formatValue
    ? formatValue(value)
    : Number.isInteger(step)
      ? String(Math.round(value))
      : value.toFixed(2);

  const percent = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

  return (
    <div className="py-1.5 select-none">
      <div className="flex items-center justify-between gap-2 text-[12px] leading-tight mb-0.5">
        <button
          type="button"
          onClick={() => isModified && onChange(defaultValue)}
          title={isModified ? `Reset ${label} to default` : label}
          className="flex items-center gap-1.5 text-left text-[var(--ink-primary)] hover:opacity-80 transition-opacity cursor-pointer"
        >
          <span>{label}</span>
          {isModified && (
            <span
              aria-hidden="true"
              className="inline-block w-1.5 h-1.5 bg-[var(--accent-volt)]"
            />
          )}
        </button>
        <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">{display}</span>
      </div>
      <div className="relative flex items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 h-[2px] bg-[var(--accent-volt)] opacity-65"
          style={{ width: `${percent}%` }}
        />
        <input
          type="range"
          aria-label={label}
          className="studio-slider relative z-10"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
        />
      </div>
    </div>
  );
};
