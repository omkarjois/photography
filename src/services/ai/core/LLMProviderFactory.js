import { OllamaProvider } from '../providers/OllamaProvider';
import { OpenAICompatibleProvider } from '../providers/OpenAICompatibleProvider';

/**
 * Factory for instantiating LLM Providers based on configuration type.
 */
export class LLMProviderFactory {
  static registry = new Map([
    ['ollama', OllamaProvider],
    ['openai-compatible', OpenAICompatibleProvider]
  ]);

  /**
   * Registers a new provider class at runtime.
   * @param {string} type 
   * @param {typeof import('./BaseLLMProvider').BaseLLMProvider} providerClass 
   */
  static registerProvider(type, providerClass) {
    this.registry.set(type.toLowerCase(), providerClass);
  }

  /**
   * Creates an instance of a registered provider.
   * @param {Object} config
   * @param {string} [config.type='ollama'] - 'ollama' | 'openai-compatible'
   * @param {string} config.endpointUrl
   * @param {string} [config.apiKey]
   * @param {string} [config.defaultModel]
   * @returns {import('./BaseLLMProvider').BaseLLMProvider}
   */
  static create(config = {}) {
    const type = (config.type || 'ollama').toLowerCase();
    const ProviderClass = this.registry.get(type);

    if (!ProviderClass) {
      const supported = Array.from(this.registry.keys()).join(', ');
      throw new Error(`Unsupported LLM provider type "${type}". Supported providers: ${supported}`);
    }

    return new ProviderClass(config);
  }
}
