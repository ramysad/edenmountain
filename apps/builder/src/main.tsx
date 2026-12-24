import React from "react";
import { createRoot } from "react-dom/client";
import "./editor/styles.css";
import { EditorApp } from "./editor/EditorApp.js";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <EditorApp />
  </React.StrictMode>,
);
