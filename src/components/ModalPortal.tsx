// [TL-UI-F-CM: Document-Body Modal Portal Wrapper]
"use client";

import { ReactNode } from "react";
import { createPortal } from "react-dom";

export default function ModalPortal({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}
