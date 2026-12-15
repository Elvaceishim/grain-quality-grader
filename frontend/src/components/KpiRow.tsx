import { BACKEND_META, type GradeResponse } from "../types/grading";

interface KpiRowProps {
  result: GradeResponse;
}

export function KpiRow({ result }: KpiRowProps) {
  const rejectedTotal =
    result.rejected_blobs.small + result.rejected_blobs.big + result.rejected_blobs.edge;
  const flaggedCount = result.review_summary.flagged_count;
  const needsAttention = flaggedCount > 0;
  const backendInfo = BACKEND_META[result.backend];

  return (
    <section
      aria-label="Grading summary metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <p className="text-sm font-medium text-[var(--text-muted)]">Total Grains Detected</p>
        <p className="mt-2 font-mono text-[2rem] font-semibold leading-none tracking-[-0.02em] tabular-nums text-[var(--text)]">
          {result.total_detected}
        </p>
        <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-muted)] tabular-nums">
          Filtered out {rejectedTotal} non-grain{" "}
          {rejectedTotal === 1 ? "blob" : "blobs"} ({result.rejected_blobs.small} dust,{" "}
          {result.rejected_blobs.big} oversized, {result.rejected_blobs.edge} edge)
        </p>
      </div>

      <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <p className="text-sm font-medium text-[var(--text-muted)]">Whole Grain Yield</p>
        <p className="mt-2 font-mono text-[2rem] font-semibold leading-none tracking-[-0.02em] tabular-nums text-[var(--whole)]">
          {result.percentages_by_count.whole.toFixed(1)}%
        </p>
        <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-muted)] tabular-nums">
          {result.counts.whole} of {result.total_detected} kernels classified whole
        </p>
      </div>

      <div
        className="rounded-[var(--radius-lg)] border p-4 sm:p-5"
        style={{
          backgroundColor: needsAttention ? "var(--warning-bg)" : "var(--whole-bg)",
          borderColor: needsAttention ? "var(--warning-border)" : "var(--whole-border)",
        }}
      >
        <p
          className="text-sm font-medium"
          style={{ color: needsAttention ? "var(--warning)" : "var(--whole)" }}
        >
          Needs Human Review
        </p>
        <p
          className="mt-2 font-mono text-[2rem] font-semibold leading-none tracking-[-0.02em] tabular-nums"
          style={{ color: needsAttention ? "var(--warning)" : "var(--whole)" }}
        >
          {flaggedCount}
        </p>
        <p
          className="mt-2.5 text-xs leading-relaxed tabular-nums"
          style={{ color: needsAttention ? "var(--warning)" : "var(--whole)" }}
        >
          {needsAttention
            ? `Flagged below ${Math.round(result.review_summary.threshold * 100)}% confidence or tight margin`
            : `All kernels passed at ${Math.round(result.review_summary.threshold * 100)}% threshold`}
        </p>
      </div>

      <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <p className="text-sm font-medium text-[var(--text-muted)]">Inference Speed</p>
        <p className="mt-2 font-mono text-[2rem] font-semibold leading-none tracking-[-0.02em] tabular-nums text-[var(--text)]">
          {result.inference_ms.toFixed(1)}{" "}
          <span className="text-base font-normal text-[var(--text-muted)]">ms</span>
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text)]">
            {backendInfo.title}
          </span>
        </div>
      </div>
    </section>
  );
}
