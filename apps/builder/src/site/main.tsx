import React from "react";
import { createRoot } from "react-dom/client";
import "@uxms/components-react/styles.css";
import "./site.css";
import { SiteApp } from "./SiteApp.js";

createRoot(document.getElementById("site")!).render(
  <React.StrictMode>
    <SiteApp />
  </React.StrictMode>,
);
