/**
 * Standardized Response Envelope for LLM completions.
 */
export class LLMResponse {
  /**
   * @param {Object} options
   * @param {string} options.text - Raw text completion from model
   * @param {string} options.model - Model name used
   * @param {string} options.provider - Provider name (e.g. 'ollama', 'openai-compatible')
   * @param {Object} [options.usage] - Token usage metrics
   * @param {number} [options.durationMs] - Execution duration in ms
   * @param {any} [options.raw] - Underlying provider raw response
   */
  constructor({ text, model, provider, usage = null, durationMs = 0, raw = null }) {
    this.text = text || '';
    this.model = model || '';
    this.provider = provider || '';
    this.usage = usage;
    this.durationMs = durationMs;
    this.raw = raw;
  }

  /**
   * Attempts to parse completion as JSON, stripping markdown code fences if present.
   * @returns {any}
   */
  toJSON() {
    let clean = this.text.trim();
    if (clean.startsWith('```json')) {
      clean = clean.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
    } else if (clean.startsWith('```')) {
      clean = clean.replace(/^```\s*/i, '').replace(/\s*```$/, '');
    }
    return JSON.parse(clean);
  }
}
