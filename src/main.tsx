import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App.tsx";
import "./ui/style.css";

/** Colour proposals, only in the copy that is not public. */
const Looks = import.meta.env.MODE === "single" ? lazy(async () => ({ default: (await import("./ui/Looks.tsx")).Looks })) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    {Looks && <Suspense><Looks /></Suspense>}
  </StrictMode>,
);
