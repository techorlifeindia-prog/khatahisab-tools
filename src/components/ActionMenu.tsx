// [TL-UI-F-CM: Reusable 3-Dot Action Menu]
"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";
import ConfirmDialog from "./ConfirmDialog";

export interface ActionMenuItem {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  danger?: boolean;
  confirmText?: string;
}

interface MenuCoords {
  top: number;
  right: number;
  openUp: boolean;
}

export default function ActionMenu({
  items,
  ariaLabel = "Item actions",
  menuZClass = "z-[120]",
}: {
  items: ActionMenuItem[];
  ariaLabel?: string;
  menuZClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<ActionMenuItem | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        btnRef.current &&
        !btnRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleClose = () => setOpen(false);
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", handleClose, true);
    window.addEventListener("resize", handleClose);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", handleClose, true);
      window.removeEventListener("resize", handleClose);
    };
  }, [open]);

  const handleToggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const openUp = window.innerHeight - rect.bottom < 140;
      setCoords({
        top: openUp ? rect.top - 4 : rect.bottom + 4,
        right: Math.max(8, window.innerWidth - rect.right),
        openUp,
      });
    }
    setOpen(true);
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        ref={btnRef}
        type="button"
        onClick={handleToggle}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              top: coords.top,
              right: coords.right,
              transform: coords.openUp ? "translateY(-100%)" : undefined,
            }}
            className={`fixed ${menuZClass} flex flex-col w-32 bg-white rounded-xl border border-slate-200 shadow-xl p-1 gap-0.5`}
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  if (item.confirmText) {
                    setPendingConfirm(item);
                  } else {
                    item.onClick();
                  }
                }}
                className={`w-full inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  item.danger
                    ? "text-red-600 hover:bg-red-50"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={`Confirm ${pendingConfirm?.label || "Action"}`}
        message={pendingConfirm?.confirmText || ""}
        confirmLabel={pendingConfirm?.label || "Confirm"}
        variant={pendingConfirm?.danger ? "danger" : "success"}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          const action = pendingConfirm?.onClick;
          setPendingConfirm(null);
          action?.();
        }}
      />
    </div>
  );
}
