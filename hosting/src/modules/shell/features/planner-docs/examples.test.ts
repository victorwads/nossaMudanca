import { expect, it } from 'vitest';
import { importApartmentJson } from '@nossa-mudanca/planner-core';
import { plannerExamples } from './examples';

it('builds copyable snippets and imports the complete plan through the app importer', () => {
  const examples = plannerExamples({
    plan: 'New home',
    room: 'Living room',
    sofa: 'Sofa',
    wood: 'Wood',
  });
  expect(importApartmentJson(examples.plan)).toMatchObject({
    ok: true,
    plan: { rooms: [{ id: 'living' }], furniture: [{ roomId: 'living', transport: 'truck' }] },
  });
  expect(examples.procedural).toContain('"parts"');
  expect(examples.glb).toContain('"file"');
  expect(examples.material).toContain('"type": "pbr"');
});
