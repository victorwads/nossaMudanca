import { expect, it } from 'vitest';
import {
  detectHomeImport,
  importApartmentJson,
  moveModelSchema,
} from '@nossa-mudanca/planner-core';
import { plannerExamples } from './examples';

it('builds copyable snippets and imports the complete plan through the app importer', () => {
  const examples = plannerExamples({
    plan: 'New home',
    room: 'Living room',
    sofa: 'Sofa',
  });
  expect(importApartmentJson(examples.plan)).toMatchObject({
    ok: true,
    plan: {
      rooms: [
        {
          id: 'living',
          walls: [{ id: 'north', thickness: 0.18 }, { kind: 'railing' }],
          openings: [{ type: 'door' }, { type: 'window' }],
          fixtures: [{ kind: 'shaft' }],
        },
      ],
      furniture: [{ roomId: 'living', transport: 'truck', modelId: 'sofa' }],
    },
  });
  expect(detectHomeImport(JSON.parse(examples.bundle))).toMatchObject({
    kind: 'bundle',
    bundle: { version: 1, models: [{ id: 'sofa' }] },
  });
  expect(examples.furniture).not.toContain('modelOwner');
  expect(moveModelSchema.parse(JSON.parse(examples.procedural)).parts).toHaveLength(1);
  expect(moveModelSchema.parse(JSON.parse(examples.glb)).file).toBe('furniture/sofa.glb');
  expect(examples.material).toContain('"type": "textured"');
});

it('uses the same slug as the model registry for localized model names', () => {
  const examples = plannerExamples({ plan: 'Casa nova', room: 'Sala', sofa: 'Sofá azul' });
  expect(importApartmentJson(examples.plan)).toMatchObject({
    ok: true,
    plan: { furniture: [{ modelId: 'sofa-azul' }] },
  });
});
