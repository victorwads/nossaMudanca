import { describe, expect, it } from 'vitest';
import { contentBounds, footprint, framing, wallSegments } from './geometry';

describe('scene3d geometry', () => {
  it('gira a base no sentido horário visto de cima', () => {
    const corners = footprint([0, 0, 0], { width: 2, height: 1, depth: 1 }, 90);
    const xs = corners.map(([x]) => x);
    const zs = corners.map(([, z]) => z);
    expect(Math.max(...xs)).toBeCloseTo(0.5);
    expect(Math.max(...zs)).toBeCloseTo(1);
  });

  it('calcula a caixa envolvente de caixas, cômodos e contêineres', () => {
    const bounds = contentBounds({
      boxes: [{ id: 'a', position: [1, 0, 1], size: { width: 2, height: 1, depth: 2 } }],
      rooms: [
        {
          id: 'r',
          points: [
            [-3, -1],
            [0, -1],
            [0, 2],
          ],
          wallHeight: 0.3,
        },
      ],
      containers: [{ id: 'c', position: [0, 0.5, 0], size: { width: 1, height: 2, depth: 1 } }],
    });
    expect(bounds).toEqual({ min: [-3, 0, -1], max: [2, 2.5, 2] });
  });

  it('retorna null quando não há conteúdo', () => {
    expect(contentBounds({ boxes: [], rooms: [], containers: [] })).toBeNull();
  });

  it('afasta a câmera o suficiente para caber', () => {
    const { center, distance, radius } = framing({ min: [0, 0, 0], max: [4, 2, 4] }, 45, 1);
    expect(center).toEqual([2, 1, 2]);
    expect(distance * Math.sin(Math.PI / 8)).toBeCloseTo(radius * 1.04);
  });

  it('gera paredes para cada lado do polígono', () => {
    const walls = wallSegments([
      [0, 0],
      [2, 0],
      [2, 1],
      [0, 1],
    ]);
    expect(walls).toHaveLength(4);
    expect(walls[0]).toMatchObject({ center: [1, 0], length: 2 });
    expect(walls[1]?.yaw).toBeCloseTo(-Math.PI / 2);
  });
});
