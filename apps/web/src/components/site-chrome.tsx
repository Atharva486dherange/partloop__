"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { SiteMenu, type NavItem } from "./site-menu";

function Wordmark({ green = false }: { green?: boolean }) {
  return (
    <Link className={`wordmark ${green ? "is-internal" : ""}`} href="/" aria-label="PartLoop home">
      <svg width="26" height="26" viewBox="0 0 29 29" fill="none" aria-hidden="true">
        <path
          d="M5 13a8 8 0 0 1 13.7-5.6l4 4m0-5.4v5.4h-5.4M24 16a8 8 0 0 1-13.7 5.6l-4-4m0 5.4v-5.4h5.4"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>PartLoop</span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const isLanding = pathname === "/";

  const links: NavItem[] = isLanding
    ? [
        { href: "/secondlife", title: "Repair / SecondLife" },
        { href: "/recovery", title: "Recovery Lab" },
        { href: "/#how-it-works", title: "How it Works" },
        { href: "/devices", title: "Devices" },
      ]
    : [
        { href: "/devices", title: "Devices", active: pathname.startsWith("/devices") },
        { href: "/secondlife", title: "SecondLife", active: pathname.startsWith("/secondlife") },
        {
          href: "/recovery",
          title: "Recovery Lab",
          active: pathname.startsWith("/recovery") && !pathname.startsWith("/recovery/explorer"),
        },
        {
          href: "/recovery/explorer",
          title: "Compatibility",
          active: pathname.startsWith("/recovery/explorer"),
        },
      ];

  const mobileLinks: NavItem[] = isLanding
    ? links
    : [...links, { href: "/about", title: "About", active: pathname === "/about" }];

  return (
    <header className={`site-header ${isLanding ? "is-landing" : "is-internal"}`}>
      <div className="container header-inner">
        <Wordmark green={!isLanding} />
        <nav className="site-nav" aria-label="Main navigation">
          {links.map(({ href, title, active }) => (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}>
              {title}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          {isLanding && (
            <Link className="header-search-icon" href="/devices" aria-label="Search devices">
              <Search size={18} aria-hidden="true" />
            </Link>
          )}
          {!isLanding && !pathname.startsWith("/devices") && (
            <Form action="/devices" className="header-search" role="search">
              <label htmlFor="header-device-search" className="sr-only">
                Search supported devices
              </label>
              <Search size={15} aria-hidden="true" />
              <input
                id="header-device-search"
                type="search"
                name="q"
                maxLength={80}
                placeholder="Search devices..."
              />
            </Form>
          )}
          <SiteMenu key={pathname} links={mobileLinks} />
          {isLanding && (
            <Link className="button site-find landing-find-btn" href="/devices">
              Find Your Device <ArrowRight size={15} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Wordmark />
          <p>Evidence-backed laptop repair diagnostics and component recovery.</p>
          <p className="footer-note">Hardware images are illustrative. Check the exact part number before replacing a component.</p>
        </div>
        <nav aria-label="Footer navigation">
          <Link href="/devices">
            Supported devices <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <Link href="/secondlife">
            SecondLife <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <Link href="/recovery">
            Recovery Lab <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <Link href="/about">
            About the project <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </footer>
  );
}
