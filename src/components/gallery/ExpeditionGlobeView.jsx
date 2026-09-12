import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GlobePolaroids } from '../ui/cobe-globe-polaroids';
import { soundFx } from '../../utils/audioEffects';
import { Sliders, RotateCcw, X, Play, Pause } from 'lucide-react';

// Real geographical coordinates for all 21 expedition albums
const LOCATION_COORDINATES = {
  'bandipur': [11.6664, 76.6291],
  'bharatpur': [27.1767, 77.5219],
  'br-hills': [11.9933, 77.1408],
  'dandeli': [15.2361, 74.6173],
  'dudhwa': [28.4907, 80.6483],
  'kabini': [11.9261, 76.2711],
  'kanakpura': [12.5461, 77.4199],
  'kishanpur': [28.3750, 80.3750],
  'leh': [34.1526, 77.5771],
  'madhyamaheshwar': [30.6372, 79.2227],
  'nagarhole': [12.0314, 76.1207],
  'nilgiris': [11.4102, 76.6950],
  'nubra-valley': [34.6863, 77.5673],
  'pangong-lake': [33.7595, 78.6674],
  'panna': [24.7200, 80.2000],
  'pench': [21.7584, 79.3086],
  'rameshwaram': [9.2876, 79.3129],
  'ranganthittu': [12.4244, 76.6578],
  'rudranath': [30.5256, 79.3197],
  'sattal': [29.3524, 79.5333],
  'tadoba': [20.2409, 79.3039],
};

// Tilt variations for playful polaroid rotation
const ROTATIONS = [-4, 3, -2, 5, -3, 2, -5, 4, -2, 3, -4, 2, -3, 5, -2, 4, -4, 3, -2, 5, -3];

// High-detail 3D Globe defaults
const GLOBE_DEFAULTS = {
  mapSamples: 240000,      // 240,000 fine dots (Ultra-Fine / Dense)
  dotSize: 0.0015,         // 1.5 Micro Dot Size
  mapBrightness: 3.5,      // 3.5 Land Dot Brightness
  mapBaseBrightness: 0.03, // 3% Ambient Ocean Presence
  scale: 3.0,              // 3.0x Default Scale (filling screen centered on India)
  polaroidSize: 170,       // 170px Polaroid Preview
  autoRotate: false,       // Lands focused directly on India without spinning away
  speed: 0.002,
};

function getInitialGlobeSetting(key, fallback) {
  try {
    const saved = localStorage.getItem('expedition_world_globe_v3');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed[key] !== undefined) return parsed[key];
    }
  } catch (e) {}
  return fallback;
}

export default function ExpeditionGlobeView({ albums = [], onSelectAlbum }) {
  // Interactive World Globe Parameters
  const [mapSamples, setMapSamples] = useState(() => getInitialGlobeSetting('mapSamples', GLOBE_DEFAULTS.mapSamples));
  const [dotSize, setDotSize] = useState(() => getInitialGlobeSetting('dotSize', GLOBE_DEFAULTS.dotSize));
  const [mapBrightness, setMapBrightness] = useState(() => getInitialGlobeSetting('mapBrightness', GLOBE_DEFAULTS.mapBrightness));
  const [mapBaseBrightness, setMapBaseBrightness] = useState(() => getInitialGlobeSetting('mapBaseBrightness', GLOBE_DEFAULTS.mapBaseBrightness));
  const [scale, setScale] = useState(() => getInitialGlobeSetting('scale', GLOBE_DEFAULTS.scale));
  const [polaroidSize, setPolaroidSize] = useState(() => getInitialGlobeSetting('polaroidSize', GLOBE_DEFAULTS.polaroidSize));
  const [autoRotate, setAutoRotate] = useState(() => getInitialGlobeSetting('autoRotate', GLOBE_DEFAULTS.autoRotate));
  const [speed, setSpeed] = useState(() => getInitialGlobeSetting('speed', GLOBE_DEFAULTS.speed));
  const [isControlsOpen, setIsControlsOpen] = useState(true);
  const [resetCount, setResetCount] = useState(0);

  // Automatically persist user modifications
  useEffect(() => {
    try {
      localStorage.setItem('expedition_world_globe_v3', JSON.stringify({
        mapSamples,
        dotSize,
        mapBrightness,
        mapBaseBrightness,
        scale,
        polaroidSize,
        autoRotate,
        speed,
      }));
    } catch (e) {}
  }, [mapSamples, dotSize, mapBrightness, mapBaseBrightness, scale, polaroidSize, autoRotate, speed]);

  // Generate all 21 location markers from Firestore albums
  const markers = useMemo(() => {
    if (!albums || albums.length === 0) return [];

    return albums
      .map((album, idx) => {
        const key = String(album.title || album.id)
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .split('-20')[0]
          .split('-')[0];

        // Find best match in coordinates map
        const foundKey = Object.keys(LOCATION_COORDINATES).find(
          (k) => key.includes(k) || k.includes(key)
        );
        const location = foundKey ? LOCATION_COORDINATES[foundKey] : [20.5937 + (idx % 5) * 2, 78.9629 + (idx % 4) * 2];

        return {
          id: `marker-${album.id}`,
          location,
          matchedKey: foundKey || key,
          image: album.coverImage || album.image || album.photos?.[0]?.url || album.cover || '/images/Omkar.jpg',
          caption: `${album.title || 'Expedition'}`,
          rotate: ROTATIONS[idx % ROTATIONS.length],
          albumId: album.id,
          album,
        };
      })
      .filter(Boolean);
  }, [albums]);

  const handleMarkerClick = (marker) => {
    soundFx.playClick();
    if (onSelectAlbum && marker.album) {
      onSelectAlbum(marker.album);
    }
  };

  const handleResetDefaults = () => {
    soundFx.playClick();
    try {
      localStorage.removeItem('expedition_world_globe_v3');
      localStorage.removeItem('expedition_world_globe_v2');
    } catch (e) {}
    setMapSamples(GLOBE_DEFAULTS.mapSamples);
    setDotSize(GLOBE_DEFAULTS.dotSize);
    setMapBrightness(GLOBE_DEFAULTS.mapBrightness);
    setMapBaseBrightness(GLOBE_DEFAULTS.mapBaseBrightness);
    setScale(GLOBE_DEFAULTS.scale);
    setPolaroidSize(GLOBE_DEFAULTS.polaroidSize);
    setAutoRotate(GLOBE_DEFAULTS.autoRotate);
    setSpeed(GLOBE_DEFAULTS.speed);
    setResetCount((c) => c + 1);
  };

  const applyPreset = (type) => {
    soundFx.playClick();
    if (type === 'default') {
      setMapSamples(120000);
      setDotSize(0.0022);
      setMapBrightness(4.0);
      setMapBaseBrightness(0.04);
      setScale(3.0);
      setPolaroidSize(160);
    } else if (type === 'dense') {
      setMapSamples(240000);
      setDotSize(0.0015);
      setMapBrightness(3.5);
      setMapBaseBrightness(0.03);
      setScale(3.0);
      setPolaroidSize(170);
    } else if (type === 'minimal') {
      setMapSamples(60000);
      setDotSize(0.0030);
      setMapBrightness(4.0);
      setMapBaseBrightness(0.03);
      setScale(3.0);
      setPolaroidSize(160);
    }
  };

  return (
    <div className="relative w-full h-screen bg-black text-white flex items-center justify-center overflow-hidden select-none">
      {/* Pure monochrome radial depth vignette */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06)_0%,rgba(0,0,0,1)_74%)]" />

      {/* Interactive 3D World Globe with Scroll Zoom, Drag Rotation, & Hover Polaroids */}
      <div className="absolute inset-0 w-full h-full flex items-center justify-center overflow-hidden z-10">
        <GlobePolaroids
          markers={markers}
          className="w-full h-full"
          scale={scale}
          onScaleChange={setScale}
          mapSamples={mapSamples}
          dotSize={dotSize}
          mapBrightness={mapBrightness}
          mapBaseBrightness={mapBaseBrightness}
          polaroidSize={polaroidSize}
          autoRotate={autoRotate}
          speed={speed}
          initialPhi={3.34}
          initialTheta={0.38}
          resetTrigger={resetCount}
          onMarkerClick={handleMarkerClick}
        />
      </div>

      {/* Floating Real-Time Map Parameter Controls (Docked on Right) */}
      <div className="fixed bottom-6 right-6 md:bottom-8 md:right-8 z-40 pointer-events-auto">
        <AnimatePresence mode="wait">
          {!isControlsOpen ? (
            <motion.button
              key="controls-btn"
              type="button"
              data-cursor="navbar"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              onClick={() => {
                soundFx.playClick();
                setIsControlsOpen(true);
              }}
              className="h-10 px-4 rounded-full bg-black/85 hover:bg-black/95 backdrop-blur-xl border border-white/20 text-white shadow-2xl flex items-center gap-2 transition-all duration-300 hover:scale-105 cursor-pointer font-mono text-xs"
              aria-label="Open Globe Controls"
            >
              <Sliders className="w-3.5 h-3.5 text-white/80" />
              <span className="tracking-tight text-white/90">Globe Settings & Zoom</span>
              <span className="w-1.5 h-1.5 rounded-full bg-white block" />
            </motion.button>
          ) : (
            <motion.div
              key="controls-panel"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="w-[290px] sm:w-[320px] max-h-[82vh] overflow-y-auto bg-black/90 backdrop-blur-2xl border border-white/20 rounded-3xl p-5 shadow-[0_30px_70px_rgba(0,0,0,0.9)] text-white select-none font-mono scrollbar-thin"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3.5">
                <div className="flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5 text-white/90" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-white">Globe Controls</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-cursor="navbar"
                    onClick={handleResetDefaults}
                    title="Reset to defaults"
                    className="text-[10px] text-white/50 hover:text-white transition-colors cursor-pointer border-none bg-transparent flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    data-cursor="navbar"
                    onClick={() => {
                      soundFx.playClick();
                      setIsControlsOpen(false);
                    }}
                    className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer border-none"
                    aria-label="Close Controls"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="mb-4">
                <div className="text-[10px] text-white/50 uppercase tracking-wider mb-1.5">Style Presets</div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyPreset('default')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                      mapSamples === 120000
                        ? 'bg-white text-black border-white shadow-sm'
                        : 'bg-white/5 text-white/70 border-white/15 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    High-Res
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('dense')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                      mapSamples === 240000
                        ? 'bg-white text-black border-white shadow-sm'
                        : 'bg-white/5 text-white/70 border-white/15 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    Ultra-Fine
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('minimal')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                      mapSamples === 60000
                        ? 'bg-white text-black border-white shadow-sm'
                        : 'bg-white/5 text-white/70 border-white/15 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    Minimal
                  </button>
                </div>
              </div>

              {/* Controls List */}
              <div className="space-y-3.5 text-[11px]">
                {/* Globe Scale / Zoom */}
                <div>
                  <div className="flex justify-between items-center mb-1 text-white/80">
                    <span className="font-medium">Globe Scale</span>
                    <span className="text-white font-bold">{scale.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.70}
                    max={3.80}
                    step={0.05}
                    value={scale}
                    onChange={(e) => setScale(Number(e.target.value))}
                    className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                  <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
                    <span>Fit (0.70x)</span>
                    <span className="text-white/60">Scroll wheel to zoom</span>
                    <span>Max (3.80x)</span>
                  </div>
                </div>

                {/* Dot Density */}
                <div>
                  <div className="flex justify-between items-center mb-1 text-white/80">
                    <span className="font-medium">Dot Density</span>
                    <span className="text-white font-bold">{mapSamples.toLocaleString()} pts</span>
                  </div>
                  <input
                    type="range"
                    min={25000}
                    max={260000}
                    step={5000}
                    value={mapSamples}
                    onChange={(e) => setMapSamples(Number(e.target.value))}
                    className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                  <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
                    <span>Sparse (25k)</span>
                    <span>High-Res (120k)</span>
                    <span>Ultra (240k)</span>
                  </div>
                </div>

                {/* Dot Size */}
                <div>
                  <div className="flex justify-between items-center mb-1 text-white/80">
                    <span className="font-medium">Dot Size</span>
                    <span className="text-white font-bold">{(dotSize * 1000).toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.0010}
                    max={0.0055}
                    step={0.0001}
                    value={dotSize}
                    onChange={(e) => setDotSize(Number(e.target.value))}
                    className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                  <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
                    <span>Micro (1.0)</span>
                    <span>Normal (2.5)</span>
                    <span>Bold (5.5)</span>
                  </div>
                </div>

                {/* Land Dot Brightness */}
                <div>
                  <div className="flex justify-between items-center mb-1 text-white/80">
                    <span className="font-medium">Land Brightness</span>
                    <span className="text-white font-bold">{mapBrightness}</span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={8.0}
                    step={0.5}
                    value={mapBrightness}
                    onChange={(e) => setMapBrightness(Number(e.target.value))}
                    className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>

                {/* Ambient Ocean Presence */}
                <div>
                  <div className="flex justify-between items-center mb-1 text-white/80">
                    <span className="font-medium">Ocean Presence</span>
                    <span className="text-white font-bold">{Math.round(mapBaseBrightness * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.0}
                    max={0.15}
                    step={0.01}
                    value={mapBaseBrightness}
                    onChange={(e) => setMapBaseBrightness(Number(e.target.value))}
                    className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>

                {/* Auto-Rotate Toggle */}
                <div>
                  <div className="flex justify-between items-center mb-1.5 text-white/80">
                    <span className="font-medium">Auto-Rotation</span>
                    <span className="text-white font-bold">{autoRotate ? 'Active' : 'Paused'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAutoRotate(false)}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        !autoRotate
                          ? 'bg-white text-black border-white'
                          : 'bg-white/5 text-white/70 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      <Pause className="w-3 h-3" />
                      <span>Drag Rotate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoRotate(true)}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        autoRotate
                          ? 'bg-white text-black border-white'
                          : 'bg-white/5 text-white/70 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      <Play className="w-3 h-3" />
                      <span>Auto Spin</span>
                    </button>
                  </div>
                </div>

                {/* Polaroid Hover Preview Size */}
                <div>
                  <div className="flex justify-between items-center mb-1 text-white/80">
                    <span className="font-medium">Polaroid Card Size</span>
                    <span className="text-white font-bold">{polaroidSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={240}
                    step={5}
                    value={polaroidSize}
                    onChange={(e) => setPolaroidSize(Number(e.target.value))}
                    className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                  <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
                    <span>Compact (100px)</span>
                    <span>Large (160px)</span>
                    <span>Gallery (240px)</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
