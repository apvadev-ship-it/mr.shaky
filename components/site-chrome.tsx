"use client";
import { usePathname } from "next/navigation";
/**
 * El diseño original vive bajo `.home-legacy`, así que la barra y el pie
 * que compartimos en todo el sitio van envueltos en esa clase.
 */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null;
  return <div className="home-legacy">{children}</div>;
}
