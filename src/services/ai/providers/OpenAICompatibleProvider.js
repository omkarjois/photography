import { BaseLLMProvider } from '../core/BaseLLMProvider';
import { LLMResponse } from '../core/LLMResponse';

/**
 * Concrete provider for OpenAI-compatible APIs (LM Studio, vLLM, LocalAI, OpenAI, Groq, etc.).
 * Standardizes endpoints around /v1/models and /v1/chat/completions.
 */
export class OpenAICompatibleProvider extends BaseLLMProvider {
  constructor(options = {}) {
    super(options);
    this.name = 'openai-compatible';
  }

  /**
   * Helper to ensure /v1 base path
   */
  getV1BaseUrl() {
    if (this.endpointUrl.endsWith('/v1')) {
      return this.endpointUrl;
    }
    return `${this.endpointUrl}/v1`;
  }

  /**
   * Builds /v1 endpoint URL with ngrok query parameter if applicable
   */
  buildV1Url(path) {
    const v1 = this.getV1BaseUrl();
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const base = `${v1}${cleanPath}`;
    if (this.isNgrok()) {
      const sep = base.includes('?') ? '&' : '?';
      return `${base}${sep}ngrok-skip-browser-warning=true`;
    }
    return base;
  }

  /**
   * Health check and model list against /v1/models
   */
  async testConnection() {
    if (!this.endpointUrl) {
      throw new Error('Endpoint URL is missing.');
    }

    const startTime = performance.now();
    try {
      const response = await fetch(this.buildV1Url('/models'), {
        method: 'GET',
        headers: this.getStandardHeaders({}, true),
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) {
        throw new Error(`Host returned status ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const models = (data.data || []).map(m => m.id || m.name);
      const pingMs = Math.round(performance.now() - startTime);

      return {
        ok: true,
        message: `Connected to OpenAI-compatible server (${pingMs}ms)`,
        models
      };
    } catch (err) {
      throw new Error(`Failed to reach server at ${this.endpointUrl}: ${err.message}`);
    }
  }

  async listModels() {
    const res = await this.testConnection();
    return res.models || [];
  }

  /**
   * Generates vision completion using /v1/chat/completions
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
      throw new Error('No model specified for OpenAI-compatible vision completion.');
    }

    const messages = [];

    if (systemPrompt) {
      messages.push({
        role: 'system',
        content: systemPrompt
      });
    }

    // Build multimodal user content payload
    const userContent = [{ type: 'text', text: prompt }];

    base64Images.forEach((img) => {
      const dataUri = img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`;
      userContent.push({
        type: 'image_url',
        image_url: {
          url: dataUri
        }
      });
    });

    messages.push({
      role: 'user',
      content: userContent
    });

    const payload = {
      model: targetModel,
      messages: messages,
      stream: false
    };

    if (format === 'json') {
      payload.response_format = { type: 'json_object' };
    }

    const startTime = performance.now();
    const response = await fetch(this.buildV1Url('/chat/completions'), {
      method: 'POST',
      headers: this.getStandardHeaders(),
      body: JSON.stringify(payload),
      signal
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`Chat completion failed [${response.status}]: ${errorText || response.statusText}`);
    }

    const data = await response.json();
    const durationMs = Math.round(performance.now() - startTime);
    const messageContent = data.choices?.[0]?.message?.content || '';

    return new LLMResponse({
      text: messageContent,
      model: targetModel,
      provider: this.name,
      usage: data.usage || null,
      durationMs,
      raw: data
    });
  }
}
