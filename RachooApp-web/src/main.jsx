import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "@fontsource-variable/inter/wght.css";
import "./index.css";
import "./utils/tema";
import "./utils/instalar";
import { registrarServiceWorker } from "./utils/push";
import { ligarMonitor } from "./utils/monitor";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if (import.meta.env.PROD) {
  registrarServiceWorker();
  ligarMonitor();
}
