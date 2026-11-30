import { expect, it } from 'vitest';
import { importApartmentJson, personalModelSchema } from '@nossa-mudanca/planner-core';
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
      rooms: [{ id: 'living' }],
      furniture: [
        { roomId: 'living', transport: 'truck', modelId: 'sofa', modelOwner: 'owner-id' },
      ],
    },
  });
  expect(personalModelSchema.parse(JSON.parse(examples.procedural)).parts).toHaveLength(1);
  expect(personalModelSchema.parse(JSON.parse(examples.glb)).file).toBe('furniture/sofa.glb');
  expect(examples.material).toContain('"type": "textured"');
});
