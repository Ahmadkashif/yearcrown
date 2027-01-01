"use client";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import "./menu.css";

/** Links and buttons in one row. On a narrow screen they go behind one Menu button. Put it in a flex header, after the logo. */
export function Menu({ children, id = "menu" }: { children: ReactNode; id?: string }) {
  const [open, setOpen] = useState(false), path = usePathname(), button = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open]);
  return (
    <>
      <button type="button" ref={button} data-part="menu-button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{open ? "Close" : "Menu"}</button>
      <div id={id} data-part="menu" data-open={open || undefined} onClick={(e) => { if ((e.target as Element).closest("a")) setOpen(false); }}>{children}</div>
    </>
  );
}
