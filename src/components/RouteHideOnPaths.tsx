// [TL-NAV-F-CM: Route-Aware Header Visibility Wrapper]
"use client";

import { usePathname } from "next/navigation";
import { ReactNode } from "react";

export function RouteHideOnPaths({
  paths,
  mobileOnly = false,
  children,
}: {
  paths: string[];
  mobileOnly?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  if (paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    if (mobileOnly) {
      return <div className="hidden lg:contents">{children}</div>;
    }
    return null;
  }
  return <>{children}</>;
}
