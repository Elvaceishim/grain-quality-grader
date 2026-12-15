import { GRAIN_CLASSES, GRAIN_CLASS_META, type GradeResponse } from "../types/grading";

interface BreakdownCardProps {
  result: GradeResponse;
}

export function BreakdownCard({ result }: BreakdownCardProps) {
  return (
    <section
      aria-label="Four-class grain breakdown"
      className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5"
    >
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold leading-tight text-[var(--text)]">
            4-Class Kernel Breakdown
          </h2>
          <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
            n = {result.total_detected}
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {GRAIN_CLASSES.map((cls) => {
            const meta = GRAIN_CLASS_META[cls];
            const count = result.counts[cls] ?? 0;
            const pct = result.percentages_by_count[cls] ?? 0;
            const barWidth = Math.max(0, Math.min(100, pct));

            return (
              <div key={cls} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border font-mono text-xs font-semibold"
                      style={{
                        backgroundColor: meta.bgColorVar,
                        borderColor: meta.borderColorVar,
                        color: meta.textColorVar,
                      }}
                    >
                      {meta.shortCode}
                    </span>
                    <span className="font-semibold text-[var(--text)]">{meta.label}</span>
                  </div>

                  <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                    <span className="text-sm text-[var(--text-muted)]">{count}</span>
                    <span className="min-w-[3.5rem] text-right text-sm font-semibold text-[var(--text)]">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]"
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${meta.label}: ${pct.toFixed(1)}%`}
                >
                  <div
                    className="h-full rounded-full ui-transition"
                    style={{
                      width: `${barWidth}%`,
                      backgroundColor: meta.swatchColorVar,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-6 rounded-[var(--radius-md)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
        {result.measurement_note}
      </p>
    </section>
  );
}
