import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  formatConfidence,
  GRAIN_CLASS_META,
  type GrainDetectionItem,
} from "../types/grading";

interface ReviewQueueProps {
  threshold: number;
  flaggedCount: number;
  flaggedGrains: GrainDetectionItem[];
  headingSuffix?: string;
}

export function ReviewQueue({
  threshold,
  flaggedCount,
  flaggedGrains,
  headingSuffix,
}: ReviewQueueProps) {
  return (
    <section
      aria-label="Needs human review queue"
      className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold leading-tight text-[var(--text)]">
            Needs Human Review{headingSuffix ? ` — ${headingSuffix}` : ""}
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Match each <span className="font-mono text-[var(--text)]">#grain_id</span> badge to
            the yellow outer rings drawn on the tray preview (threshold{" "}
            <span className="font-mono tabular-nums">{Math.round(threshold * 100)}%</span>).
          </p>
        </div>

        <span
          className="inline-flex items-center rounded-[var(--radius-sm)] border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums"
          style={{
            backgroundColor: flaggedCount > 0 ? "var(--warning-bg)" : "var(--whole-bg)",
            borderColor: flaggedCount > 0 ? "var(--warning-border)" : "var(--whole-border)",
            color: flaggedCount > 0 ? "var(--warning)" : "var(--whole)",
          }}
        >
          {flaggedCount} flagged
        </span>
      </div>

      {flaggedCount === 0 ? (
        <div className="mt-4 flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--whole-border)] bg-[var(--whole-bg)] p-4 text-sm font-medium text-[var(--whole)]">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>All detections passed the confidence threshold.</span>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {flaggedGrains.map((grain) => {
            const primaryMeta = GRAIN_CLASS_META[grain.label];
            const runnerMeta = GRAIN_CLASS_META[grain.second_label];

            return (
              <article
                key={grain.grain_id}
                className="rounded-[var(--radius-md)] border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="specimen-tag">#{grain.grain_id}</span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-semibold"
                      style={{
                        backgroundColor: primaryMeta.bgColorVar,
                        borderColor: primaryMeta.borderColorVar,
                        color: primaryMeta.textColorVar,
                      }}
                    >
                      <span>{primaryMeta.label}</span>
                      <span className="font-mono tabular-nums">
                        {formatConfidence(grain.confidence)}
                      </span>
                    </span>
                  </div>

                  <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                    AR {grain.aspect_ratio.toFixed(2)}
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text)]">
                  <span>
                    Runner-up:{" "}
                    <span className="font-semibold" style={{ color: runnerMeta.textColorVar }}>
                      {runnerMeta.label}
                    </span>{" "}
                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                      ({formatConfidence(grain.second_confidence)})
                    </span>
                  </span>
                </div>

                {grain.review_reason && (
                  <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-[var(--warning)]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{grain.review_reason}</span>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
