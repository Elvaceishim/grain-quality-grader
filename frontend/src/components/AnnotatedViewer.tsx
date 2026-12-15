import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { BACKEND_META, type GradeResponse } from "../types/grading";
import { AnnotationLegend } from "./AnnotationLegend";
import { ImageZoomModal } from "./ImageZoomModal";

interface AnnotatedViewerProps {
  result: GradeResponse;
}

export function AnnotatedViewer({ result }: AnnotatedViewerProps) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const backendInfo = BACKEND_META[result.backend];

  return (
    <section
      aria-label="Annotated tray preview"
      className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold leading-tight text-[var(--text)]">
            Annotated Tray Inspection
          </h2>
          <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
            {result.filename} ({backendInfo.title})
          </p>
        </div>

        {result.annotated_image_data_url && (
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="ui-transition inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            <span>Inspect Fullscreen</span>
          </button>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-viewport)]">
        {result.annotated_image_data_url ? (
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label="Open annotated tray image in fullscreen zoom modal"
            className="group relative block w-full text-left"
          >
            <img
              src={result.annotated_image_data_url}
              alt={`Annotated rice tray output from ${backendInfo.title}`}
              width={1600}
              height={1200}
              className="max-h-[540px] w-full object-contain"
            />
            <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[#0F172A]/85 px-2.5 py-1.5 text-xs font-medium text-white">
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              Click to zoom
            </span>
          </button>
        ) : (
          <div className="flex min-h-[260px] items-center justify-center px-4 text-sm text-[var(--line)]">
            No annotated preview image was returned by the backend.
          </div>
        )}
      </div>

      <div className="mt-4">
        <AnnotationLegend />
      </div>

      {result.annotated_image_data_url && (
        <ImageZoomModal
          isOpen={zoomOpen}
          imageUrl={result.annotated_image_data_url}
          title={`Annotated Tray — ${backendInfo.title}`}
          subtitle={`${result.filename} (${result.total_detected} kernels detected)`}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </section>
  );
}
