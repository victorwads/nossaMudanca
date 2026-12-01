import { describe, expect, it } from 'vitest';
import { availableChatModels, chatModelName, chatProviderOrder } from './chatRouting';

describe('chat provider routing', () => {
  it('starts Auto on-device only when Nano is ready, with cloud fallbacks', () => {
    expect(chatProviderOrder('auto', true)).toEqual(['gemini-nano-local', 'google-ai-studio']);
    expect(chatProviderOrder('auto', false)).toEqual(['google-ai-studio']);
  });

  it('starts suggestions that need tools in the cloud only when Auto permits it', () => {
    expect(chatProviderOrder('auto', true, true)).toEqual(['google-ai-studio']);
    expect(chatProviderOrder('gemini-nano-local', true, true)).toEqual(['gemini-nano-local']);
    expect(chatProviderOrder('gemini-nano-local', false)).toEqual(['gemini-nano-local']);
  });

  it('preserves explicit cloud selections without an unrequested fallback', () => {
    expect(chatProviderOrder('google-ai-studio', true)).toEqual(['google-ai-studio']);
  });

  it('offers Nano even when unavailable, but not future providers', () => {
    expect(availableChatModels()).toEqual([
      'auto',
      'gemini-nano-local',
      'openai',
      'anthropic',
      'google-ai-studio',
    ]);
    expect(chatProviderOrder('auto', true, true, true)[0]).toBe('gemini-nano-local');
    expect(chatProviderOrder('openai', true)).toEqual(['openai']);
    // A configured key wins: OpenAI first, then the device, then Google AI.
    expect(chatProviderOrder('auto', true, false, false, true)).toEqual([
      'openai',
      'gemini-nano-local',
      'google-ai-studio',
    ]);
    expect(chatProviderOrder('anthropic', true)).toEqual(['anthropic']);
    // Both keys: OpenAI, then Anthropic, then the device, then Google AI.
    expect(chatProviderOrder('auto', true, false, false, true, true)).toEqual([
      'openai',
      'anthropic',
      'gemini-nano-local',
      'google-ai-studio',
    ]);
    expect(chatProviderOrder('auto', false, false, false, false, true)).toEqual([
      'anthropic',
      'google-ai-studio',
    ]);
  });

  it('formats the actual Gemini Flash model version without inventing a version', () => {
    expect(chatModelName('gemini-3.8-flash')).toBe('Gemini 3.8 Flash');
    expect(chatModelName('gemini-7-flash')).toBe('Gemini 7 Flash');
    expect(chatModelName('other-provider-model')).toBe('other-provider-model');
  });
});
