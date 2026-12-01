import type { Metadata } from "next"

import { PondViewer } from "@/components/koi-pond/pond-viewer"

export const metadata: Metadata = { title: "Koi pond viewer" }

export default async function PondViewerPage({
  searchParams,
}: PageProps<"/pond-viewer">) {
  const { hud } = await searchParams
  return <PondViewer initiallyClean={hud === "0"} />
}
