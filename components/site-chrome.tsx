"use client";

import { usePathname } from "next/navigation";
import { DesktopHeader } from "@/components/nav/desktop-header";
import { MobileHeader, MobileBottomNav } from "@/components/nav/mobile-shell";

export function SiteChrome({
  children,
  overlay = false,
}: {
  children: React.ReactNode;
  overlay?: boolean;
}) {
  const pathname = usePathname();
  return (
    <>
      <div className="sticky top-0 z-50 hidden lg:block">
        <DesktopHeader overlay={overlay} />
      </div>
      <div className="sticky top-0 z-50 lg:hidden">
        <MobileHeader overlay={overlay} />
      </div>
      <main className="pb-24 lg:pb-0">{children}</main>
      <MobileBottomNav key={pathname} />
    </>
  );
}
