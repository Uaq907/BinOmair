"use client";

import { useEffect } from "react";

export default function SettingsScrollAnchor() {
  useEffect(() => {
    const scroll = () => {
      const h = window.location.hash.replace("#", "");
      if (!h) return;
      const el = document.getElementById(h);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    scroll();
    window.addEventListener("hashchange", scroll);
    return () => window.removeEventListener("hashchange", scroll);
  }, []);
  return null;
}