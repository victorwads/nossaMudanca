import { APPINTERFACE_HIGH_PROJECT } from './data/appinterfaceHigh.js';
import { importAppInterfaceProject } from './import/importers.js';
import type { ApartmentPlan } from './schemas.js';

export const TEMPLATE_IDS = ['template-high'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/**
 * Planta HIGH (APTO FINAL 04/05, três quartos) com os móveis do appinterface nas posições
 * salvas, pronta para o app abrir com algo útil. Sempre devolve uma cópia nova.
 */
export function createTemplateHigh(): ApartmentPlan {
  const result = importAppInterfaceProject(APPINTERFACE_HIGH_PROJECT, { source: 'template-high' });
  if (!result.ok) throw new Error('template-high inválido: ' + result.errors.join('; '));
  return result.plan;
}

const TEMPLATES: Record<TemplateId, () => ApartmentPlan> = { 'template-high': createTemplateHigh };

export const createTemplate = (id: TemplateId): ApartmentPlan => TEMPLATES[id]();
