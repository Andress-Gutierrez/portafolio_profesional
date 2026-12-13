import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** Enlace flotante de regreso al portafolio; conserva la sesión si sigue activa. */
export function BackToPortfolio() {
  return (
    <Link
      href="/"
      className="fixed bottom-6 left-6 z-30 inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white/90 px-4 py-2 text-sm font-medium shadow-lg backdrop-blur transition-colors hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:outline-none dark:border-gray-700 dark:bg-slate-900/90 dark:hover:bg-slate-800 dark:focus-visible:ring-gray-100"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to portfolio
    </Link>
  );
}
