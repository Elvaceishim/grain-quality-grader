import { useEffect, useState } from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import { AnnotationLegend } from "./AnnotationLegend";

interface ImageZoomModalProps {
  isOpen: boolean;
  imageUrl: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

const ZOOM_LEVELS = ["fit", 100, 150, 200] as const;
type ZoomLevel = (typeof ZOOM_LEVELS)[number];

export function ImageZoomModal({
  isOpen,
  imageUrl,
  title,
  subtitle,
  onClose,
}: ImageZoomModalProps) {
  const [zoom, setZoom] = useState<ZoomLevel>("fit");

  useEffect(() => {
    if (!isOpen) return;
    setZoom("fit");

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex flex-col bg-[#0F172A]/90 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="mx-auto flex h-full w-full max-w-[1440px] flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line-strong)] bg-[var(--surface)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[var(--text)]">{title}</h2>
            {subtitle && (
              <p className="truncate font-mono text-xs text-[var(--text-muted)]">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-subtle)] p-0.5"
              role="group"
              aria-label="Zoom level"
            >
              {ZOOM_LEVELS.map((level) => {
                const active = zoom === level;
                return (
                  <button
                    key={String(level)}
                    type="button"
                    onClick={() => setZoom(level)}
                    className={`ui-transition min-h-[44px] rounded-[4px] px-3 text-xs font-semibold tabular-nums ${
                      active
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--text)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    {level === "fit" ? (
                      <span className="inline-flex items-center gap-1">
                        <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                        Fit
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                        {level}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close fullscreen preview"
              className="ui-transition inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span className="ml-1.5 hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[var(--surface-viewport)] p-4">
          {zoom === "fit" ? (
            <div className="flex h-full w-full items-center justify-center">
              <img
                src={imageUrl}
                alt={title}
                width={1600}
                height={1200}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ) : (
            <div className="flex min-h-full min-w-full items-start justify-center">
              <img
                src={imageUrl}
                alt={title}
                width={1600}
                height={1200}
                style={{ width: `${zoom}%`, maxWidth: "none" }}
                className="h-auto"
              />
            </div>
          )}
        </div>

        <div className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-3 sm:px-5">
          <AnnotationLegend compact />
        </div>
      </div>
    </div>
  );
}
