import { useId } from "react";

const PRESETS: { value: number; label: string }[] = [
  { value: 10, label: "Guessing" },
  { value: 30, label: "Unsure" },
  { value: 50, label: "Even odds" },
  { value: 75, label: "Fairly sure" },
  { value: 95, label: "Certain" },
];

/**
 * Explicit confidence (0–100) that the submitted answer is correct.
 * Starts with NO value: the slider shows an unset thumb and submission is
 * blocked until the student chooses, so no default is ever recorded.
 */
export function ConfidenceInput({
  value,
  onChange,
  disabled,
  error,
}: {
  value: number | null;
  onChange: (value: number) => void;
  disabled?: boolean;
  error?: string;
}) {
  const id = useId();
  const unset = value === null;
  const shown = value ?? 50;

  return (
    <fieldset className="rounded-2xl border border-line bg-canvas/60 p-4 sm:p-5" disabled={disabled} aria-describedby={`${id}-help${error ? ` ${id}-err` : ""}`}>
      <legend className="sr-only">Confidence</legend>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={`${id}-range`} className="font-medium">
          How likely is it that your answer is correct?
        </label>
        <output htmlFor={`${id}-range`} aria-live="polite" className={`text-lg font-semibold tabular-nums ${unset ? "text-ink-faint" : "text-accent-700"}`}>
          {unset ? "Not set" : `${value}%`}
        </output>
      </div>
      <p id={`${id}-help`} className="mt-1 text-sm text-ink-soft">
        Your estimate of the chance this specific answer is right — not a rating of yourself. It is locked when you submit.
      </p>

      <input
        id={`${id}-range`}
        type="range"
        min={0}
        max={100}
        step={1}
        value={shown}
        data-unset={unset}
        aria-valuetext={unset ? "Not set" : `${value} percent`}
        className="confidence-range mt-3"
        style={{ ["--fill" as string]: unset ? "0%" : `${shown}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
        // Clicking exactly on the midpoint fires no change event; treat any
        // deliberate pointer release or key press as choosing the shown value.
        onPointerUp={(e) => unset && onChange(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => unset && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(e.key) && onChange(Number((e.target as HTMLInputElement).value))}
      />
      <div className="mt-0.5 flex justify-between text-xs text-ink-faint" aria-hidden>
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quick confidence choices">
        {PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            aria-pressed={value === p.value}
            onClick={() => onChange(p.value)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              value === p.value ? "border-accent-600 bg-accent-600 text-white" : "border-line-strong bg-surface text-ink-soft hover:bg-accent-50"
            }`}
          >
            {p.label} · {p.value}%
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-xs text-ink-soft">
          Exact
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            className="input w-20 py-1 text-sm"
            aria-label="Exact confidence percentage"
            value={unset ? "" : value}
            placeholder="—"
            onChange={(e) => {
              if (e.target.value === "") return;
              const n = Math.round(Number(e.target.value));
              if (Number.isFinite(n)) onChange(Math.min(100, Math.max(0, n)));
            }}
          />
        </label>
      </div>
      {error && (
        <p id={`${id}-err`} className="mt-2 text-sm font-medium text-bad">
          {error}
        </p>
      )}
    </fieldset>
  );
}
