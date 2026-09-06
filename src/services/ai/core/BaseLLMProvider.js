/**
 * Abstract Base Class for LLM Providers.
 * Implements Strategy pattern for heterogeneous model backends (Ollama, OpenAI, LM Studio, vLLM, etc.).
 */
export class BaseLLMProvider {
  /**
   * @param {Object} options
   * @param {string} options.endpointUrl - Host URL (e.g. http://localhost:11434 or https://xxxx.ngrok-free.app)
   * @param {string} [options.apiKey] - Optional Bearer token / API key
   * @param {string} [options.defaultModel] - Default model identifier
   */
  constructor(options = {}) {
    if (new.target === BaseLLMProvider) {
      throw new TypeError('Cannot construct BaseLLMProvider instances directly. Must instantiate a concrete subclass.');
    }
    this.endpointUrl = this.normalizeEndpoint(options.endpointUrl || '');
    this.apiKey = options.apiKey || '';
    this.defaultModel = options.defaultModel || '';
  }

  /**
   * Cleans trailing slashes from endpoint URL
   * @param {string} url 
   * @returns {string}
   */
  normalizeEndpoint(url) {
    if (!url) return '';
    return url.trim().replace(/\/+$/, '');
  }

  /**
   * Determines if the endpoint is an ngrok tunnel
   * @returns {boolean}
   */
  isNgrok() {
    return /ngrok(-free)?\.(app|io|dev)/i.test(this.endpointUrl);
  }

  /**
   * Constructs full URL for a given path, automatically adding ?ngrok-skip-browser-warning=true if ngrok tunnel
   * @param {string} path 
   * @returns {string}
   */
  buildUrl(path) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const base = `${this.endpointUrl}${cleanPath}`;
    if (this.isNgrok()) {
      const sep = base.includes('?') ? '&' : '?';
      return `${base}${sep}ngrok-skip-browser-warning=true`;
    }
    return base;
  }

  /**
   * Prepares standard HTTP headers, automatically injecting authorization if present.
   * @param {Record<string, string>} [customHeaders]
   * @param {boolean} [isGet=false] - If true, avoids Content-Type header to keep simple CORS requests simple
   * @returns {Record<string, string>}
   */
  getStandardHeaders(customHeaders = {}, isGet = false) {
    const headers = { ...customHeaders };

    if (!isGet && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    return headers;
  }

  /**
   * Tests connection to the host server.
   * @returns {Promise<{ ok: boolean, message: string, models?: string[] }>}
   */
  async testConnection() {
    throw new Error('Method testConnection() must be implemented by subclass.');
  }

  /**
   * Fetches available models from the host.
   * @returns {Promise<string[]>} List of model names
   */
  async listModels() {
    throw new Error('Method listModels() must be implemented by subclass.');
  }

  /**
   * Generates vision completion.
   * @param {Object} params
   * @param {string} [params.model] - Target model override
   * @param {string} params.prompt - Main user prompt
   * @param {string} [params.systemPrompt] - System instructions
   * @param {string[]} params.base64Images - Array of raw base64 image strings (without data: uri prefix)
   * @param {boolean|string} [params.format] - Output format constraint (e.g. 'json')
   * @param {AbortSignal} [params.signal] - Cancellation signal
   * @returns {Promise<import('./LLMResponse').LLMResponse>}
   */
  async generateVisionCompletion(params) {
    throw new Error('Method generateVisionCompletion() must be implemented by subclass.');
  }
}
