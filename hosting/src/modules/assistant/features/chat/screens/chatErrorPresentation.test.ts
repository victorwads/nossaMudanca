import { expect, it } from 'vitest';
import pt from '../i18n/pt';
import { ChatProviderError, ChatProvidersError } from '../models/chatProvider';
import { presentChatError } from './chatErrorPresentation';

const labels = {
  'gemini-nano-local': 'Nano',
  'google-ai-studio': 'AI Studio',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
};
const nano = {
  provider: 'gemini-nano-local',
  error: new ChatProviderError('requires-tools', 'flag off'),
} as const;

it('describes only the final cloud failure in Auto, never the local flag', () => {
  const cloud = { provider: 'google-ai-studio', error: new Error('transport') } as const;
  const shown = presentChatError(
    new ChatProvidersError([nano, cloud]),
    false,
    pt.errors,
    labels,
    'auto',
  );
  expect(shown).toEqual({ text: pt.errors.cloudFailed('AI Studio') });
});

it('mentions the tool flag only with explicit Nano', () => {
  const error = new ChatProvidersError([nano]);
  expect(presentChatError(error, false, pt.errors, labels, 'gemini-nano-local').text).toContain(
    'chrome://flags/#prompt-api-tool-use',
  );
  expect(presentChatError(error, false, pt.errors, labels, 'auto').text).toBe(pt.errors.unknown);
});

it('shows the cloud spending limit when the selected provider is capped', () => {
  const error = new ChatProvidersError([
    {
      provider: 'google-ai-studio',
      error: new ChatProviderError('spend-cap', 'Spend cap breached for project 123'),
    },
  ]);
  expect(presentChatError(error, false, pt.errors, labels, 'google-ai-studio')).toEqual({
    text: 'Limite de gasto da nuvem atingido.',
  });
});
