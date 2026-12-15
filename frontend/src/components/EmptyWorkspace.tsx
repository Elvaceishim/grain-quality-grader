import { Camera, Layers, ShieldAlert } from "lucide-react";
import { AnnotationLegend } from "./AnnotationLegend";

export function EmptyWorkspace() {
  return (
    <div className="space-y-6">
      <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8">
        <h2 className="text-xl font-semibold tracking-[-0.015em] leading-[1.2] text-[var(--text)]">
          Inspect a blue-tray rice sample
        </h2>
        <p className="mt-2 max-w-[65ch] text-base leading-relaxed text-[var(--text-muted)]">
          Upload an overhead smartphone photo on the left, pick a model backend or compare both
          side by side, and inspect individual kernel boxes, confidence margins, and flagged
          detections.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-subtle)] p-4">
            <Camera className="h-5 w-5 text-[var(--text)]" aria-hidden="true" />
            <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
              Tray photo prep
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
              Accepts .heic, .jpg, .jpeg, and .png up to 20 MB. Server corrects phone EXIF
              orientation automatically.
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-subtle)] p-4">
            <Layers className="h-5 w-5 text-[var(--text)]" aria-hidden="true" />
            <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
              Dual-model grading
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
              Run MobileNetV2 (ONNX) or the tray-calibrated OpenCV math baseline — or compare
              both on the same photo.
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-subtle)] p-4">
            <ShieldAlert className="h-5 w-5 text-[var(--text)]" aria-hidden="true" />
            <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
              Human review queue
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
              Kernels below your confidence threshold or sitting on a whole vs. broken margin
              receive a yellow outer ring and #id.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
        <h3 className="text-base font-semibold text-[var(--text)]">
          Annotation &amp; Photo Checklist
        </h3>
        <div className="mt-3">
          <AnnotationLegend />
        </div>
        <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
          For reliable segmentation, spread grains in a single non-touching layer on the blue tray
          away from tray edges, hold the phone steady (sharpness score at least 40), and avoid
          dim shadows or harsh glare (median brightness between 60 and 235).
        </p>
      </section>
    </div>
  );
}
