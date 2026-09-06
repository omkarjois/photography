import { BaseAgent } from './BaseAgent';
import { CaptionResponseSchema, DEFAULT_CAPTION_SYSTEM_PROMPT } from '../schemas/CaptionSchema';
import { SchemaValidator } from '../schemas/SchemaValidator';

/**
 * Agent specialized in multimodal vision analysis and structured caption generation.
 * Handles downscaling, context composition (system prompt + narrative story guidelines),
 * and Pydantic-equivalent Zod validation.
 */
export class ImageCaptionAgent extends BaseAgent {
  constructor(options = {}) {
    super({
      name: 'ImageCaptionAgent',
      provider: options.provider
    });
    this.defaultSystemPrompt = options.systemPrompt || DEFAULT_CAPTION_SYSTEM_PROMPT;
  }

  /**
   * Loads and resizes an image (URL, File, or Data URI) to a downscaled Base64 string.
   * Constraining to maxDimension (default 1024px) drastically cuts inference latency & bandwidth.
   * @param {string|File|Blob} imageSource
   * @param {number} [maxDimension=1024]
   * @returns {Promise<string>} Raw base64 string without data: prefix
   */
  /**
   * Helper to convert a Blob to base64 string
   */
  async _blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = reader.result;
        if (typeof res === 'string') {
          resolve(res.split(',')[1] || res);
        } else {
          reject(new Error('Failed to convert blob to base64 string.'));
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Internal helper to load an image element and draw to canvas for downscaling.
   */
  async _loadImageViaCanvas(srcUrl, maxDimension = 1024, useAnonymous = true) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (useAnonymous) {
        img.crossOrigin = 'anonymous';
      }

      img.onload = () => {
        try {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          if (width > height && width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Failed to obtain canvas 2D rendering context.');
          }

          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          const base64Only = dataUrl.split(',')[1];
          resolve(base64Only);
        } catch (err) {
          reject(err);
        }
      };

      img.onerror = (e) => {
        reject(new Error(`Failed to load image from source: ${srcUrl}`));
      };

      img.src = srcUrl;
    });
  }

  /**
   * Loads and resizes an image (URL, File, or Data URI) to a downscaled Base64 string.
   * Constraining to maxDimension (default 1024px) drastically cuts inference latency & bandwidth.
   * Handles CORS on Firebase Storage & external URLs via wsrv.nl proxy and fetch blob fallbacks.
   * @param {string|File|Blob} imageSource
   * @param {number} [maxDimension=1024]
   * @returns {Promise<string>} Raw base64 string without data: prefix
   */
  async prepareBase64Image(imageSource, maxDimension = 1024) {
    if (!imageSource) {
      throw new Error('Image source is missing or empty.');
    }

    // 1. If already raw base64 string (no protocol, not file)
    if (typeof imageSource === 'string' && !imageSource.startsWith('http') && !imageSource.startsWith('data:') && !imageSource.startsWith('blob:')) {
      return imageSource;
    }

    // 2. If already data URL
    if (typeof imageSource === 'string' && imageSource.startsWith('data:')) {
      try {
        return await this._loadImageViaCanvas(imageSource, maxDimension, false);
      } catch {
        return imageSource.split(',')[1] || imageSource;
      }
    }

    // 3. If File or Blob object
    if (imageSource instanceof File || imageSource instanceof Blob) {
      try {
        const objectUrl = URL.createObjectURL(imageSource);
        try {
          const b64 = await this._loadImageViaCanvas(objectUrl, maxDimension, false);
          return b64;
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      } catch {
        return await this._blobToBase64(imageSource);
      }
    }

    // 4. If HTTP / HTTPS URL
    if (typeof imageSource === 'string' && imageSource.startsWith('http')) {
      // For Firebase Storage or external URLs, use wsrv.nl high-speed CORS proxy to guarantee canvas export
      const isFirebase = imageSource.includes('firebasestorage.googleapis.com');
      const proxiedUrl = `https://wsrv.nl/?url=${encodeURIComponent(imageSource)}&w=${maxDimension}&output=jpg&q=85`;

      // If Firebase, attempt CORS-friendly proxy first
      if (isFirebase) {
        try {
          return await this._loadImageViaCanvas(proxiedUrl, maxDimension, true);
        } catch (proxyErr) {
          console.warn('Firebase image proxy via wsrv.nl failed, falling back to direct load/fetch:', proxyErr.message);
        }
      }

      // Try direct canvas load with anonymous CORS
      try {
        return await this._loadImageViaCanvas(imageSource, maxDimension, true);
      } catch (directErr) {
        console.warn('Direct image canvas load failed, attempting proxy/fetch fallback:', directErr.message);
      }

      // If not Firebase and direct failed, try wsrv.nl proxy
      if (!isFirebase) {
        try {
          return await this._loadImageViaCanvas(proxiedUrl, maxDimension, true);
        } catch (proxyErr) {
          console.warn('Secondary wsrv.nl proxy load failed:', proxyErr.message);
        }
      }

      // Final fallback: fetch as Blob, then convert to base64
      try {
        const resp = await fetch(imageSource, { mode: 'cors' });
        if (resp.ok) {
          const blob = await resp.blob();
          return await this._blobToBase64(blob);
        }
      } catch (fetchErr) {
        console.warn('Direct fetch failed, trying proxied fetch:', fetchErr.message);
      }

      try {
        const respProxy = await fetch(proxiedUrl);
        if (respProxy.ok) {
          const blob = await respProxy.blob();
          return await this._blobToBase64(blob);
        }
      } catch (proxyFetchErr) {
        throw new Error(`Failed to load and prepare image for AI vision: ${proxyFetchErr.message}`);
      }
    }

    throw new Error('Unsupported image format or failed to load image into memory.');
  }

  /**
   * Executes the caption generation workflow.
   * @param {Object} params
   * @param {string|File|Blob} params.image - Image source
   * @param {string} [params.currentTitle] - Existing or draft photo title/caption
   * @param {string} [params.currentDescription] - Existing or draft backstory / camera notes
   * @param {string} [params.narrativeGuidelines] - Optional story/narrative context (e.g., location, lighting, camera notes)
   * @param {string} [params.systemPrompt] - Optional override for system prompt
   * @param {string} [params.model] - Optional override for target model
   * @param {AbortSignal} [params.signal] - Cancellation signal
   * @returns {Promise<{ title: string, description: string, durationMs: number, model: string }>}
   */
  async run({
    image,
    currentTitle = '',
    currentDescription = '',
    narrativeGuidelines = '',
    systemPrompt = '',
    model = '',
    signal,
    onStageChange
  }) {
    if (!this.provider) {
      throw new Error('No LLM Provider configured for ImageCaptionAgent.');
    }

    const targetModel = model || this.provider.defaultModel || 'vision model';

    // 1. Prepare lightweight Base64 representation
    onStageChange?.('preparing_image', 'optimizing & encoding image to base64...');
    const base64Image = await this.prepareBase64Image(image);

    // 2. Compose User Prompt with optional existing inputs & Narrative Story Guidelines
    onStageChange?.('composing_prompt', 'crafting narrative guidelines & prompt context...');
    let userPrompt = 'Analyze this photograph and generate a structured poetic title (STRICTLY 3 to 4 words maximum) and storytelling description (STRICTLY 20 to 35 words long).';

    const contextSections = [];

    if (currentTitle && currentTitle.trim()) {
      const cleanTitle = currentTitle.trim();
      // Ignore generic placeholder names like "photo #1", "untitled"
      if (!/^photo\s*#?\d*$/i.test(cleanTitle) && cleanTitle.toLowerCase() !== 'untitled') {
        contextSections.push(`Existing / Draft Title: "${cleanTitle}"`);
      }
    }

    if (currentDescription && currentDescription.trim()) {
      contextSections.push(`Existing / Draft Description & Notes:\n"""\n${currentDescription.trim()}\n"""`);
    }

    if (narrativeGuidelines && narrativeGuidelines.trim()) {
      contextSections.push(`Photographer's Narrative Context & Guidelines:\n"""\n${narrativeGuidelines.trim()}\n"""`);
    }

    if (contextSections.length > 0) {
      userPrompt += `\n\nContext & Inputs Provided by Photographer:\n${contextSections.join('\n\n')}\n\nPlease take the existing title, draft notes, and narrative guidelines into account to polish, enrich, or complete the title and description while keeping the style cohesive.`;
    }

    userPrompt += '\n\nRemember to return STRICTLY valid JSON with "title" (3-4 words maximum) and "description" (20-35 words long), without markdown formatting or conversational text.';

    const activeSystemPrompt = systemPrompt || this.defaultSystemPrompt;

    // 3. Request vision completion from the active provider
    onStageChange?.('model_inference', `analyzing visual composition with ${targetModel}...`);
    const response = await this.provider.generateVisionCompletion({
      model: targetModel,
      prompt: userPrompt,
      systemPrompt: activeSystemPrompt,
      base64Images: [base64Image],
      format: 'json',
      signal
    });

    // 4. Validate output with Zod schema (Pydantic equivalent)
    onStageChange?.('validating', 'parsing & validating structured title & description...');
    const validatedData = SchemaValidator.parseAndValidate(CaptionResponseSchema, response.text);

    onStageChange?.('complete', 'caption generated successfully!');

    return {
      title: validatedData.title,
      description: validatedData.description,
      durationMs: response.durationMs,
      model: response.model,
      rawResponse: response.text
    };
  }
}
