"use client";

import React, { Component, ReactNode } from "react";

interface EditorErrorBoundaryProps {
  children: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  emergencySave?: () => Promise<void>;
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface EditorErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  isSaving: boolean;
  savedSuccessfully: boolean;
}

/**
 * Editor Error Boundary
 *
 * 에디터에서 에러 발생 시:
 * 1. 현재 작성 중인 내용을 긴급 저장
 * 2. 사용자에게 에러 UI 표시
 * 3. 복구 옵션 제공
 *
 * @example
 * <EditorErrorBoundary emergencySave={emergencySave}>
 *   <Editor />
 * </EditorErrorBoundary>
 */
export class EditorErrorBoundary extends Component<
  EditorErrorBoundaryProps,
  EditorErrorBoundaryState
> {
  constructor(props: EditorErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      isSaving: false,
      savedSuccessfully: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<EditorErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  async componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Editor Error Boundary caught an error:", error, errorInfo);

    // 에러 콜백 호출
    this.props.onError?.(error, errorInfo);

    // 긴급 저장 시도
    if (this.props.emergencySave) {
      this.setState({ isSaving: true });

      try {
        await this.props.emergencySave();
        this.setState({
          savedSuccessfully: true,
          isSaving: false,
        });
        console.log("Emergency save successful");
      } catch (saveError) {
        console.error("Emergency save failed:", saveError);
        this.setState({
          savedSuccessfully: false,
          isSaving: false,
        });
      }
    }
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      isSaving: false,
      savedSuccessfully: false,
    });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      // 커스텀 fallback이 제공된 경우
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.handleReset);
      }

      // 기본 fallback UI
      return (
        <div className="flex min-h-screen w-full flex-col items-center justify-center gap-6 p-8">
          <div className="max-w-md rounded-lg border border-error-border bg-error p-6">
            <h2 className="mb-2 text-xl font-semibold text-destructive">
              에디터 오류가 발생했습니다
            </h2>

            <p className="mb-4 text-sm text-destructive">
              {this.state.error.message}
            </p>

            {this.state.isSaving && (
              <div className="mb-4 flex items-center gap-2 text-sm text-secondary">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-foreground" />
                <span>작성 중인 글을 저장하는 중...</span>
              </div>
            )}

            {this.state.savedSuccessfully && (
              <div className="mb-4 rounded bg-success p-3 text-sm text-success-foreground">
                ✓ 작성 중인 글이 임시저장되었습니다.
              </div>
            )}

            {!this.state.isSaving && !this.state.savedSuccessfully && (
              <div className="mb-4 rounded bg-warning p-3 text-sm text-warning-foreground">
                ⚠ 임시저장에 실패했을 수 있습니다.
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={this.handleReset}
                className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90"
              >
                다시 시도
              </button>

              <button
                onClick={() => window.location.reload()}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                페이지 새로고침
              </button>
            </div>

            <details className="mt-4">
              <summary className="cursor-pointer text-xs text-secondary">
                에러 상세 정보
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto rounded bg-muted p-2 text-xs text-on-muted">
                {this.state.error.stack}
              </pre>
            </details>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
