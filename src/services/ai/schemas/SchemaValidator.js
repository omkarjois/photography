/**
 * Schema Validation and JSON sanitization utility.
 * Equivalent to Pydantic model validation with repair fallbacks.
 */
export class SchemaValidator {
  /**
   * Extracts clean JSON substring from model text (handling markdown code fences and extraneous banter).
   * @param {string} rawText 
   * @returns {string}
   */
  static extractJson(rawText) {
    if (!rawText || typeof rawText !== 'string') {
      throw new Error('LLM output was empty or not a string.');
    }

    let text = rawText.trim();

    // Check for ```json ... ``` or ``` ... ``` code fences
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (codeBlockMatch && codeBlockMatch[1]) {
      return codeBlockMatch[1].trim();
    }

    // Locate the first '{' and the last '}'
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      return text.substring(firstBrace, lastBrace + 1).trim();
    }

    return text;
  }

  /**
   * Normalizes caption objects by unwrapping common model response envelopes and formatting fields.
   * @param {any} obj 
   * @returns {any}
   */
  static normalizeCaptionObject(obj) {
    if (!obj || typeof obj !== 'object') return obj;

    // 1. Unwrap nested model envelopes
    let target = obj;
    const commonEnvelopes = ['image_description', 'result', 'photo', 'caption', 'data', 'response', 'output'];
    for (const env of commonEnvelopes) {
      if (target[env] && typeof target[env] === 'object' && !Array.isArray(target[env])) {
        target = target[env];
        break;
      }
    }

    const normalized = { ...target };

    // 2. Map alternate key names if title or description are missing
    if (!normalized.title) {
      normalized.title = normalized.name || normalized.heading || normalized.caption_title || '';
    }
    if (!normalized.description) {
      normalized.description = normalized.backstory || normalized.caption || normalized.summary || normalized.text || normalized.notes || '';
    }

    // 3. Normalize title: strip quotes, slashes, backticks, and trailing periods
    if (typeof normalized.title === 'string') {
      normalized.title = normalized.title
        .trim()
        .replace(/^[\\"'`]+|[\\"'`.]+$/g, '')
        .trim();
    }

    // 4. Normalize description: if returned as an object (e.g., metadata / notes)
    if (normalized.description && typeof normalized.description === 'object') {
      const descObj = normalized.description;
      if (descObj.notes && typeof descObj.notes === 'string') {
        normalized.description = descObj.notes;
      } else if (descObj.text && typeof descObj.text === 'string') {
        normalized.description = descObj.text;
      } else if (descObj.summary && typeof descObj.summary === 'string') {
        normalized.description = descObj.summary;
      } else {
        // Collect string values from object
        const textParts = Object.values(descObj)
          .filter(val => typeof val === 'string')
          .join('. ');
        normalized.description = textParts || JSON.stringify(descObj);
      }
    }

    if (typeof normalized.description === 'string') {
      normalized.description = normalized.description.trim();
    }

    return normalized;
  }

  /**
   * Validates raw text against a Zod schema.
   * @template T
   * @param {import('zod').ZodType<T>} schema - Zod schema (Pydantic equivalent)
   * @param {string} rawText - Raw output from LLM
   * @returns {T} Validated and typed object
   */
  static parseAndValidate(schema, rawText) {
    const jsonString = this.extractJson(rawText);
    
    let parsedObj;
    try {
      parsedObj = JSON.parse(jsonString);
    } catch (parseErr) {
      throw new Error(`Failed to parse model output as JSON: ${parseErr.message}. Output was: "${rawText.slice(0, 150)}..."`);
    }

    const normalizedObj = this.normalizeCaptionObject(parsedObj);

    const result = schema.safeParse(normalizedObj);
    if (!result.success) {
      const issueMessages = result.error.issues
        .map(issue => `${issue.path.join('.') || 'root'}: ${issue.message}`)
        .join('; ');
      throw new Error(`Model output failed schema validation: ${issueMessages}`);
    }

    return result.data;
  }
}
