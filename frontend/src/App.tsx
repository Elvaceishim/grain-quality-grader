import { useCallback, useEffect, useRef, useState } from "react";
import {
  API_BASE_URL,
  ApiError,
  checkHealth,
  compareBothModels,
  gradeTrayPhoto,
} from "./api/client";
import { AnnotatedViewer } from "./components/AnnotatedViewer";
import { BreakdownCard } from "./components/BreakdownCard";
import { ComparisonView } from "./components/ComparisonView";
import { EmptyWorkspace } from "./components/EmptyWorkspace";
import { GrainsTable } from "./components/GrainsTable";
import { Header, type HealthState } from "./components/Header";
import { KpiRow } from "./components/KpiRow";
import { QualityStrip } from "./components/QualityStrip";
import { ReviewQueue } from "./components/ReviewQueue";
import { UploadPanel } from "./components/UploadPanel";
import type { ComparisonResult, GradeResponse, ModelBackend } from "./types/grading";

type ActiveView = "single" | "compare";

export function App() {
  const [health, setHealth] = useState<HealthState>({ status: "checking" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [backend, setBackend] = useState<ModelBackend>("onnx");
  const [thresholdPercent, setThresholdPercent] = useState<number>(75);

  const [busyMode, setBusyMode] = useState<"single" | "compare" | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const [singleResult, setSingleResult] = useState<GradeResponse | null>(null);
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [activeView, setActiveView] = useState<ActiveView | null>(null);

  const requestAbortRef = useRef<AbortController | null>(null);

  const loadHealth = useCallback(async () => {
    setHealth({ status: "checking" });
    try {
      const data = await checkHealth();
      setHealth({ status: "connected", data });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Backend health check failed.";
      setHealth({ status: "offline", message });
    }
  }, []);

  useEffect(() => {
    void loadHealth();
    return () => {
      requestAbortRef.current?.abort();
    };
  }, [loadHealth]);

  function handleSelectFile(file: File | null) {
    setSelectedFile(file);
    setApiError(null);
    if (!file) {
      setSingleResult(null);
      setComparisonResult(null);
      setActiveView(null);
    }
  }

  async function handleGradeSingle() {
    if (!selectedFile) return;
    requestAbortRef.current?.abort();
    const controller = new AbortController();
    requestAbortRef.current = controller;

    setBusyMode("single");
    setApiError(null);

    try {
      const threshold = thresholdPercent / 100;
      const response = await gradeTrayPhoto(
        selectedFile,
        backend,
        threshold,
        controller.signal
      );
      setSingleResult(response);
      setActiveView("single");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      const message =
        error instanceof ApiError || error instanceof Error
          ? error.message
          : "Unexpected error while grading the tray photo.";
      setApiError(message);
    } finally {
      if (requestAbortRef.current === controller) {
        setBusyMode(null);
      }
    }
  }

  async function handleCompareBoth() {
    if (!selectedFile) return;
    requestAbortRef.current?.abort();
    const controller = new AbortController();
    requestAbortRef.current = controller;

    setBusyMode("compare");
    setApiError(null);

    try {
      const threshold = thresholdPercent / 100;
      const comparison = await compareBothModels(
        selectedFile,
        threshold,
        controller.signal
      );
      setComparisonResult(comparison);
      setActiveView("compare");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      const message =
        error instanceof ApiError || error instanceof Error
          ? error.message
          : "Unexpected error while comparing both models.";
      setApiError(message);
    } finally {
      if (requestAbortRef.current === controller) {
        setBusyMode(null);
      }
    }
  }

  const canSwitchModes = Boolean(singleResult && comparisonResult);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
      <Header health={health} onRetryHealth={() => void loadHealth()} />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 xl:col-span-4 lg:sticky lg:top-6">
            <UploadPanel
              selectedFile={selectedFile}
              onSelectFile={handleSelectFile}
              backend={backend}
              onChangeBackend={setBackend}
              thresholdPercent={thresholdPercent}
              onChangeThresholdPercent={setThresholdPercent}
              busyMode={busyMode}
              onGradeSingle={() => void handleGradeSingle()}
              onCompareBoth={() => void handleCompareBoth()}
              apiError={apiError}
              onDismissError={() => setApiError(null)}
            />
          </div>

          <div className="min-w-0 space-y-6 lg:col-span-8 xl:col-span-8">
            {canSwitchModes && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
                <span className="text-sm font-semibold text-[var(--text)]">
                  Results Workspace
                </span>
                <div
                  role="tablist"
                  aria-label="Switch between single-model and comparison results"
                  className="inline-flex rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-subtle)] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === "single"}
                    onClick={() => setActiveView("single")}
                    className={`ui-transition min-h-[44px] rounded-[4px] px-3.5 text-xs font-semibold ${
                      activeView === "single"
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--text)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    Single Model Result
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === "compare"}
                    onClick={() => setActiveView("compare")}
                    className={`ui-transition min-h-[44px] rounded-[4px] px-3.5 text-xs font-semibold ${
                      activeView === "compare"
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--text)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    ONNX vs. Math Comparison
                  </button>
                </div>
              </div>
            )}

            {activeView === "compare" && comparisonResult ? (
              <ComparisonView comparison={comparisonResult} />
            ) : activeView === "single" && singleResult ? (
              <div className="space-y-6">
                <QualityStrip quality={singleResult.quality} />
                <KpiRow result={singleResult} />

                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <div className="xl:col-span-7">
                    <AnnotatedViewer result={singleResult} />
                  </div>
                  <div className="xl:col-span-5">
                    <BreakdownCard result={singleResult} />
                  </div>
                </div>

                <ReviewQueue
                  threshold={singleResult.review_summary.threshold}
                  flaggedCount={singleResult.review_summary.flagged_count}
                  flaggedGrains={singleResult.review_summary.flagged_grains}
                />

                <GrainsTable result={singleResult} />
              </div>
            ) : (
              <EmptyWorkspace />
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            Post-Harvest Grain Quality Grader — Kernel count inspection on blue-tray rice
            samples
          </span>
          <span className="font-mono">API endpoint: {API_BASE_URL}</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
