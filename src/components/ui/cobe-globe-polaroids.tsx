"use client"

import React, { useEffect, useRef, useCallback, useState, useMemo } from "react"
import createGlobe from "./cobe-engine"
import { getHighResWorldMask } from "./world-landmask"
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

export interface GlobeArc {
  from: [number, number]
  to: [number, number]
}

export interface GlobePolaroidsProps {
  markers?: PolaroidMarker[]
  dots?: { location: [number, number]; id?: string }[]
  arcs?: GlobeArc[]
  className?: string
  speed?: number
  autoRotate?: boolean
  dark?: number
  scale?: number
  onScaleChange?: (newScale: number) => void
  mapSamples?: number
  mapBrightness?: number
  mapBaseBrightness?: number
  dotSize?: number
  markerSize?: number
  polaroidSize?: number
  showPolaroids?: boolean
  baseColor?: [number, number, number]
  markerColor?: [number, number, number]
  glowColor?: [number, number, number]
  arcColor?: [number, number, number]
  initialPhi?: number
  initialTheta?: number
  resetTrigger?: any
  onMarkerClick?: (marker: PolaroidMarker) => void
}

export function GlobePolaroids({
  markers = [],
  dots,
  arcs = [],
  className = "",
  speed = 0.002,
  autoRotate = false,
  dark = 1,
  scale = 3.0,
  onScaleChange,
  mapSamples = 240000,
  mapBrightness = 3.5,
  mapBaseBrightness = 0.03,
  dotSize = 0.0015,
  markerSize = 0.015,
  polaroidSize = 170,
  showPolaroids = true,
  baseColor = [1, 1, 1],
  markerColor = [1, 1, 1],
  glowColor = [0.25, 0.25, 0.25],
  arcColor = [0.85, 0.85, 0.85],
  initialPhi = 3.34,
  initialTheta = 0.38,
  resetTrigger,
  onMarkerClick,
}: GlobePolaroidsProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const globeRef = useRef<ReturnType<typeof createGlobe> | null>(null)
  const pointerInteracting = useRef<{ x: number; y: number } | null>(null)
  const dragOffset = useRef({ phi: 0, theta: 0 })
  const phiOffsetRef = useRef(initialPhi)
  const thetaOffsetRef = useRef(0)
  const isPausedRef = useRef(false)
  const phiRef = useRef(0)

  // Reset orientation back to India on resetTrigger or initial angle change
  useEffect(() => {
    phiOffsetRef.current = initialPhi
    thetaOffsetRef.current = 0
    phiRef.current = 0
    dragOffset.current = { phi: 0, theta: 0 }
  }, [resetTrigger, initialPhi, initialTheta])

  // Track which place dot is currently hovered to reveal its polaroid
  const [hoveredMarkerId, setHoveredMarkerId] = useState<string | null>(null)

  const autoRotateRef = useRef(autoRotate)
  const speedRef = useRef(speed)

  useEffect(() => {
    autoRotateRef.current = autoRotate
    speedRef.current = speed
  }, [autoRotate, speed])

  const scaleRef = useRef(scale)
  scaleRef.current = scale
  const onScaleChangeRef = useRef(onScaleChange)
  onScaleChangeRef.current = onScaleChange

  // Mouse wheel to zoom the globe (scroll gets bigger / smaller)
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleWheelNative = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const zoomDelta = -e.deltaY * 0.0018
      const newScale = Math.max(0.75, Math.min(3.8, scaleRef.current + zoomDelta))
      if (onScaleChangeRef.current) {
        onScaleChangeRef.current(newScale)
      }
    }

    container.addEventListener("wheel", handleWheelNative, { passive: false })
    return () => {
      container.removeEventListener("wheel", handleWheelNative)
    }
  }, [])

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    pointerInteracting.current = { x: e.clientX, y: e.clientY }
    if (canvasRef.current) canvasRef.current.style.cursor = "grabbing"
    isPausedRef.current = true
    setHoveredMarkerId(null)
  }, [])

  const handlePointerUp = useCallback(() => {
    if (pointerInteracting.current !== null) {
      phiOffsetRef.current += dragOffset.current.phi
      thetaOffsetRef.current = Math.max(
        -1.1 - initialTheta,
        Math.min(1.1 - initialTheta, thetaOffsetRef.current + dragOffset.current.theta)
      )
      dragOffset.current = { phi: 0, theta: 0 }
    }
    pointerInteracting.current = null
    if (canvasRef.current) canvasRef.current.style.cursor = "grab"
    isPausedRef.current = false
  }, [initialTheta])

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (pointerInteracting.current !== null) {
        // Natural responsive drag in both yaw (longitude) and pitch (latitude)
        const deltaX = e.clientX - pointerInteracting.current.x
        const deltaY = e.clientY - pointerInteracting.current.y
        const zoomFactor = Math.max(1, scaleRef.current * 0.75)
        dragOffset.current = {
          phi: deltaX / (220 * zoomFactor),
          theta: deltaY / (220 * zoomFactor),
        }
      }
    }
    window.addEventListener("pointermove", handlePointerMove, { passive: true })
    window.addEventListener("pointerup", handlePointerUp, { passive: true })
    return () => {
      window.removeEventListener("pointermove", handlePointerMove)
      window.removeEventListener("pointerup", handlePointerUp)
    }
  }, [handlePointerUp])

  // Real-time update of shader parameters when controls change
  useEffect(() => {
    if (globeRef.current) {
      const activePoints = dots || markers
      globeRef.current.update({
        scale,
        mapSamples,
        mapBrightness,
        mapBaseBrightness,
        dotSize,
        baseColor,
        markerColor,
        glowColor,
        arcColor,
        markers: activePoints.map((m) => ({ location: m.location, size: markerSize, id: m.id || "" })),
        arcs: arcs.map((a) => ({ from: a.from, to: a.to })),
      })
    }
  }, [
    scale,
    mapSamples,
    mapBrightness,
    mapBaseBrightness,
    dotSize,
    markers,
    dots,
    arcs,
    markerSize,
    baseColor,
    markerColor,
    glowColor,
    arcColor,
  ])

  // Initialize globe with high-resolution Natural Earth 50m landmask
  useEffect(() => {
    if (!canvasRef.current) return
    const canvas = canvasRef.current
    let animationId: number

    function init() {
      const width = canvas.offsetWidth
      const height = canvas.offsetHeight
      if (width === 0 || height === 0 || globeRef.current) return

      // Generate 2048x1024 high-resolution equirectangular world mask
      const maskCanvas = getHighResWorldMask(2048, 1024)

      const activePoints = dots || markers
      globeRef.current = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width,
        height,
        phi: initialPhi,
        theta: initialTheta,
        dark,
        scale,
        diffuse: 1.4,
        mapSamples,
        mapBrightness,
        mapBaseBrightness,
        dotSize,
        baseColor,
        markerColor,
        glowColor,
        markerElevation: 0.05,
        mapTexture: maskCanvas,
        markers: activePoints.map((m) => ({ location: m.location, size: markerSize, id: m.id || "" })),
        arcs: arcs.map((a) => ({ from: a.from, to: a.to })),
        arcColor,
        arcWidth: 0.8,
        arcHeight: 0.25,
        opacity: 0.95,
      })

      function animate() {
        if (!isPausedRef.current && autoRotateRef.current) {
          phiRef.current += speedRef.current
        }
        if (globeRef.current) {
          const currentTheta = Math.max(
            -1.1,
            Math.min(1.1, initialTheta + thetaOffsetRef.current + dragOffset.current.theta)
          )
          globeRef.current.update({
            phi: phiRef.current + phiOffsetRef.current + dragOffset.current.phi,
            theta: currentTheta,
          })
        }
        animationId = requestAnimationFrame(animate)
      }

      animate()
      setTimeout(() => canvas && (canvas.style.opacity = "1"))
    }

    if (canvas.offsetWidth > 0 && canvas.offsetHeight > 0) {
      init()
    }

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const { width: w, height: h } = entry.contentRect
      if (!globeRef.current) {
        if (w > 0 && h > 0) {
          init()
        }
      } else if (w > 0 && h > 0) {
        globeRef.current.update({ width: w, height: h })
      }
    })
    ro.observe(canvas)

    return () => {
      if (animationId) cancelAnimationFrame(animationId)
      ro.disconnect()
      if (globeRef.current) {
        globeRef.current.destroy()
        globeRef.current = null
      }
    }
  }, [initialPhi, initialTheta, dark])

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full select-none overflow-hidden ${className}`}
      style={{ touchAction: "none" }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        style={{
          width: "100%",
          height: "100%",
          cursor: "grab",
          opacity: 0,
          transition: "opacity 1.2s ease",
          touchAction: "none",
        }}
      />

      {/* Place Dots & On-Hover Popout Polaroids (Much Bigger Polaroid Cards) */}
      {showPolaroids &&
        markers.map((m) => {
          const isHovered = hoveredMarkerId === m.id
          const imgSize = polaroidSize || 160
          const padX = 10
          const padTop = 10
          const padBottom = 38
          const cardWidth = imgSize + padX * 2
          const cardHeight = imgSize + padTop + padBottom

          return (
            <div
              key={m.id}
              style={
                {
                  position: "absolute",
                  positionAnchor: `--cobe-${m.id}`,
                  top: "anchor(center)",
                  left: "anchor(center)",
                  translate: "-50% -50%",
                  opacity: `var(--cobe-visible-${m.id}, 0)`,
                  pointerEvents: `var(--cobe-pointer-${m.id}, none)` as any,
                  zIndex: isHovered ? 80 : 20,
                  width: 0,
                  height: 0,
                } as React.CSSProperties
              }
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

              {/* The Polaroid Card (Substantially bigger, rich photo, authentic borders) */}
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
                  boxShadow:
                    "0 25px 60px -10px rgba(0,0,0,0.9), 0 12px 28px -5px rgba(0,0,0,0.6), 0 0 1px rgba(0,0,0,0.5)",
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

export default GlobePolaroids

