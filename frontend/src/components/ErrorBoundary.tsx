import { uiText as appUiText } from "@/i18n/ui-text";
import { AppUiText } from "@/shared/components/ui/ui-text";
import { Component, type ReactNode, type ErrorInfo } from "react";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  private readonly handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6 bg-muted">
          <div className="bg-card border border-border rounded-lg p-8 max-w-md w-full shadow-lg text-center space-y-4">
            <div className="size-14 bg-destructive/10 text-destructive rounded-lg flex items-center justify-center mx-auto text-2xl font-bold shadow-xs">
              <i className="ri-error-warning-line" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                {this.props.fallbackTitle || appUiText("Something went wrong in this module")}
              </h3>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                {this.state.error?.message || appUiText("An unexpected error occurred while rendering this page.")}
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="px-4 py-2 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-md transition-colors cursor-pointer"
              ><AppUiText text={"Try Again"} /></button>
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-md shadow-xs transition-colors cursor-pointer"
              ><AppUiText text={"Reload Page"} /></button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
