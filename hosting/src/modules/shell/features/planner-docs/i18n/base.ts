import type { Translation } from '@wads.dev/i18n-ts';

interface Section extends Translation {
  title: string;
  intro: string;
  fields: Record<string, string>;
}

export default interface PlannerDocsTranslation extends Translation {
  link: string;
  title: string;
  subtitle: string;
  eyebrow: string;
  index: string;
  copy: string;
  copied: string;
  copyFailed: string;
  attributes: {
    attribute: string;
    type: string;
    required: string;
    description: string;
    yes: string;
    no: string;
  };
  names: { plan: string; room: string; sofa: string };
  plan: Section;
  rooms: Section;
  unloading: Section;
  furniture: Section;
  models: Section;
  materials: Section;
  tools: Section;
  toolsLink: string;
  transfer: Section;
  bundle: Section;
  fieldReference: string;
  backToIndex: string;
  packageExample: string;
  minimalPlan: string;
  completePlan: string;
  roomExample: string;
  furnitureExample: string;
  procedural: string;
  glb: string;
  materialExample: string;
  openApartment: string;
}
