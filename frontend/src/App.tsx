import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Suspense } from "react";
import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./router";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n";
import { AuthProvider } from "@/features/auth";
import { ThemeProvider } from "@/app/providers/ThemeProvider";
import { BranchProvider } from "@/features/organization";
import { ShellProvider } from "@/features/shell/shellContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ToastContainer } from "@/components/Toast";
import { ExpandableToastContainer } from "@/components/ExpandableToast";
import { SystemMotion } from "@/app/providers/SystemMotion";
import { ConfirmationHost } from "@/shared/components/ui/ConfirmationHost";

function App() {
  const $ui = useAppUiText();
  return (
    <I18nextProvider i18n={i18n}>
      <Suspense fallback={<div role="status" className="flex min-h-screen items-center justify-center bg-background"><span className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" /><span className="sr-only">{$ui("កំពុងផ្ទុក / Loading")}</span></div>}>
      <ThemeProvider>
        <AuthProvider>
          <BranchProvider>
            <ShellProvider>
              <BrowserRouter basename={__BASE_PATH__}>
                <SystemMotion />
                {/* Catch render crashes from any route so a broken page shows the
                    recovery screen instead of blanking the whole app. Toasts and
                    confirmations stay outside so they still work after a crash. */}
                <ErrorBoundary>
                  <AppRoutes />
                </ErrorBoundary>
                <ToastContainer />
                <ExpandableToastContainer />
                <ConfirmationHost />
              </BrowserRouter>
            </ShellProvider>
          </BranchProvider>
        </AuthProvider>
      </ThemeProvider>
      </Suspense>
    </I18nextProvider>
  );
}

export default App;
