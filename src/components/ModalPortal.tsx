// [TL-UI-F-CM: Document-Body Modal Portal Wrapper]
"use client";

import { ReactNode, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const emptySubscribe = () => () => {};

export default function ModalPortal({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  if (!mounted) return null;
  return createPortal(children, document.body);
}
