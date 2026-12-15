"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

const links = [
  ["Why LiwaFlow", "#why-liwaflow"], ["Technology", "#technology"], ["Intelligence", "#intelligence"],
  ["Impact", "#impact"], ["Ecosystem", "#ecosystem"],
];

export function Brand() {
  return <a className="brand" href="#home"><Image src="/icon.svg" alt="" width={37} height={37} />Liwa<span>Flow</span></a>;
}

export function Navigation() {
  const [open, setOpen] = useState(false);

  return (
    <header className="masthead wrap">
      <Brand />
      <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="primary-nav"
        aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
        {open ? <X /> : <Menu />}
      </button>
      <nav id="primary-nav" aria-label="Primary" className={open ? "nav is-open" : "nav"}
        onKeyDown={event => {
          if (event.key === "Escape" && open) {
            setOpen(false);
            document.querySelector<HTMLButtonElement>(".menu-toggle")?.focus();
          }
        }}>
        {links.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        <a href="#platform" onClick={() => setOpen(false)}>Platform</a>
        <Link className="nav-cta" href="/app/" onClick={() => setOpen(false)}>Open the live platform <ArrowUpRight size={16} /></Link>
      </nav>
    </header>
  );
}
