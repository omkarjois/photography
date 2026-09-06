/**
 * Abstract Base Class for Agentic Tasks.
 * Provides extensible foundation for multi-step reasoning, schema validation, and telemetry.
 */
export class BaseAgent {
  /**
   * @param {Object} options
   * @param {string} options.name - Agent name identifier
   * @param {import('../core/BaseLLMProvider').BaseLLMProvider} options.provider - Concrete LLM provider
   */
  constructor({ name, provider }) {
    if (new.target === BaseAgent) {
      throw new TypeError('Cannot construct BaseAgent instances directly.');
    }
    this.name = name;
    this.provider = provider;
  }

  /**
   * Abstract task execution method.
   * @param {any} input 
   * @param {Object} [options]
   * @returns {Promise<any>}
   */
  async run(input, options = {}) {
    throw new Error('Method run() must be implemented by concrete agent subclass.');
  }
}
