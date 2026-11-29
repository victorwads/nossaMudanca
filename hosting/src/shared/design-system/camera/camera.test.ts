import { describe, expect, it } from 'vitest';
import { cameraConstraints } from './devices';

describe('cameraConstraints', () => {
  it('usa a câmera traseira quando nenhuma foi escolhida', () => {
    expect(cameraConstraints(null)).toEqual({ facingMode: 'environment' });
  });

  it('exige exatamente a câmera escolhida', () => {
    expect(cameraConstraints('abc')).toEqual({ deviceId: { exact: 'abc' } });
  });
});
