// [TL-NAV-F-CM: Route-Aware Header Visibility Wrapper]
"use client";

import { usePathname } from "next/navigation";
import { ReactNode } from "react";

export function RouteHideOnPaths({
  paths = [],
  exceptPaths = [],
  mobileOnly = false,
  children,
}: {
  paths?: string[];
  exceptPaths?: string[];
  mobileOnly?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const matchesPath = paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const matchesExcept = exceptPaths.length > 0 && !exceptPaths.includes(pathname);
  if (matchesPath || matchesExcept) {
    if (mobileOnly) {
      return <div className="hidden lg:contents">{children}</div>;
    }
    return null;
  }
  return <>{children}</>;
}
