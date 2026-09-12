import { feature } from "topojson-client"
import { geoEquirectangular, geoPath } from "d3-geo"
import worldData from "world-atlas/land-50m.json"

let cachedMaskCanvas: HTMLCanvasElement | null = null

/**
 * Generates a high-resolution 2048x1024 equirectangular world landmask canvas.
 * Uses d3-geo with Natural Earth 50m land polygons, ensuring proper antimeridian
 * polygon clipping and complete continental boundaries (Africa, Americas, Eurasia, etc.)
 * without winding inversion artifacts.
 */
export function getHighResWorldMask(width = 2048, height = 1024): HTMLCanvasElement {
  if (cachedMaskCanvas && cachedMaskCanvas.width === width && cachedMaskCanvas.height === height) {
    return cachedMaskCanvas
  }

  if (typeof document === "undefined") {
    return null as any
  }

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return canvas

  // 1. Black background (Ocean / water = 0)
  ctx.fillStyle = "#000000"
  ctx.fillRect(0, 0, width, height)

  // 2. White foreground (Landmass = 255)
  ctx.fillStyle = "#ffffff"

  try {
    const topo: any = worldData
    const land: any = feature(topo, topo.objects.land)
    const projection = geoEquirectangular()
      .scale(width / (2 * Math.PI))
      .translate([width / 2, height / 2])
    const pathGenerator = geoPath(projection, ctx)
    ctx.beginPath()
    pathGenerator(land)
    ctx.fill()
  } catch (err) {
    console.error("Failed to generate high-res world mask:", err)
  }

  cachedMaskCanvas = canvas
  return canvas
}

export default getHighResWorldMask

