import type { DocAttribute } from '@design/docs';

const fields = {
  plan: {
    format: ['nossa-mudanca/plan', true],
    version: ['2', true],
    units: ['meters', false],
    name: ['string', true],
    rooms: ['object[]', true],
    furniture: ['object[]', false],
  },
  unloading: {
    defaultBoxRoomId: ['string', false],
    destinationRoomId: ['string', false],
    placement: ['object', false],
  },
  rooms: {
    'id / name': ['string', true],
    kind: ['string', false],
    'width / depth': ['number', true],
    'x / y': ['number', false],
    outline: ['object[]', false],
    walls: ['object[]', false],
    openings: ['object[]', false],
    fixtures: ['object[]', false],
    'wallHeight / ceilingHeight': ['number / number | null', false],
  },
  furniture: {
    'id / name': ['string', true],
    kind: ['string', false],
    roomId: ['string', false],
    dimensions: ['object', true],
    'x / z / rotationDegrees': ['number', false],
    transport: ['none | truck | car', false],
    modelId: ['string', false],
    'materialId / materialOverrides': ['string / object', false],
  },
  models: {
    name: ['string', true],
    defaultDimensions: ['object', true],
    materialSlots: ['object[]', true],
    parts: ['object[]', null],
    file: ['string', null],
  },
  materials: {
    'id / type / category': ['string', true],
    'color / roughness / metalness': ['string / number / number', true],
    'transmission / indexOfRefraction': ['number', true],
    maps: ['object', false],
  },
} as const;

export function plannerFields(
  section: keyof typeof fields,
  descriptions: Readonly<Record<string, string>>,
): DocAttribute[] {
  return Object.entries<readonly [string, boolean | null]>(fields[section]).map(
    ([name, [type, required]]) => ({
      name,
      type,
      required,
      description: descriptions[name] ?? '',
    }),
  );
}
