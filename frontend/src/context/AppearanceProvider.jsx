import { useCallback, useEffect, useState } from "react";
import { AppearanceContext } from "./AppearanceContext";

const readInitialAppearance = () => {
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "dark" || saved === "light") return saved === "dark";
  } catch { /* Use the system preference if storage is unavailable. */ }
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
};

const AppearanceProvider = ({ children }) => {
  const [dark, setDark] = useState(readInitialAppearance);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* Keep the selected theme for this session. */ }
  }, [dark]);

  const toggleAppearance = useCallback(() => setDark((value) => !value), []);
  return <AppearanceContext.Provider value={{ dark, toggleAppearance }}>{children}</AppearanceContext.Provider>;
};

export default AppearanceProvider;
