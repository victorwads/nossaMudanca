import { describe, expect, it } from 'vitest';
import { resolveInstallOffer } from './installOffer';

const base = { standalone: false, ios: false, canPrompt: false, dismissed: false };

describe('resolveInstallOffer', () => {
  it('esconde tudo quando já está instalado ou foi dispensado', () => {
    expect(resolveInstallOffer({ ...base, standalone: true, canPrompt: true })).toBe('none');
    expect(resolveInstallOffer({ ...base, ios: true, dismissed: true })).toBe('none');
  });
  it('usa o prompt nativo quando disponível', () => {
    expect(resolveInstallOffer({ ...base, canPrompt: true })).toBe('prompt');
  });
  it('mostra a dica manual no iOS', () => {
    expect(resolveInstallOffer({ ...base, ios: true })).toBe('iosHint');
    expect(resolveInstallOffer(base)).toBe('none');
  });
});
