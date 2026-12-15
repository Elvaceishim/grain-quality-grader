import { GRAIN_CLASSES, GRAIN_CLASS_META } from "../types/grading";

interface AnnotationLegendProps {
  compact?: boolean;
}

export function AnnotationLegend({ compact = false }: AnnotationLegendProps) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${compact ? "text-xs" : "text-sm"}`}
      aria-label="Annotated bounding box color legend"
    >
      {GRAIN_CLASSES.map((cls) => {
        const meta = GRAIN_CLASS_META[cls];
        return (
          <div key={cls} className="inline-flex items-center gap-2 text-[var(--text)]">
            <span
              className="h-3 w-3 shrink-0 rounded-[3px]"
              style={{ backgroundColor: meta.swatchColorVar }}
              aria-hidden="true"
            />
            <span>
              <span className="font-medium">{meta.opencvColorName}</span>{" "}
              <span className="font-mono text-[var(--text-muted)]">({meta.shortCode})</span>:{" "}
              {meta.label}
            </span>
          </div>
        );
      })}

      <div className="inline-flex items-center gap-2 text-[var(--text)]">
        <span
          className="h-3.5 w-3.5 shrink-0 rounded-[3px] border-2 bg-[var(--review-bg)]"
          style={{ borderColor: "var(--review-ring)" }}
          aria-hidden="true"
        />
        <span>
          <span className="font-medium">Yellow Outer Ring</span>{" "}
          <span className="font-mono text-[var(--text-muted)]">(#id …?)</span>: Needs Human
          Review
        </span>
      </div>
    </div>
  );
}
