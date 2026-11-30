import type { DocAttribute } from '@design/docs';

const fields = {
  plan: {
    version: ['1', true],
    name: ['string', true],
    'rooms / furniture': ['object[]', true],
  },
  unloading: {
    defaultBoxRoomId: ['string', false],
    destinationRoomId: ['string', false],
    placement: ['object', false],
  },
  rooms: {
    'id / name / kind': ['string', true],
    'x / y / width / depth': ['number', true],
    outline: ['object[]', false],
    walls: ['object[]', false],
    openings: ['object[]', false],
    fixtures: ['object[]', false],
    'wallHeight / ceilingHeight': ['number / number | null', false],
  },
  furniture: {
    'id / name / kind': ['string', true],
    roomId: ['string', false],
    'w / d / h': ['number', true],
    'x / z / rotation': ['number', true],
    transport: ['none | truck | car', false],
    modelId: ['string', false],
    'materialId / materialOverrides': ['string / object', false],
  },
  models: {
    name: ['string', true],
    defaultDims: ['object', true],
    materialSlots: ['object[]', true],
    parts: ['object[]', null],
    file: ['string', null],
  },
  materials: {
    'id / type / category': ['string', true],
    'color / roughness / metalness': ['string / number / number', true],
    'transmission / ior': ['number', true],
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
