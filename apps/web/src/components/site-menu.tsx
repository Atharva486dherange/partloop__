"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { useRef } from "react";

export type NavItem = { href: string; title: string; active?: boolean };

export function SiteMenu({ links }: { links: NavItem[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  function close() {
    if (menu.current) menu.current.open = false;
  }

  return (
    <details
      className="site-menu"
      ref={menu}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !menu.current?.open) return;
        close();
        trigger.current?.focus();
      }}
    >
      <summary ref={trigger} aria-label="Toggle navigation menu">
        <Menu size={18} aria-hidden="true" />
        <span>Menu</span>
      </summary>
      <nav aria-label="Mobile navigation">
        {links.map(({ href, title, active }) => (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={close}>
            {title}
          </Link>
        ))}
      </nav>
    </details>
  );
}
