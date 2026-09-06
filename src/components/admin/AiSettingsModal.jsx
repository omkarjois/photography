import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, 
  Server, 
  Check, 
  X, 
  RefreshCw, 
  AlertCircle, 
  Key, 
  Globe, 
  RotateCcw,
  Sliders,
  HelpCircle
} from 'lucide-react';
import { 
  getAiConfig, 
  saveAiConfig, 
  testAiConnection, 
  DEFAULT_CAPTION_SYSTEM_PROMPT 
} from '../../services/ai';
import { soundFx } from '../../utils/audioEffects';

export default function AiSettingsModal({ isOpen, onClose, onConfigSaved }) {
  const [provider, setProvider] = useState('ollama');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [narrativeGuidelines, setNarrativeGuidelines] = useState('');

  // Host testing & model discovery state
  const [isTesting, setIsTesting] = useState(false);
  const [testStatus, setTestStatus] = useState(null); // { ok: boolean, message: string }
  const [discoveredModels, setDiscoveredModels] = useState([]);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Sync state on modal open
  useEffect(() => {
    if (isOpen) {
      const config = getAiConfig();
      setProvider(config.provider || 'ollama');
      setEndpointUrl(config.endpointUrl || 'http://localhost:11434');
      setModel(config.model || 'ministral-3:14b');
      setApiKey(config.apiKey || '');
      setSystemPrompt(config.systemPrompt || DEFAULT_CAPTION_SYSTEM_PROMPT);
      setNarrativeGuidelines(config.narrativeGuidelines || '');
      setTestStatus(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestAndDiscover = async () => {
    setIsTesting(true);
    setTestStatus(null);
    soundFx.playClick();

    try {
      const res = await testAiConnection({
        provider,
        endpointUrl,
        apiKey,
        model
      });

      setTestStatus({ ok: true, message: res.message });
      if (res.models && res.models.length > 0) {
        setDiscoveredModels(res.models);
        // If current model isn't in discovered list, optionally keep or select first
        if (!res.models.includes(model)) {
          setModel(res.models[0]);
        }
      }
    } catch (err) {
      setTestStatus({ ok: false, message: err.message });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = () => {
    soundFx.playClick();
    const newConfig = {
      provider,
      endpointUrl,
      model,
      apiKey,
      systemPrompt,
      narrativeGuidelines
    };

    saveAiConfig(newConfig);
    if (onConfigSaved) {
      onConfigSaved(newConfig);
    }
    onClose();
  };

  const setPresetEndpoint = (url, prov, defaultMod) => {
    soundFx.playClick();
    setEndpointUrl(url);
    if (prov) setProvider(prov);
    if (defaultMod) setModel(defaultMod);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-md"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          className="relative w-full max-w-2xl bg-[#0e0e0e] border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-white"
        >
          {/* Header */}
          <div className="px-6 py-5 border-b border-white/[0.08] flex items-center justify-between bg-white/[0.02]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shadow-inner">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-medium tracking-tight lowercase">ai captioning settings</h3>
                <p className="text-xs text-white/40 font-light">
                  configure local or ngrok llama/vision host & prompt guidelines
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/50 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Body */}
          <div className="p-6 overflow-y-auto space-y-5 text-xs font-light">
            {/* Host Provider Selection */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/50 mb-2">
                host service type
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setProvider('ollama');
                    if (endpointUrl.includes(':1234')) setEndpointUrl('http://localhost:11434');
                  }}
                  className={`p-3 rounded-2xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                    provider === 'ollama'
                      ? 'bg-amber-500/10 border-amber-500/30 text-white'
                      : 'bg-white/[0.02] border-white/5 text-white/60 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs lowercase">ollama</span>
                    {provider === 'ollama' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                  <span className="text-[10px] text-white/40">
                    native json & tags support (default port 11434)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setProvider('openai-compatible');
                    if (endpointUrl.includes(':11434')) setEndpointUrl('http://localhost:1234');
                  }}
                  className={`p-3 rounded-2xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                    provider === 'openai-compatible'
                      ? 'bg-amber-500/10 border-amber-500/30 text-white'
                      : 'bg-white/[0.02] border-white/5 text-white/60 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs lowercase">openai-compatible</span>
                    {provider === 'openai-compatible' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                  <span className="text-[10px] text-white/40">
                    lm studio, vllm, localai, or cloud endpoints
                  </span>
                </button>
              </div>
            </div>

            {/* Host URL / Tunnel */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" /> host endpoint url (localhost or ngrok)
                </label>
                <div className="flex items-center gap-1.5 text-[10px]">
                  <span className="text-white/30">presets:</span>
                  <button
                    type="button"
                    onClick={() => setPresetEndpoint('http://localhost:11434', 'ollama', 'llama3.2-vision:11b')}
                    className="px-2 py-0.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-white/70 hover:text-white transition-colors"
                  >
                    ollama localhost
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetEndpoint('http://localhost:1234', 'openai-compatible', 'local-model')}
                    className="px-2 py-0.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-white/70 hover:text-white transition-colors"
                  >
                    lm studio
                  </button>
                </div>
              </div>

              <input
                type="text"
                placeholder="e.g. http://localhost:11434 or https://xxxx.ngrok-free.app"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/20 outline-none border border-white/5 focus:border-amber-500/30 transition-all font-mono"
              />
              {endpointUrl.includes('ngrok') && (
                <p className="mt-1 text-[10px] text-emerald-400/80 flex items-center gap-1">
                  <Check className="w-3 h-3" /> ngrok tunnel detected: bypass headers will be injected automatically
                </p>
              )}
            </div>

            {/* Model Selection & Discovery */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5" /> model identifier
                </label>
                <button
                  type="button"
                  disabled={isTesting || !endpointUrl}
                  onClick={handleTestAndDiscover}
                  className="text-[11px] text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  {isTesting ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>testing host...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-3 h-3" />
                      <span>test & discover models</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex gap-2">
                {discoveredModels.length > 0 ? (
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="flex-1 bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white outline-none border border-white/5 focus:border-amber-500/30 transition-all font-mono"
                  >
                    {discoveredModels.map((m) => (
                      <option key={m} value={m} className="bg-neutral-900 text-white">
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. ministral-3:14b, llama3.2-vision:11b, or qwen2.5-vl"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="flex-1 bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/20 outline-none border border-white/5 focus:border-amber-500/30 transition-all font-mono"
                  />
                )}
              </div>

              {/* Ping / Connection status indicator */}
              {testStatus && (
                <div
                  className={`mt-2 p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    testStatus.ok
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                  }`}
                >
                  {testStatus.ok ? (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{testStatus.message}</span>
                </div>
              )}
            </div>

            {/* Optional Bearer / API Key */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/50 mb-1.5 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5" /> optional authorization token / api key
              </label>
              <input
                type="password"
                placeholder="Leave blank for local Ollama without auth"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2 text-xs text-white placeholder-white/20 outline-none border border-white/5 focus:border-amber-500/30 transition-all font-mono"
              />
            </div>

            {/* Story & Narrative Directives (Optional) */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/50 mb-1.5">
                default narrative guidelines & style directives
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Focus on fine art wildlife composition, gentle dramatic lighting, solitude, and conservation essence."
                value={narrativeGuidelines}
                onChange={(e) => setNarrativeGuidelines(e.target.value)}
                className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/20 outline-none border border-white/5 focus:border-amber-500/30 transition-all resize-y"
              />
              <p className="mt-1 text-[10px] text-white/40">
                These guidelines guide the model when composing titles and descriptions across your portfolio.
              </p>
            </div>

            {/* Collapsible Advanced System Prompt */}
            <div className="pt-2 border-t border-white/5">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="text-[11px] text-white/50 hover:text-white/80 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>{showAdvanced ? 'hide advanced system prompt' : 'customize system prompt'}</span>
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-white/40">system instructions</span>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setSystemPrompt(DEFAULT_CAPTION_SYSTEM_PROMPT);
                      }}
                      className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>reset to default</span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    className="w-full bg-white/[0.03] focus:bg-white/[0.06] rounded-xl p-3 text-[11px] font-mono text-white/80 outline-none border border-white/5 resize-y"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-white/[0.08] bg-white/[0.02] flex items-center justify-between">
            <div className="flex items-center gap-2 text-[11px] text-white/40">
              <HelpCircle className="w-3.5 h-3.5 text-amber-400/60" />
              <span>ollama must run with <code className="text-white/70 font-mono">OLLAMA_ORIGINS="*"</code></span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onClose();
                }}
                className="px-4 py-2 rounded-xl text-xs text-white/60 hover:text-white hover:bg-white/5 transition-all cursor-pointer lowercase"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black shadow-lg shadow-amber-500/20 transition-all cursor-pointer lowercase flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>save settings</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
