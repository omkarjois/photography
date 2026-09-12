"use client"

import React, { useEffect, useRef, useState, useMemo, useCallback } from "react"
import indiaMapData from "@svg-maps/india"
import { soundFx } from "../../utils/audioEffects"

export interface PolaroidMarker {
  id: string
  location: [number, number]
  image: string
  caption: string
  rotate: number
  albumId?: string
  album?: any
}

export interface IndiaDotMapProps {
  markers?: PolaroidMarker[]
  className?: string
  scale?: number
  dotDensity?: number // Target number of land dots (e.g. 800 - 15000)
  mapSamples?: number // Backward compatibility
  dotSize?: number    // Radius of circular dots in screen pixels (e.g. 0.8 - 3.5)
  mapBrightness?: number // Brightness multiplier / opacity (e.g. 0.3 - 1.0)
  mapBaseBrightness?: number // Ambient coast / maritime presence
  stateBorderOpacity?: number // Opacity of state boundaries (0.0 - 0.3)
  gridStyle?: "hexagonal" | "square" // Hexagonal stipple like Cobe globe vs Square
  polaroidSize?: number
  onMarkerClick?: (marker: PolaroidMarker) => void
}

// India geographical calibration for @svg-maps/india (viewBox 0 0 612 696)
const GEO_CALIBRATION = {
  minLon: 68.1,
  maxLon: 97.4,
  minLat: 8.08,
  maxLat: 37.15,
  svgWidth: 612,
  svgHeight: 696,
}

// Convert real GPS (lat, lon) to base map SVG coordinates (0-612, 0-696)
export function projectGpsToMap(lat: number, lon: number): { x: number; y: number } {
  const x = ((lon - GEO_CALIBRATION.minLon) / (GEO_CALIBRATION.maxLon - GEO_CALIBRATION.minLon)) * GEO_CALIBRATION.svgWidth
  const y = ((GEO_CALIBRATION.maxLat - lat) / (GEO_CALIBRATION.maxLat - GEO_CALIBRATION.minLat)) * 667
  return { x, y }
}

interface DotPoint {
  x: number
  y: number
}

export function IndiaDotMap({
  markers = [],
  className = "",
  scale = 1.05,
  dotDensity,
  mapSamples,
  dotSize = 1.6,
  mapBrightness = 0.95,
  mapBaseBrightness = 0.0,
  stateBorderOpacity = 0.07,
  gridStyle = "hexagonal",
  polaroidSize = 160,
  onMarkerClick,
}: IndiaDotMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Resolve target density: default ~3,800 dots (globe stipple look)
  // mapSamples is supported for backward compatibility (mapped to realistic dot counts)
  const targetDots = useMemo(() => {
    if (dotDensity !== undefined) return Math.max(600, Math.min(dotDensity, 16000))
    if (mapSamples !== undefined) {
      if (mapSamples > 16000) {
        // Map 15000-120000 into realistic 1000-14000 dots
        return Math.round(1000 + ((mapSamples - 15000) / 105000) * 13000)
      }
      return Math.max(600, mapSamples)
    }
    return 3800
  }, [dotDensity, mapSamples])

  // Normalized dot size (screen radius in pixels)
  const resolvedDotSize = useMemo(() => {
    // If dotSize was passed as small float (e.g. 0.0025 from old globe props)
    if (dotSize < 0.1) return Math.max(0.9, dotSize * 700)
    return Math.max(0.6, Math.min(dotSize, 5.0))
  }, [dotSize])

  // Hovered place marker for popout polaroid
  const [hoveredMarkerId, setHoveredMarkerId] = useState<string | null>(null)

  // Cached vector paths from @svg-maps/india
  const statePaths = useMemo(() => {
    const data = (indiaMapData as any).default || indiaMapData
    return (data.locations || []).map((loc: any) => ({
      id: loc.id,
      name: loc.name,
      pathStr: loc.path,
    }))
  }, [])

  // Rasterize offscreen mask and generate hexagonal/square dot points on India landmass
  const points = useMemo(() => {
    if (typeof window === "undefined" || statePaths.length === 0) return []

    const maskW = 612
    const maskH = 696
    const offscreen = document.createElement("canvas")
    offscreen.width = maskW
    offscreen.height = maskH
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true })
    if (!offCtx) return []

    // Draw all state polygons into offscreen mask
    offCtx.fillStyle = "#ffffff"
    for (const st of statePaths) {
      if (st.pathStr) {
        try {
          const p = new Path2D(st.pathStr)
          offCtx.fill(p)
        } catch (e) {}
      }
    }

    const imgData = offCtx.getImageData(0, 0, maskW, maskH).data

    // Total land area of India in 612x696 canvas is roughly 175,000 px^2
    const approxLandArea = 175000
    const step = Math.max(3.2, Math.sqrt(approxLandArea / targetDots))
    const isHex = gridStyle === "hexagonal"

    // In hexagonal packing, row step is step * (sqrt(3)/2) ≈ step * 0.866
    const stepX = step
    const stepY = isHex ? step * 0.866025 : step

    const pts: DotPoint[] = []
    let rowIndex = 0

    for (let y = 6; y < maskH - 6; y += stepY, rowIndex++) {
      const rowOffset = isHex && rowIndex % 2 === 1 ? stepX * 0.5 : 0
      for (let x = 6 + rowOffset; x < maskW - 6; x += stepX) {
        const px = Math.floor(x)
        const py = Math.floor(y)
        if (px >= 0 && px < maskW && py >= 0 && py < maskH) {
          const idx = (py * maskW + px) * 4
          // White pixel on mask indicates India landmass
          if (imgData[idx + 3] > 60) {
            pts.push({ x, y })
          }
        }
      }
    }

    return pts
  }, [statePaths, targetDots, gridStyle])

  // Map is fixed and non-movable
  const offsetXFixed = useMemo(() => {
    if (!containerRef.current) return 0
    const cw = containerRef.current.clientWidth || 800
    const ch = containerRef.current.clientHeight || 800
    const baseFitScale = Math.min(cw / GEO_CALIBRATION.svgWidth, ch / GEO_CALIBRATION.svgHeight) * 0.95
    const totalScale = baseFitScale * scale
    return (cw - GEO_CALIBRATION.svgWidth * totalScale) / 2
  }, [scale])

  const offsetYFixed = useMemo(() => {
    if (!containerRef.current) return 0
    const cw = containerRef.current.clientWidth || 800
    const ch = containerRef.current.clientHeight || 800
    const baseFitScale = Math.min(cw / GEO_CALIBRATION.svgWidth, ch / GEO_CALIBRATION.svgHeight) * 0.95
    const totalScale = baseFitScale * scale
    return (ch - GEO_CALIBRATION.svgHeight * totalScale) / 2
  }, [scale])

  // Canvas drawing loop (Fixed and centered)
  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const cw = container.clientWidth
    const ch = container.clientHeight
    canvas.width = cw * dpr
    canvas.height = ch * dpr

    ctx.save()
    ctx.scale(dpr, dpr)

    // Base map fit scaling - stationary and fixed
    const baseFitScale = Math.min(cw / GEO_CALIBRATION.svgWidth, ch / GEO_CALIBRATION.svgHeight) * 0.95
    const totalScale = baseFitScale * scale

    // Fixed center map in container
    const offsetX = (cw - GEO_CALIBRATION.svgWidth * totalScale) / 2
    const offsetY = (ch - GEO_CALIBRATION.svgHeight * totalScale) / 2

    ctx.clearRect(0, 0, cw, ch)

    // Calculate grid step in screen pixels to enforce spacing guarantee
    const approxLandArea = 175000
    const nativeStep = Math.max(3.2, Math.sqrt(approxLandArea / targetDots))
    const screenStep = nativeStep * totalScale

    // CRITICAL: Clamp dot radius so dots NEVER touch or merge into a solid mass.
    // Max radius is 38% of grid spacing -> guarantees at least 24% empty black space between dots
    const maxRadius = Math.max(0.7, screenStep * 0.38)
    const r = Math.max(0.6, Math.min(resolvedDotSize, maxRadius))

    // 1. Draw subtle internal state boundaries
    if (stateBorderOpacity > 0.005) {
      ctx.save()
      ctx.translate(offsetX, offsetY)
      ctx.scale(totalScale, totalScale)
      ctx.strokeStyle = `rgba(255, 255, 255, ${stateBorderOpacity})`
      ctx.lineWidth = 0.6 / totalScale
      for (const st of statePaths) {
        if (st.pathStr) {
          try {
            const p = new Path2D(st.pathStr)
            ctx.stroke(p)
          } catch (e) {}
        }
      }
      ctx.restore()
    }

    // 2. Draw circular land dots (Globe-style stippled constellation)
    const alpha = Math.min(1.0, Math.max(0.2, mapBrightness > 2 ? mapBrightness / 5 : mapBrightness))

    // Glowing core pass
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
    ctx.beginPath()
    for (let i = 0; i < points.length; i++) {
      const sx = offsetX + points[i].x * totalScale
      const sy = offsetY + points[i].y * totalScale
      if (sx >= -10 && sx <= cw + 10 && sy >= -10 && sy <= ch + 10) {
        ctx.moveTo(sx + r, sy)
        ctx.arc(sx, sy, r, 0, Math.PI * 2)
      }
    }
    ctx.fill()

    ctx.restore()
  }, [
    points,
    statePaths,
    scale,
    resolvedDotSize,
    mapBrightness,
    stateBorderOpacity,
    targetDots,
  ])

  // Projected screen positions for all 21 expedition markers (Fixed in place)
  const projectedMarkers = useMemo(() => {
    if (!containerRef.current) return []
    const cw = containerRef.current.clientWidth || 800
    const ch = containerRef.current.clientHeight || 800

    const baseFitScale = Math.min(cw / GEO_CALIBRATION.svgWidth, ch / GEO_CALIBRATION.svgHeight) * 0.95
    const totalScale = baseFitScale * scale
    const offsetX = (cw - GEO_CALIBRATION.svgWidth * totalScale) / 2
    const offsetY = (ch - GEO_CALIBRATION.svgHeight * totalScale) / 2

    return markers.map((m) => {
      const [lat, lon] = m.location
      const basePos = projectGpsToMap(lat, lon)
      const screenX = offsetX + basePos.x * totalScale
      const screenY = offsetY + basePos.y * totalScale

      return {
        ...m,
        screenX,
        screenY,
      }
    })
  }, [markers, scale])

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full select-none overflow-hidden cursor-default ${className}`}
      style={{ touchAction: "auto" }}
    >
      {/* 2D High-Density Dot Matrix Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Interactive Place Dots & Popout Polaroids */}
      {projectedMarkers.map((m) => {
        const isHovered = hoveredMarkerId === m.id
        // Substantially bigger Polaroid cards (default ~160px image size)
        const imgSize = polaroidSize || 160
        const padX = 10
        const padTop = 10
        const padBottom = 38
        const cardWidth = imgSize + padX * 2
        const cardHeight = imgSize + padTop + padBottom

        return (
          <div
            key={m.id}
            style={{
              position: "absolute",
              left: `${m.screenX}px`,
              top: `${m.screenY}px`,
              transform: "translate(-50%, -50%)",
              zIndex: isHovered ? 80 : 20,
              pointerEvents: "auto",
              width: 0,
              height: 0,
            }}
            onMouseEnter={() => {
              soundFx.playHover()
              setHoveredMarkerId(m.id)
            }}
            onMouseLeave={() => {
              setHoveredMarkerId((prev) => (prev === m.id ? null : prev))
            }}
            className="group/place select-none flex items-center justify-center"
          >
            {/* The Place Dot Button */}
            <button
              type="button"
              data-cursor="navbar"
              onClick={(e) => {
                e.stopPropagation()
                onMarkerClick && onMarkerClick(m)
              }}
              className="relative flex items-center justify-center w-7 h-7 -m-3.5 cursor-pointer bg-transparent border-none p-0 outline-none"
              aria-label={m.caption}
            >
              {/* Soft pulse halo */}
              <span className="absolute w-3.5 h-3.5 rounded-full bg-white/30 animate-ping opacity-40 pointer-events-none" />

              {/* Outer glowing ring */}
              <span
                className={`absolute rounded-full border transition-all duration-300 pointer-events-none ${
                  isHovered
                    ? "w-4.5 h-4.5 border-white bg-white/30 shadow-[0_0_14px_#fff] scale-125"
                    : "w-3 h-3 border-white/80 bg-black/90 shadow-[0_0_6px_rgba(255,255,255,0.7)]"
                }`}
              />

              {/* Inner solid white dot */}
              <span
                className={`relative rounded-full bg-white transition-all duration-300 pointer-events-none ${
                  isHovered
                    ? "w-2.5 h-2.5 shadow-[0_0_10px_#fff]"
                    : "w-1.5 h-1.5 shadow-[0_0_4px_#fff]"
                }`}
              />
            </button>

            {/* The Polaroid Card (Much bigger, rich photo, authentic borders, monospace title & count) */}
            <div
              onClick={(e) => {
                e.stopPropagation()
                onMarkerClick && onMarkerClick(m)
              }}
              data-cursor="navbar"
              className={`absolute cursor-pointer transition-all duration-300 ease-out ${
                isHovered
                  ? "opacity-100 pointer-events-auto"
                  : "opacity-0 pointer-events-none"
              }`}
              style={{
                bottom: 20,
                left: "50%",
                width: `${cardWidth}px`,
                minWidth: `${cardWidth}px`,
                maxWidth: `${cardWidth}px`,
                height: `${cardHeight}px`,
                minHeight: `${cardHeight}px`,
                boxSizing: "border-box",
                background: "#ffffff",
                padding: `${padTop}px ${padX}px ${padBottom}px`,
                boxShadow: "0 25px 60px -10px rgba(0,0,0,0.9), 0 12px 28px -5px rgba(0,0,0,0.6), 0 0 1px rgba(0,0,0,0.5)",
                transform: `translate(-50%, ${isHovered ? "0px" : "10px"}) rotate(${m.rotate}deg) scale(${isHovered ? 1 : 0.85})`,
                transformOrigin: "bottom center",
                borderRadius: "4px",
                zIndex: 90,
                flexShrink: 0,
              }}
            >
              {/* Photo Box */}
              <div
                style={{
                  width: `${imgSize}px`,
                  height: `${imgSize}px`,
                  minWidth: `${imgSize}px`,
                  minHeight: `${imgSize}px`,
                  backgroundColor: "#0d0d0d",
                  borderRadius: "2px",
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                <img
                  src={m.image}
                  alt={m.caption}
                  loading="lazy"
                  decoding="async"
                  style={{
                    display: "block",
                    width: `${imgSize}px`,
                    height: `${imgSize}px`,
                    minWidth: `${imgSize}px`,
                    minHeight: `${imgSize}px`,
                    maxWidth: "none",
                    maxHeight: "none",
                    aspectRatio: "1 / 1",
                    objectFit: "cover",
                    borderRadius: "2px",
                  }}
                  onError={(e) => {
                    const target = e.currentTarget
                    if (target.src !== window.location.origin + "/images/Omkar.jpg") {
                      target.src = "/images/Omkar.jpg"
                    }
                  }}
                />
              </div>

              {/* Bottom Chin: Title, Metadata, and View Action */}
              <div
                style={{
                  position: "absolute",
                  bottom: 5,
                  left: 8,
                  right: 8,
                  height: "30px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  pointerEvents: "none",
                }}
              >
                <span
                  style={{
                    display: "block",
                    width: "100%",
                    fontFamily: "monospace, system-ui, sans-serif",
                    fontSize: `${Math.max(10, Math.min(13, Math.round(imgSize * 0.075)))}px`,
                    lineHeight: "15px",
                    fontWeight: 800,
                    color: "#0a0a0a",
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {m.caption}
                </span>

                <span
                  style={{
                    display: "block",
                    width: "100%",
                    fontFamily: "monospace, system-ui, sans-serif",
                    fontSize: `${Math.max(8, Math.min(10, Math.round(imgSize * 0.058)))}px`,
                    lineHeight: "12px",
                    fontWeight: 600,
                    color: "#666666",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    marginTop: "1px",
                  }}
                >
                  {m.album?.photos?.length ? `${m.album.photos.length} photos` : "Expedition"}
                </span>
              </div>

              {/* Downward pointer triangle pointing to the place dot */}
              <div
                style={{
                  position: "absolute",
                  bottom: -8,
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: 0,
                  height: 0,
                  borderLeft: "7px solid transparent",
                  borderRight: "7px solid transparent",
                  borderTop: "8px solid #ffffff",
                  pointerEvents: "none",
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default IndiaDotMap
