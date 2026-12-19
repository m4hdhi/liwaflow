"use client";

import { ArrowUpRight, Compass, Menu, X } from "lucide-react";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { TourButton } from "./tour";

const links = [
  ["Equipment", "#equipment"], ["Farm map", "#farm-twin"], ["Field app", "#field-assistant"],
  ["Savings", "#impact"], ["More details", "#details"],
];

export function Brand() {
  return <a className="brand" href="#home"><Image src="/liwaflow-mark.svg" alt="" width={31} height={42} />Liwa<span>Flow</span></a>;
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
        <TourButton tour="home" className="nav-tour" onClick={() => setOpen(false)}><Compass size={16} aria-hidden="true" /> Take a tour</TourButton>
        <Link className="nav-cta" href="/app/" onClick={() => setOpen(false)}>Live demo <ArrowUpRight size={16} /></Link>
      </nav>
    </header>
  );
}
