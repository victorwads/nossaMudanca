// Gera docs/samples/apartamento-high.json a partir do template (rode `pnpm sample`).
import { writeFileSync } from 'node:fs';
import { createTemplateHigh, parseApartmentPlan } from '../dist/index.js';

const plan = createTemplateHigh();
const parsed = parseApartmentPlan(plan);
if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
const target = new URL('../../../docs/samples/apartamento-high.json', import.meta.url);
writeFileSync(target, JSON.stringify(plan, null, 2) + '\n');
console.log(
  'escrito',
  target.pathname,
  plan.rooms.length,
  'cômodos',
  plan.furniture.length,
  'móveis',
);
