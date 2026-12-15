import { AlertTriangle, CheckCircle2, Eye, SunMedium } from "lucide-react";

interface QualityStripProps {
  quality: {
    sharpness: number;
    brightness: number;
    warnings: string[];
  };
}

export function QualityStrip({ quality }: QualityStripProps) {
  const hasWarnings = quality.warnings.length > 0;

  return (
    <section
      aria-label="Photo quality check"
      className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          {hasWarnings ? (
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-[var(--warning)]"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="h-5 w-5 shrink-0 text-[var(--whole)]"
              aria-hidden="true"
            />
          )}
          <div>
            <h2 className="text-base font-semibold leading-tight text-[var(--text)]">
              Photo Quality Check
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              {hasWarnings
                ? "Image capture warnings detected; verify borderline classifications closely."
                : "Sharpness and lighting passed pre-grading thresholds."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-subtle)] px-3 py-1.5 text-sm">
            <Eye className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="text-[var(--text-muted)]">Sharpness:</span>
            <span className="font-mono font-medium tabular-nums text-[var(--text)]">
              {quality.sharpness.toFixed(1)}
            </span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-subtle)] px-3 py-1.5 text-sm">
            <SunMedium className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="text-[var(--text-muted)]">Brightness:</span>
            <span className="font-mono font-medium tabular-nums text-[var(--text)]">
              {quality.brightness.toFixed(1)}
            </span>
          </div>
        </div>
      </div>

      {hasWarnings && (
        <div
          className="mt-3.5 rounded-[var(--radius-md)] border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3.5"
          role="alert"
        >
          <p className="text-sm font-semibold text-[var(--warning)]">
            Capture warnings ({quality.warnings.length})
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-[var(--warning)]">
            {quality.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
