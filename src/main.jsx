import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./styles.css";
import "./giveaways.css";
import { ThemeProvider } from "./lib/theme.jsx";
import { Page } from "./components/Layout.jsx";
import Home from "./pages/Home.jsx";
import Portal from "./pages/Portal.jsx";
import TicketPage from "./pages/TicketPage.jsx";
import Unsubscribe from "./pages/Unsubscribe.jsx";
import Admin from "./pages/Admin.jsx";
import Manage from "./pages/Manage.jsx";
import Present from "./pages/Present.jsx";

const NotFound = () => <Page><div className="empty">Page not found. <Link to="/">Go home</Link></div></Page>;

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/g/:code" element={<Portal />} />
          <Route path="/t/:token" element={<TicketPage />} />
          <Route path="/u/:token" element={<Unsubscribe />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/g/:code" element={<Manage />} />
          <Route path="/admin/g/:code/present" element={<Present />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
