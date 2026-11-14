import { createRoot } from "react-dom/client";
import "remixicon/fonts/remixicon.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/hanuman/400.css";
import "@fontsource/hanuman/500.css";
import "@fontsource/hanuman/600.css";
import "@fontsource/hanuman/700.css";
import "@fontsource/noto-sans-khmer/400.css";
import "@fontsource/noto-sans-khmer/500.css";
import "@fontsource/noto-sans-khmer/600.css";
import "@fontsource/noto-sans-khmer/700.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "./index.css";
import App from "./App";
import { initAssistiveTouchChat } from "./lib/assistiveTouchChat";

if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/firebase-messaging-sw.js")
    .catch((err) => console.error("Service worker registration failed:", err));
}

// Initialize Android Messenger style draggable floating chat bubble
if (typeof window !== "undefined") {
  initAssistiveTouchChat();
}

createRoot(document.getElementById("root")!).render(
  <App />
);
