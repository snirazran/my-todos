import Anthropic from '@anthropic-ai/sdk';
import {
  SMART_TAG_SCHEMA,
  SMART_TAG_SYSTEM,
  parseSmartTagAnswer,
  type SmartTagAnswer,
} from './smartTags';

export const SMART_TAG_MODEL = process.env.TAGS_AI_MODEL || 'claude-haiku-5-5';
export const replyTokens = (goals: number) => 2000 + goals * 90;

export function requestSmartTags(content: string, goals: number) {
  return new Anthropic({ maxRetries: 0, timeout: 20_000 }).messages.create({
    model: SMART_TAG_MODEL,
    max_tokens: replyTokens(goals),
    system: SMART_TAG_SYSTEM,
    output_config: {
      effort: 'medium',
      format: { type: 'json_schema', schema: SMART_TAG_SCHEMA },
    },
    messages: [{ role: 'user', content }],
  });
}

export function readSmartTags(message: Anthropic.Message): SmartTagAnswer | null {
  if (message.stop_reason !== 'end_turn') return null;
  let raw = '';
  for (const block of message.content) if (block.type === 'text') raw += block.text;
  return parseSmartTagAnswer(raw);
}
