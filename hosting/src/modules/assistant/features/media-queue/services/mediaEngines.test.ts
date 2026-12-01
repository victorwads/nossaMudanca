import { describe, expect, it } from 'vitest';
import { mediaPlan } from './mediaEngines';

const available = { state: 'available' } as const;
const downloadable = { state: 'downloadable' } as const;
const none = { state: 'unavailable', reason: 'desktop' } as const;
const plan = (
  selected: Parameters<typeof mediaPlan>[0]['selected'],
  nano: Parameters<typeof mediaPlan>[0]['nano'],
  hasOpenAiKey: boolean,
  googleFallback = false,
  hasAnthropicKey = false,
  kind: 'photo' | 'audio' = 'photo',
) => mediaPlan({ kind, selected, nano, hasOpenAiKey, hasAnthropicKey, googleFallback });

describe('media provider order', () => {
  it('tries Nano, then the provider with a key, then Google AI only with the fallback on', () => {
    expect(plan('auto', available, true, true)).toEqual({
      order: ['gemini-nano-local', 'openai', 'google-ai-studio'],
      ready: true,
    });
    expect(plan('auto', available, false, false).order).toEqual(['gemini-nano-local']);
  });

  it('uses the key straight away on a phone without Nano', () => {
    expect(plan('auto', none, true)).toEqual({ order: ['openai'], ready: true });
    expect(plan('auto', none, true, true).order).toEqual(['openai', 'google-ai-studio']);
  });

  it('waits for a Nano that can still be downloaded instead of sending media elsewhere', () => {
    expect(plan('auto', downloadable, true)).toEqual({
      order: ['gemini-nano-local', 'openai'],
      ready: false,
    });
  });

  it('does not run before the Nano status is known, so a desktop never races to the cloud', () => {
    expect(plan('auto', null, true).ready).toBe(false);
    expect(plan('openai', null, true)).toEqual({ order: ['openai'], ready: true });
  });

  it('has no provider without a key or the Google fallback', () => {
    expect(plan('auto', none, false)).toEqual({ order: [], ready: false });
    expect(plan('openai', none, false)).toEqual({ order: [], ready: false });
  });

  it('keeps explicit choices narrow', () => {
    expect(plan('gemini-nano-local', none, true, true).order).toEqual(['gemini-nano-local']);
    expect(plan('openai', available, true, true).order).toEqual(['openai']);
    expect(plan('google-ai-studio', available, true, true).order).toEqual([
      'gemini-nano-local',
      'google-ai-studio',
    ]);
    expect(plan('google-ai-studio', available, true, false).order).toEqual(['gemini-nano-local']);
  });

  it('puts the Anthropic key after OpenAI for photos and never sends recordings to it', () => {
    expect(plan('auto', available, true, true, true).order).toEqual([
      'gemini-nano-local',
      'openai',
      'anthropic',
      'google-ai-studio',
    ]);
    expect(plan('auto', none, false, false, true)).toEqual({ order: ['anthropic'], ready: true });
    expect(plan('auto', none, true, true, true, 'audio').order).toEqual([
      'openai',
      'google-ai-studio',
    ]);
    expect(plan('auto', available, false, false, true, 'audio').order).toEqual([
      'gemini-nano-local',
    ]);
  });

  it('lets the audio queue skip an explicitly selected Anthropic to the next provider', () => {
    expect(plan('anthropic', none, true, false, true).order).toEqual(['anthropic']);
    expect(plan('anthropic', none, true, false, true, 'audio')).toEqual({
      order: ['openai'],
      ready: true,
    });
    expect(plan('anthropic', none, false, false, true, 'audio')).toEqual({
      order: [],
      ready: false,
    });
  });
});
