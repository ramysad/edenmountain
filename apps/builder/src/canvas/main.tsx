import React from "react";
import { createRoot } from "react-dom/client";
import "@uxms/components-react/styles.css";
import "./canvas.css";
import { CanvasApp } from "./CanvasApp.js";

createRoot(document.getElementById("canvas")!).render(
  <React.StrictMode>
    <CanvasApp />
  </React.StrictMode>,
);
