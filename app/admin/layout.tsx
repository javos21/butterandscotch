import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

// Admin font (ADMIN-DESIGN.md §3). Loaded here so only admin routes download it.
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

// Every admin page, including the login page, is kept out of search results.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Applies the admin theme (ADMIN-DESIGN.md) to every admin page, and mounts the toast container
 * and the tooltip provider once. The sidebar's collapsed-state tooltips need the provider.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-theme flex min-h-dvh flex-col bg-background font-sans text-foreground">
      {/* Expose Inter on :root so portaled dialogs and toasts under <body> use it too. */}
      <style>{`:root{--font-inter:${inter.style.fontFamily};}`}</style>
      <TooltipProvider>
        {children}
        {/* On phones the fixed tab bar sits at the bottom; lift toasts clear of it. */}
        <Toaster position="bottom-right" mobileOffset={{ bottom: 88 }} />
      </TooltipProvider>
    </div>
  );
}
