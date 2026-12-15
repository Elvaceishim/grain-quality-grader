import { RefreshCw } from "lucide-react";
import type { HealthResponse } from "../types/grading";

export type HealthState =
  | { status: "checking" }
  | { status: "connected"; data: HealthResponse }
  | { status: "offline"; message: string };

interface HeaderProps {
  health: HealthState;
  onRetryHealth: () => void;
}

function formatLoadedBackends(backends: string[]): string {
  const hasOnnx = backends.includes("onnx");
  const hasMath = backends.includes("math");
  if (hasOnnx && hasMath) return "ONNX & Math Loaded";
  if (hasOnnx) return "ONNX Loaded";
  if (hasMath) return "Math Loaded";
  if (backends.length === 0) return "No Backends Loaded";
  return `${backends.join(", ")} Loaded`;
}

export function Header({ health, onRetryHealth }: HeaderProps) {
  return (
    <header className="bg-[var(--surface)] border-b border-[var(--line)]">
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent)] text-white"
              aria-hidden="true"
            >
              <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none">
                <path
                  d="M7 11V7h4M21 7h4v4M25 21v4h-4M11 25H7v-4"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <ellipse
                  cx="16"
                  cy="16"
                  rx="3.2"
                  ry="7"
                  transform="rotate(28 16 16)"
                  fill="currentColor"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-[1.5rem] font-semibold tracking-[-0.02em] leading-[1.15] text-[var(--text)] sm:text-[1.75rem]">
                Post-Harvest Grain Quality Grader
              </h1>
              <p className="mt-1 max-w-[70ch] text-[0.9375rem] leading-[1.45] text-[var(--text-muted)]">
                Automated long-grain white rice inspection on a blue tray — comparing calibrated
                OpenCV geometry vs. lightweight MobileNetV2 (ONNX).
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {health.status === "checking" && (
              <div
                className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--text-muted)]"
                role="status"
                aria-live="polite"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--line-strong)]"
                  aria-hidden="true"
                />
                <span>Checking backend status…</span>
              </div>
            )}

            {health.status === "connected" && (
              <div
                className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--whole-border)] bg-[var(--whole-bg)] px-3.5 py-2 text-sm font-semibold text-[var(--whole)]"
                role="status"
                aria-live="polite"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--whole-swatch)]"
                  aria-hidden="true"
                />
                <span>
                  API Ready ({formatLoadedBackends(health.data.loaded_backends)})
                </span>
              </div>
            )}

            {health.status === "offline" && (
              <div
                className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:gap-3"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--foreign-swatch)]"
                    aria-hidden="true"
                  />
                  <div className="text-sm leading-snug">
                    <div className="font-semibold text-[var(--danger)]">API Offline</div>
                    <div className="mt-0.5 text-[var(--text)]">
                      Start backend:{" "}
                      <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-xs border border-[var(--line)]">
                        uvicorn api.main:app --reload
                      </code>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRetryHealth}
                  className="ui-transition inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--danger-border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white active:scale-[0.99]"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
