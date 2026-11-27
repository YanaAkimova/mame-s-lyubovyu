import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./premium.css";
import "./video.css";
import "./author.css";
import "./support.css";
import "./holiday.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
