import { BaseLLMProvider } from '../core/BaseLLMProvider';
import { LLMResponse } from '../core/LLMResponse';

/**
 * Concrete provider for Ollama (local or exposed via ngrok/tunnel).
 * Utilizes Ollama's native /api/generate and /api/tags endpoints with native JSON formatting.
 */
export class OllamaProvider extends BaseLLMProvider {
  constructor(options = {}) {
    super(options);
    this.name = 'ollama';
  }

  /**
   * Health check against Ollama /api/tags
   */
  async testConnection() {
    if (!this.endpointUrl) {
      throw new Error('Ollama endpoint URL is missing.');
    }

    const startTime = performance.now();
    try {
      const response = await fetch(this.buildUrl('/api/tags'), {
        method: 'GET',
        headers: this.getStandardHeaders({}, true),
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) {
        throw new Error(`Ollama returned status ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const models = (data.models || []).map(m => m.name || m.model);
      const pingMs = Math.round(performance.now() - startTime);

      return {
        ok: true,
        message: `Connected to Ollama (${pingMs}ms)`,
        models
      };
    } catch (err) {
      const isCors = err.name === 'TypeError' && err.message.includes('fetch');
      const hint = isCors 
        ? ' (Possible CORS issue: ensure Ollama is run with OLLAMA_ORIGINS="*")'
        : '';
      throw new Error(`Failed to reach Ollama at ${this.endpointUrl}: ${err.message}${hint}`);
    }
  }

  /**
   * Discovers installed models in Ollama
   */
  async listModels() {
    const res = await this.testConnection();
    return res.models || [];
  }

  /**
   * Generates vision completion using Ollama /api/generate
   */
  async generateVisionCompletion({
    model,
    prompt,
    systemPrompt = '',
    base64Images = [],
    format = 'json',
    signal
  }) {
    const targetModel = model || this.defaultModel;
    if (!targetModel) {
      throw new Error('No model specified for Ollama vision completion.');
    }

    const payload = {
      model: targetModel,
      prompt: prompt,
      stream: false,
      images: base64Images
    };

    if (systemPrompt) {
      payload.system = systemPrompt;
    }

    if (format === 'json') {
      payload.format = 'json';
    }

    const startTime = performance.now();
    const response = await fetch(this.buildUrl('/api/generate'), {
      method: 'POST',
      headers: this.getStandardHeaders(),
      body: JSON.stringify(payload),
      signal
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`Ollama generation failed [${response.status}]: ${errorText || response.statusText}`);
    }

    const data = await response.json();
    const durationMs = Math.round(performance.now() - startTime);

    return new LLMResponse({
      text: data.response || '',
      model: targetModel,
      provider: this.name,
      usage: {
        totalDuration: data.total_duration,
        promptTokens: data.prompt_eval_count,
        completionTokens: data.eval_count
      },
      durationMs,
      raw: data
    });
  }
}
