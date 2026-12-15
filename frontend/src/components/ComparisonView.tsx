import { useState } from "react";
import { Download, Maximize2 } from "lucide-react";
import {
  BACKEND_META,
  type ComparisonResult,
  downloadComparisonJsonReport,
  formatSignedDelta,
  GRAIN_CLASSES,
  GRAIN_CLASS_META,
  type ModelBackend,
} from "../types/grading";
import { AnnotationLegend } from "./AnnotationLegend";
import { GrainsTable } from "./GrainsTable";
import { ImageZoomModal } from "./ImageZoomModal";
import { QualityStrip } from "./QualityStrip";
import { ReviewQueue } from "./ReviewQueue";

interface ComparisonViewProps {
  comparison: ComparisonResult;
}

export function ComparisonView({ comparison }: ComparisonViewProps) {
  const { onnx, math } = comparison;
  const [mobileImageBackend, setMobileImageBackend] = useState<ModelBackend>("onnx");
  const [inspectTab, setInspectTab] = useState<ModelBackend>("onnx");
  const [zoomTarget, setZoomTarget] = useState<ModelBackend | null>(null);

  const inspectedResult = inspectTab === "onnx" ? onnx : math;
  const mobileImageResult = mobileImageBackend === "onnx" ? onnx : math;
  const zoomResult = zoomTarget === "onnx" ? onnx : zoomTarget === "math" ? math : null;

  return (
    <div className="space-y-6">
      <QualityStrip quality={onnx.quality} />

      {/* ONNX vs Math Table */}
      <section
        aria-label="ONNX versus OpenCV Math comparison table"
        className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold leading-tight text-[var(--text)]">
              ONNX vs. OpenCV Math Comparison
            </h2>
            <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
              {onnx.filename} (threshold{" "}
              {Math.round(onnx.review_summary.threshold * 100)}%)
            </p>
          </div>

          <button
            type="button"
            onClick={() => downloadComparisonJsonReport(comparison)}
            className="ui-transition inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download Comparison JSON</span>
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-muted)]">
              <tr className="border-b border-[var(--line)]">
                <th className="px-4 py-3">Metric / Grain Class</th>
                <th className="px-4 py-3">MobileNetV2 (ONNX)</th>
                <th className="px-4 py-3">OpenCV Math Baseline</th>
                <th className="px-4 py-3">Delta (ONNX − Math)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {GRAIN_CLASSES.map((cls) => {
                const meta = GRAIN_CLASS_META[cls];
                const onnxCount = onnx.counts[cls] ?? 0;
                const mathCount = math.counts[cls] ?? 0;
                const onnxPct = onnx.percentages_by_count[cls] ?? 0;
                const mathPct = math.percentages_by_count[cls] ?? 0;
                const countDelta = onnxCount - mathCount;
                const pctDelta = onnxPct - mathPct;

                return (
                  <tr key={cls}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border font-mono text-xs font-semibold"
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
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--text)]">
                      <span className="font-semibold">{onnxCount}</span>{" "}
                      <span className="text-[var(--text-muted)]">({onnxPct.toFixed(1)}%)</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--text)]">
                      <span className="font-semibold">{mathCount}</span>{" "}
                      <span className="text-[var(--text-muted)]">({mathPct.toFixed(1)}%)</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--text)]">
                      {formatSignedDelta(countDelta)} kernels ({formatSignedDelta(pctDelta, 1)} pp)
                    </td>
                  </tr>
                );
              })}

              <tr className="bg-[var(--surface-subtle)]/60">
                <td className="px-4 py-3 font-semibold text-[var(--text)]">Total Detected</td>
                <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums">
                  {onnx.total_detected}
                </td>
                <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums">
                  {math.total_detected}
                </td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                  {formatSignedDelta(onnx.total_detected - math.total_detected)}
                </td>
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[var(--text)]">
                  Flagged for Human Review
                </td>
                <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums">
                  {onnx.review_summary.flagged_count}
                </td>
                <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums">
                  {math.review_summary.flagged_count}
                </td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                  {formatSignedDelta(
                    onnx.review_summary.flagged_count - math.review_summary.flagged_count
                  )}
                </td>
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[var(--text)]">Inference Time</td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums">
                  {onnx.inference_ms.toFixed(1)} ms
                </td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums">
                  {math.inference_ms.toFixed(1)} ms
                </td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                  {formatSignedDelta(onnx.inference_ms - math.inference_ms, 1)} ms
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="mt-4 rounded-[var(--radius-md)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
          {onnx.measurement_note}
        </p>
      </section>

      {/* Annotated Images: Side-by-Side on Desktop, Quick-Switcher on Small Screens */}
      <section
        aria-label="Side-by-side annotated tray previews"
        className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold leading-tight text-[var(--text)]">
            Annotated Tray Previews
          </h2>

          <div
            className="inline-flex rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-subtle)] p-0.5 lg:hidden"
            role="tablist"
            aria-label="Switch annotated preview model"
          >
            {(["onnx", "math"] as const).map((key) => {
              const active = mobileImageBackend === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobileImageBackend(key)}
                  className={`ui-transition min-h-[44px] rounded-[4px] px-3 text-xs font-semibold ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text)] hover:bg-[var(--surface)]"
                  }`}
                >
                  {BACKEND_META[key].shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Small screen single viewer */}
        <div className="mt-4 lg:hidden">
          <AnnotatedComparePane
            backend={mobileImageBackend}
            imageUrl={mobileImageResult.annotated_image_data_url}
            flaggedCount={mobileImageResult.review_summary.flagged_count}
            inferenceMs={mobileImageResult.inference_ms}
            onZoom={() => setZoomTarget(mobileImageBackend)}
          />
        </div>

        {/* Desktop side-by-side */}
        <div className="mt-4 hidden grid-cols-2 gap-4 lg:grid">
          <AnnotatedComparePane
            backend="onnx"
            imageUrl={onnx.annotated_image_data_url}
            flaggedCount={onnx.review_summary.flagged_count}
            inferenceMs={onnx.inference_ms}
            onZoom={() => setZoomTarget("onnx")}
          />
          <AnnotatedComparePane
            backend="math"
            imageUrl={math.annotated_image_data_url}
            flaggedCount={math.review_summary.flagged_count}
            inferenceMs={math.inference_ms}
            onZoom={() => setZoomTarget("math")}
          />
        </div>

        <div className="mt-4">
          <AnnotationLegend />
        </div>
      </section>

      {/* Per-Model Review Queue & Grains Table Tab Toggle */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] px-5 py-3.5">
          <span className="text-sm font-semibold text-[var(--text)]">
            Inspect Model Review Queue &amp; Grain Table
          </span>
          <div
            role="tablist"
            aria-label="Select model details to inspect"
            className="inline-flex rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-subtle)] p-0.5"
          >
            {(["onnx", "math"] as const).map((key) => {
              const active = inspectTab === key;
              const flagged =
                key === "onnx"
                  ? onnx.review_summary.flagged_count
                  : math.review_summary.flagged_count;

              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setInspectTab(key)}
                  className={`ui-transition min-h-[44px] rounded-[4px] px-3.5 text-xs font-semibold tabular-nums ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text)] hover:bg-[var(--surface)]"
                  }`}
                >
                  {BACKEND_META[key].shortLabel} ({flagged} flagged)
                </button>
              );
            })}
          </div>
        </div>

        <ReviewQueue
          threshold={inspectedResult.review_summary.threshold}
          flaggedCount={inspectedResult.review_summary.flagged_count}
          flaggedGrains={inspectedResult.review_summary.flagged_grains}
          headingSuffix={BACKEND_META[inspectTab].title}
        />

        <GrainsTable result={inspectedResult} />
      </div>

      {zoomResult?.annotated_image_data_url && zoomTarget && (
        <ImageZoomModal
          isOpen
          imageUrl={zoomResult.annotated_image_data_url}
          title={`Annotated Tray — ${BACKEND_META[zoomTarget].title}`}
          subtitle={`${zoomResult.filename} (${zoomResult.total_detected} kernels detected)`}
          onClose={() => setZoomTarget(null)}
        />
      )}
    </div>
  );
}

interface AnnotatedComparePaneProps {
  backend: ModelBackend;
  imageUrl?: string;
  flaggedCount: number;
  inferenceMs: number;
  onZoom: () => void;
}

function AnnotatedComparePane({
  backend,
  imageUrl,
  flaggedCount,
  inferenceMs,
  onZoom,
}: AnnotatedComparePaneProps) {
  const meta = BACKEND_META[backend];

  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-subtle)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">{meta.title}</p>
          <p className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
            {inferenceMs.toFixed(1)} ms / {flaggedCount} flagged
          </p>
        </div>

        {imageUrl && (
          <button
            type="button"
            onClick={onZoom}
            className="ui-transition inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Zoom</span>
          </button>
        )}
      </div>

      <div className="bg-[var(--surface-viewport)]">
        {imageUrl ? (
          <button
            type="button"
            onClick={onZoom}
            aria-label={`Zoom annotated image from ${meta.title}`}
            className="block w-full"
          >
            <img
              src={imageUrl}
              alt={`Annotated tray from ${meta.title}`}
              width={1600}
              height={1200}
              className="max-h-[440px] w-full object-contain"
            />
          </button>
        ) : (
          <div className="flex min-h-[240px] items-center justify-center text-sm text-[var(--line)]">
            No preview returned.
          </div>
        )}
      </div>
    </div>
  );
}
