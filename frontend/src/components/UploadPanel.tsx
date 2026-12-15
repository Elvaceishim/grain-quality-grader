import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  FileImage,
  GitCompare,
  Loader2,
  Play,
  Upload,
  X,
} from "lucide-react";
import {
  BACKEND_META,
  formatBytes,
  isHeicFile,
  type ModelBackend,
  validateTrayFile,
} from "../types/grading";

interface UploadPanelProps {
  selectedFile: File | null;
  onSelectFile: (file: File | null) => void;
  backend: ModelBackend;
  onChangeBackend: (backend: ModelBackend) => void;
  thresholdPercent: number;
  onChangeThresholdPercent: (value: number) => void;
  busyMode: "single" | "compare" | null;
  onGradeSingle: () => void;
  onCompareBoth: () => void;
  apiError: string | null;
  onDismissError: () => void;
}

export function UploadPanel({
  selectedFile,
  onSelectFile,
  backend,
  onChangeBackend,
  thresholdPercent,
  onChangeThresholdPercent,
  busyMode,
  onGradeSingle,
  onCompareBoth,
  apiError,
  onDismissError,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputId = useId();
  const sliderId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const isBusy = busyMode !== null;
  const heicSelected = selectedFile ? isHeicFile(selectedFile) : false;

  useEffect(() => {
    if (!selectedFile || isHeicFile(selectedFile)) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  function handleIncomingFile(file: File | undefined) {
    if (!file) return;
    const error = validateTrayFile(file);
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError(null);
    onDismissError();
    onSelectFile(file);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (isBusy) return;
    const file = event.dataTransfer.files?.[0];
    handleIncomingFile(file);
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!isBusy) setIsDragging(true);
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleClearFile() {
    setValidationError(null);
    onDismissError();
    onSelectFile(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  return (
    <aside
      aria-label="Upload and inspection controls"
      className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5"
    >
      <h2 className="text-lg font-semibold leading-tight text-[var(--text)]">
        Upload &amp; Inspection Controls
      </h2>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        Select an overhead tray photo, choose a classifier, and tune the human-review threshold.
      </p>

      {/* Dropzone */}
      <div className="mt-5">
        <label
          htmlFor={fileInputId}
          className="block text-sm font-semibold text-[var(--text)]"
        >
          Tray Photo (.heic, .jpg, .jpeg, .png — max 20 MB)
        </label>

        <input
          ref={inputRef}
          id={fileInputId}
          type="file"
          accept=".heic,.jpg,.jpeg,.png,image/heic,image/heif,image/jpeg,image/png"
          disabled={isBusy}
          onChange={(e) => handleIncomingFile(e.target.files?.[0])}
          className="sr-only"
        />

        {!selectedFile ? (
          <div
            role="button"
            tabIndex={isBusy ? -1 : 0}
            aria-disabled={isBusy}
            onClick={() => !isBusy && inputRef.current?.click()}
            onKeyDown={(e) => {
              if (!isBusy && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`ui-transition mt-2 flex min-h-[168px] flex-col items-center justify-center rounded-[var(--radius-md)] border-2 border-dashed px-4 py-6 text-center ${
              isDragging
                ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                : "border-[var(--line-strong)] bg-[var(--surface-subtle)] hover:border-[var(--accent)]"
            }`}
          >
            <Upload className="h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-[var(--text)]">
              Drop a blue-tray photo here, or click to browse
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Supports iPhone HEIC, JPEG, and PNG photos up to 20 MB
            </p>
          </div>
        ) : (
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`mt-2 overflow-hidden rounded-[var(--radius-md)] border ${
              isDragging
                ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                : "border-[var(--line)] bg-[var(--surface-subtle)]"
            }`}
          >
            {heicSelected ? (
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
                    <FileImage className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-mono text-sm font-medium text-[var(--text)]">
                        {selectedFile.name}
                      </span>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                        {formatBytes(selectedFile.size)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      HEIC photo ready — server will decode EXIF rotation and return an annotated
                      JPEG preview
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="aspect-[4/3] w-full bg-[var(--surface-viewport)]">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt={`Local preview of ${selectedFile.name}`}
                      width={800}
                      height={600}
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                  <span className="truncate font-mono font-medium text-[var(--text)]">
                    {selectedFile.name}
                  </span>
                  <span className="shrink-0 font-mono text-[var(--text-muted)] tabular-nums">
                    {formatBytes(selectedFile.size)}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 border-t border-[var(--line)] bg-[var(--surface)] px-3 py-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => inputRef.current?.click()}
                className="ui-transition inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Change photo
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleClearFile}
                aria-label="Clear selected photo"
                className="ui-transition inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--danger-border)] hover:text-[var(--danger)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {validationError && (
          <p
            role="alert"
            className="mt-2 rounded-[var(--radius-sm)] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger)]"
          >
            {validationError}
          </p>
        )}
      </div>

      {/* Model Backend Selector */}
      <div className="mt-6">
        <span
          id="backend-selector-label"
          className="block text-sm font-semibold text-[var(--text)]"
        >
          Classification Model
        </span>
        <div
          role="radiogroup"
          aria-labelledby="backend-selector-label"
          className="mt-2 grid grid-cols-1 gap-2"
        >
          {(["onnx", "math"] as const).map((option) => {
            const meta = BACKEND_META[option];
            const active = backend === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={isBusy}
                onClick={() => onChangeBackend(option)}
                className={`ui-transition flex min-h-[44px] w-full items-center justify-between rounded-[var(--radius-md)] border px-3.5 py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60 ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-subtle)]"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-snug">{meta.title}</div>
                  <div
                    className={`text-xs ${
                      active ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {meta.subtitle}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`ml-3 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)]"
                      : "border-[var(--line-strong)] bg-[var(--surface)]"
                  }`}
                >
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Confidence Threshold Slider */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor={sliderId}
            className="text-sm font-semibold text-[var(--text)]"
          >
            Review Confidence Threshold
          </label>
          <span className="font-mono text-sm font-semibold tabular-nums text-[var(--accent)]">
            {thresholdPercent}%
          </span>
        </div>

        <input
          id={sliderId}
          type="range"
          min={50}
          max={99}
          step={1}
          value={thresholdPercent}
          disabled={isBusy}
          onChange={(e) => onChangeThresholdPercent(Number(e.target.value))}
          className="lab-slider mt-1 disabled:cursor-not-allowed disabled:opacity-60"
        />

        <div className="flex justify-between font-mono text-xs tabular-nums text-[var(--text-muted)]">
          <span>50% (0.50)</span>
          <span>75% default</span>
          <span>99% (0.99)</span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
          Detections below this confidence — or tight borderline calls like whole vs. broken —
          are flagged for human inspection.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 space-y-2.5">
        <button
          type="button"
          disabled={!selectedFile || isBusy}
          onClick={onGradeSingle}
          className="ui-transition inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busyMode === "single" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Grading…</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Grade Tray Photo</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={!selectedFile || isBusy}
          onClick={onCompareBoth}
          className="ui-transition inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busyMode === "compare" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Comparing Both Models…</span>
            </>
          ) : (
            <>
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              <span>Compare Both Models (ONNX vs. Math)</span>
            </>
          )}
        </button>
      </div>

      {/* API Error Alert */}
      {apiError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-sm text-[var(--danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Grading request failed</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text)]">{apiError}</p>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error"
            className="inline-flex min-h-[44px] min-w-[44px] -my-2 -mr-2 items-center justify-center rounded-[var(--radius-sm)] text-[var(--danger)] hover:bg-[var(--surface)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </aside>
  );
}
