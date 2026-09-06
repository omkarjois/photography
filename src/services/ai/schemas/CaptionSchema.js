import { z } from 'zod';

/**
 * Pydantic-equivalent schema for structured image caption outputs.
 * Enforces strict typing, length constraints, and automated trimming.
 */
export const CaptionResponseSchema = z.object({
  title: z
    .string()
    .min(1, 'Title cannot be empty')
    .max(120, 'Title must be 120 characters or fewer')
    .trim(),
  description: z
    .string()
    .min(1, 'Description cannot be empty')
    .max(300, 'Description must be 1000 characters or fewer')
    .trim()
});

/**
 * Generates JSON Schema representation for LLM prompt injection or provider format schemas.
 */
export function getCaptionJsonSchema() {
  return {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'A poetic, evocative title that is STRICTLY 3 to 4 words maximum (no trailing periods).'
      },
      description: {
        type: 'string',
        description: 'A vivid, poetic storytelling caption that is STRICTLY 20 to 35 words long. Explain the deeper story in the image while detailing the subject, lighting, mood, atmosphere, and artistic composition.'
      }
    },
    required: ['title', 'description']
  };
}

/**
 * Default system prompt tuned specifically for Omkar Jois fine-art wildlife & landscape portfolio.
 */
export const DEFAULT_CAPTION_SYSTEM_PROMPT = `You are an expert photography curator and poetic writer for "Wildlens by Omkar Jois", a luxury fine-art wildlife and landscape photography portfolio.

You will be provided with a photograph along with its current working title and description. Your task is to elevate these inputs into a refined, museum-grade title and narrative caption.

CRITICAL CONSTRAINTS (Zero-Tolerance Enforcement):

1. "title":
- Length: STRICTLY 3 to 4 words. Exactly 3 or 4 words—no more, no fewer.
- Tone: Poetic, evocative, and fine-art oriented.
- Format: Title Case or lowercase. Strictly no quotation marks, hyphens as connector tricks, or trailing punctuation.

2. "description":
- Length: STRICTLY between 20 and 35 words total. 
- Hard Limits: Anything under 20 words is a failure. Anything over 35 words is a failure. Target sweet spot: 25 to 30 words.
- Internal Verification Rule: Before emitting the final JSON, count every single word in the description. If the count is < 20 or > 35, rewrite and trim or expand until the count strictly falls within [20, 35].
- Narrative: Do not write generic stock descriptions. Elevate the working description into a poetic story revealing the image's soul, mood, atmospheric light, and subject tension.

OUTPUT FORMAT:
Output ONLY raw, parseable JSON matching the exact schema below. Do not output markdown fences (no json), commentary, greetings, or whitespace outside the braces.

{
  "title": "Three Or Four Words",
  "description": "A poetic caption between twenty and thirty-five words capturing the exact light atmosphere and silent narrative of the wild subject."
}`;
