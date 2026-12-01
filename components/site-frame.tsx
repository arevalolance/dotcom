"use client"

import { usePathname } from "next/navigation"

import SideNavbar from "./side-navbar"
import { TailwindIndicator } from "./tailwind-indicator"
import { MainLogo } from "./ui/logo"

export function SiteFrame({
  children,
  year,
}: {
  children: React.ReactNode
  year: number
}) {
  if (usePathname() === "/pond-viewer") return children
  return (
    <>
      {/* Let the homepage navigation scroll away before the wide pond reaches it. */}
      <aside className="fixed in-[body:has(#guestbook)]:absolute left-1/2 top-23 z-10 hidden md:block -translate-x-94">
        <SideNavbar />
      </aside>

      {/* Mobile navbar */}
      <aside className="flex w-full justify-center p-4 md:hidden">
        <SideNavbar />
      </aside>

      {/* Main content centered on screen */}
      <div className="flex flex-1 items-center justify-center overflow-auto">
        <div className="flex min-h-screen w-full max-w-[550px] flex-col gap-4 p-4">
          <div className="flex flex-1 h-full w-full flex-col gap-6">
            <MainLogo />
            {children}
          </div>

          <span className="text-xs text-muted-foreground text-center">
            © Lance Arevalo - {year}
          </span>
        </div>
      </div>
      <TailwindIndicator />
    </>
  )
}
