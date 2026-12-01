export const skies = [
  {
    id: "trade-winds",
    name: "Trade winds",
    panorama: "/static/koi-skies/trade-winds.png",
    base: 0xbcd6d3,
    tint: 0,
    strength: 0,
  },
  {
    id: "golden-hour",
    name: "Golden hour",
    panorama: "/static/koi-skies/golden-hour.png",
    base: 0xe6b89f,
    tint: 0xa96143,
    strength: 0.14,
  },
  {
    id: "moonrise",
    name: "Moonrise",
    panorama: "/static/koi-skies/moonrise.png",
    base: 0x576882,
    tint: 0x172849,
    strength: 0.43,
  },
  {
    id: "paper",
    name: "Paper",
    panorama: null,
    base: 0xf4f2eb,
    tint: 0,
    strength: 0,
  },
]

export function skyById(id: string | null) {
  return skies.find((sky) => sky.id === id) ?? skies[0]
}
