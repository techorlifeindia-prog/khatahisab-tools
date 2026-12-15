// [TL-NAV-F-CM: Compact Back Button]
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  href?: string;
  title?: string;
}

export function BackButton({ href = "/", title = "Back to All Tools" }: BackButtonProps) {
  return (
    <Link
      href={href}
      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors shrink-0 inline-flex items-center justify-center"
      title={title}
      aria-label={title}
    >
      <ArrowLeft className="w-4 h-4" />
    </Link>
  );
}
