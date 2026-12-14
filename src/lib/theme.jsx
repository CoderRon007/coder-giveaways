import { createContext, useContext, useEffect, useState } from "react";

const KEY = "gv.theme";
const Ctx = createContext({ pref: "system", theme: "dark", setPref: () => {} });
const mq = () => window.matchMedia("(prefers-color-scheme: dark)");

export function ThemeProvider({ children }) {
  const [pref, setPrefState] = useState(() => localStorage.getItem(KEY) || "system");
  const [systemDark, setSystemDark] = useState(() => mq().matches);
  useEffect(() => {
    const m = mq();
    const on = (e) => setSystemDark(e.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  const theme = pref === "system" ? (systemDark ? "dark" : "light") : pref;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const setPref = (p) => {
    localStorage.setItem(KEY, p);
    setPrefState(p);
  };
  return <Ctx.Provider value={{ pref, theme, setPref }}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
