import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Suspense } from "react";
import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./router";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n";
import { AuthProvider } from "@/features/auth";
import { ThemeProvider } from "@/app/providers/ThemeContext";
import { BranchProvider } from "@/features/organization";
import { ToastContainer } from "@/components/Toast";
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
            <BrowserRouter basename={__BASE_PATH__}>
              <SystemMotion />
              <AppRoutes />
              <ToastContainer />
              <ConfirmationHost />
            </BrowserRouter>
          </BranchProvider>
        </AuthProvider>
      </ThemeProvider>
      </Suspense>
    </I18nextProvider>
  );
}

export default App;
