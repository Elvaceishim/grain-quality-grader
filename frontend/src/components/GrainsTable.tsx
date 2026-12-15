import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Download } from "lucide-react";
import {
  downloadJsonReport,
  formatConfidence,
  GRAIN_CLASSES,
  GRAIN_CLASS_META,
  type GradeResponse,
  type GrainClass,
} from "../types/grading";

interface GrainsTableProps {
  result: GradeResponse;
}

type FilterOption = "all" | "needs_review" | GrainClass;

export function GrainsTable({ result }: GrainsTableProps) {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<FilterOption>("all");

  const filterCounts = useMemo(() => {
    const counts: Record<FilterOption, number> = {
      all: result.grains.length,
      needs_review: result.review_summary.flagged_count,
      whole: result.counts.whole ?? 0,
      broken: result.counts.broken ?? 0,
      discolored: result.counts.discolored ?? 0,
      foreign_matter: result.counts.foreign_matter ?? 0,
    };
    return counts;
  }, [result]);

  const filteredGrains = useMemo(() => {
    if (filter === "all") return result.grains;
    if (filter === "needs_review") return result.grains.filter((g) => g.needs_review);
    return result.grains.filter((g) => g.label === filter);
  }, [filter, result.grains]);

  const filterButtons: Array<{ key: FilterOption; label: string }> = [
    { key: "all", label: "All" },
    { key: "needs_review", label: "Needs Review" },
    ...GRAIN_CLASSES.map((cls) => ({
      key: cls as FilterOption,
      label: GRAIN_CLASS_META[cls].label,
    })),
  ];

  return (
    <section
      aria-label="All detected grains table"
      className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="ui-transition inline-flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
        >
          {expanded ? (
            <ChevronUp className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
          )}
          <span className="text-lg font-semibold text-[var(--text)]">
            All Detected Grains ({result.grains.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => downloadJsonReport(result)}
          className="ui-transition inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download JSON Report</span>
        </button>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter detected grains">
            {filterButtons.map((btn) => {
              const active = filter === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => setFilter(btn.key)}
                  className={`ui-transition inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5 text-xs font-semibold ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line)] bg-[var(--surface-subtle)] text-[var(--text)] hover:border-[var(--line-strong)]"
                  }`}
                >
                  <span>{btn.label}</span>
                  <span className="font-mono tabular-nums opacity-90">
                    ({filterCounts[btn.key]})
                  </span>
                </button>
              );
            })}
          </div>

          {filteredGrains.length === 0 ? (
            <p className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-subtle)] p-4 text-sm text-[var(--text-muted)]">
              No grains match the selected filter.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <tr className="border-b border-[var(--line)]">
                    <th className="px-3.5 py-3">ID</th>
                    <th className="px-3.5 py-3">Class</th>
                    <th className="px-3.5 py-3">Confidence</th>
                    <th className="px-3.5 py-3">Runner-up</th>
                    <th className="px-3.5 py-3">Aspect Ratio</th>
                    <th className="px-3.5 py-3">Review Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {filteredGrains.map((grain) => {
                    const meta = GRAIN_CLASS_META[grain.label];
                    const runnerMeta = GRAIN_CLASS_META[grain.second_label];

                    return (
                      <tr
                        key={grain.grain_id}
                        className={grain.needs_review ? "bg-[var(--warning-bg)]/50" : ""}
                      >
                        <td className="px-3.5 py-2.5 font-mono text-xs font-medium tabular-nums text-[var(--text)]">
                          #{grain.grain_id}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor: meta.bgColorVar,
                              borderColor: meta.borderColorVar,
                              color: meta.textColorVar,
                            }}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-xs tabular-nums text-[var(--text)]">
                          {formatConfidence(grain.confidence)}
                        </td>
                        <td className="px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                          <span>{runnerMeta.label}</span>{" "}
                          <span className="font-mono tabular-nums">
                            ({formatConfidence(grain.second_confidence)})
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-xs tabular-nums text-[var(--text)]">
                          {grain.aspect_ratio.toFixed(2)}
                        </td>
                        <td className="px-3.5 py-2.5 text-xs">
                          {grain.needs_review ? (
                            <span className="font-medium text-[var(--warning)]">
                              {grain.review_reason || "Flagged for review"}
                            </span>
                          ) : (
                            <span className="text-[var(--whole)]">Passed</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
