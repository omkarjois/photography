import { LLMProviderFactory } from './core/LLMProviderFactory';
import { ImageCaptionAgent } from './agents/ImageCaptionAgent';
import { DEFAULT_CAPTION_SYSTEM_PROMPT, CaptionResponseSchema } from './schemas/CaptionSchema';

const STORAGE_KEYS = {
  PROVIDER: 'wildlens_ai_provider',
  ENDPOINT: 'wildlens_ai_endpoint',
  MODEL: 'wildlens_ai_model',
  API_KEY: 'wildlens_ai_api_key',
  SYSTEM_PROMPT: 'wildlens_ai_system_prompt',
  NARRATIVE_GUIDELINES: 'wildlens_ai_story_guidelines'
};

const DEFAULT_CONFIG = {
  provider: 'ollama',
  endpointUrl: 'http://localhost:11434',
  model: 'ministral-3:14b',
  apiKey: '',
  systemPrompt: DEFAULT_CAPTION_SYSTEM_PROMPT,
  narrativeGuidelines: ''
};

/**
 * Retrieves the current AI configuration from localStorage.
 */
export function getAiConfig() {
  try {
    let savedModel = localStorage.getItem(STORAGE_KEYS.MODEL);
    // Auto-migrate from uninstalled default llama3.2-vision to ministral-3:14b
    if (!savedModel || savedModel === 'llama3.2-vision:11b') {
      savedModel = DEFAULT_CONFIG.model;
    }

    let savedPrompt = localStorage.getItem(STORAGE_KEYS.SYSTEM_PROMPT);
    // Auto-upgrade if empty or using previous prompt without baseline elevation wording
    if (!savedPrompt || savedPrompt.includes('3-6 word') || !savedPrompt.includes('elevate these inputs')) {
      savedPrompt = DEFAULT_CONFIG.systemPrompt;
    }

    return {
      provider: localStorage.getItem(STORAGE_KEYS.PROVIDER) || DEFAULT_CONFIG.provider,
      endpointUrl: localStorage.getItem(STORAGE_KEYS.ENDPOINT) || DEFAULT_CONFIG.endpointUrl,
      model: savedModel,
      apiKey: localStorage.getItem(STORAGE_KEYS.API_KEY) || DEFAULT_CONFIG.apiKey,
      systemPrompt: savedPrompt,
      narrativeGuidelines: localStorage.getItem(STORAGE_KEYS.NARRATIVE_GUIDELINES) || DEFAULT_CONFIG.narrativeGuidelines
    };
  } catch (e) {
    return { ...DEFAULT_CONFIG };
  }
}

/**
 * Persists updated AI configuration to localStorage.
 * @param {Partial<typeof DEFAULT_CONFIG>} newConfig
 */
export function saveAiConfig(newConfig) {
  try {
    if (newConfig.provider !== undefined) localStorage.setItem(STORAGE_KEYS.PROVIDER, newConfig.provider);
    if (newConfig.endpointUrl !== undefined) localStorage.setItem(STORAGE_KEYS.ENDPOINT, newConfig.endpointUrl);
    if (newConfig.model !== undefined) localStorage.setItem(STORAGE_KEYS.MODEL, newConfig.model);
    if (newConfig.apiKey !== undefined) localStorage.setItem(STORAGE_KEYS.API_KEY, newConfig.apiKey);
    if (newConfig.systemPrompt !== undefined) localStorage.setItem(STORAGE_KEYS.SYSTEM_PROMPT, newConfig.systemPrompt);
    if (newConfig.narrativeGuidelines !== undefined) localStorage.setItem(STORAGE_KEYS.NARRATIVE_GUIDELINES, newConfig.narrativeGuidelines);
  } catch (e) {
    console.warn('Failed to save AI configuration to localStorage:', e);
  }
}

/**
 * Creates an instance of the configured provider.
 */
export function getAiProvider(configOverride = {}) {
  const config = { ...getAiConfig(), ...configOverride };
  return LLMProviderFactory.create({
    type: config.provider,
    endpointUrl: config.endpointUrl,
    apiKey: config.apiKey,
    defaultModel: config.model
  });
}

/**
 * Tests the host connection and discovers available models.
 */
export async function testAiConnection(configOverride = {}) {
  const provider = getAiProvider(configOverride);
  return await provider.testConnection();
}

/**
 * High-level function to caption a photo using ImageCaptionAgent.
 * @param {Object} params
 * @param {string|File|Blob} params.image - Image source
 * @param {string} [params.currentTitle] - Existing or draft photo title/caption
 * @param {string} [params.currentDescription] - Existing or draft backstory / camera notes
 * @param {string} [params.narrativeGuidelines] - Optional story guidance
 * @param {Object} [params.configOverride] - Optional AI config overrides
 * @param {AbortSignal} [params.signal] - Optional cancellation signal
 * @param {(stage: string, detail: string) => void} [params.onStageChange] - Callback for granular stage progress
 * @returns {Promise<{ title: string, description: string, durationMs: number, model: string }>}
 */
export async function captionImage({
  image,
  currentTitle = '',
  currentDescription = '',
  narrativeGuidelines = '',
  configOverride = {},
  signal,
  onStageChange
}) {
  const config = { ...getAiConfig(), ...configOverride };
  const provider = getAiProvider(config);

  const combinedGuidelines = [
    config.narrativeGuidelines,
    narrativeGuidelines
  ].filter(Boolean).join('\n\n');

  const agent = new ImageCaptionAgent({
    provider,
    systemPrompt: config.systemPrompt
  });

  return await agent.run({
    image,
    currentTitle,
    currentDescription,
    narrativeGuidelines: combinedGuidelines,
    model: config.model,
    signal,
    onStageChange
  });
}

// Re-export core abstractions for future agent implementations
export {
  LLMProviderFactory,
  ImageCaptionAgent,
  CaptionResponseSchema,
  DEFAULT_CAPTION_SYSTEM_PROMPT
};
