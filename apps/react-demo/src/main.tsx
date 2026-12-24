import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@uxms/components-react/styles.css";
import "./app.css";
import { App } from "./App.js";
import configuration from "./active-configuration.json";
import type { StudioConfiguration } from "@uxms/validation-engine";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App configuration={configuration as unknown as StudioConfiguration} />
  </StrictMode>,
);
