import type PlannerDocsTranslation from './base';

const en: PlannerDocsTranslation = {
  link: 'Planner guide',
  title: 'Planner guide',
  subtitle:
    'From the floor plan to the truck: understand the JSON files that describe your apartment, furniture, and 3D finishes.',
  eyebrow: 'REFERENCE · JSON V1',
  index: 'On this page',
  copy: 'Copy JSON',
  copied: 'Copied!',
  copyFailed: 'Could not copy. Select the JSON and copy it manually.',
  attributes: {
    attribute: 'Attribute',
    type: 'Type',
    required: 'Required',
    description: 'Description',
    yes: 'Yes',
    no: 'No',
  },
  names: {
    plan: 'New apartment',
    room: 'Living room',
    sofa: 'Sofa',
    wood: 'Natural wood',
  },
  plan: {
    title: 'Floor plan file',
    intro:
      'The floor plan file contains rooms and furniture. You can import the complete example below; the other blocks are snippets or catalog documents.',
    fields: {
      version: 'Use 1 for the current format.',
      name: 'The plan’s display name, such as “New apartment”.',
      'rooms / furniture':
        'Include at least one room. The furniture list can be empty. IDs must be unique within each list.',
    },
  },
  rooms: {
    title: 'Rooms and walls',
    intro:
      'Coordinates are in meters. Viewed from above, x increases to the right and y increases downwards.',
    fields: {
      'id / name / kind':
        'A stable ID, a display name, and a type such as living, bedroom, or kitchen.',
      'x / y / width / depth': 'Top-left corner, width, and depth of the rectangle.',
      outline:
        'For a nonrectangular room, provide at least three vertices in order around the perimeter, using floor plan coordinates.',
      walls:
        'Optional segments, each with endpoints a and b. Use separate segments to leave openings.',
    },
  },
  furniture: {
    title: 'Furniture and transport',
    intro:
      'The example sofa measures 225 × 90 × 85 cm and goes in the truck. In the file, the same dimensions are stored in meters.',
    fields: {
      'id / name / kind': 'A unique ID, a name, and a type such as furniture, appliance, or bed.',
      roomId: 'Optional. When present, it must match the id of a room in rooms.',
      'w / d / h':
        'Width, depth, and height in meters. The viewer scales the model to fit the furniture dimensions, not the other way around.',
      'x / z / rotation':
        'Furniture center on the floor plan (z is the room’s y). Rotation is in degrees around the vertical axis; elevation is the height of the base above the floor in meters.',
      transport:
        'none: left out of the load plan; truck: goes in the truck; car: goes in the car. Older files still accept goesInTruck; prefer transport.',
      modelId:
        'Model document ID. If the model is unavailable, the furniture appears as a box of the same dimensions.',
      'materialId / materialOverrides':
        'materialId applies one material overall; materialOverrides maps slot names to material IDs. For each slot, priority is override, overall material, then model default.',
    },
  },
  models: {
    title: 'Model catalog',
    intro:
      'The catalog is publicly readable. Models live at catalog/models/items/{modelId}; the ID is the document key, not a JSON field.',
    fields: {
      defaultDims: 'Catalog reference dimensions in meters: width, depth, and height.',
      materialSlots:
        'Each slot maps a procedural part or GLB material name to a defaultMaterialId from the catalog.',
      parts:
        'Procedural geometry: boxes with a center [x, y, z], size, and slot relative to the unit bounding box (the base is at y = 0). Radius rounds the corners.',
      file: 'GLB model: a Storage path under catalog/. Use file or parts, never both. The example path is illustrative.',
    },
  },
  materials: {
    title: 'Material catalog',
    intro:
      'Materials live at catalog/materials/items/{materialId}. PBR stands for physically based rendering: the surface responds to light according to its properties.',
    fields: {
      'type / category':
        'Use type pbr and a category such as wood, fabric, glass, metal, or other.',
      'color / roughness / metalness':
        'Base color, roughness (0 = smooth), and metallic appearance (1 = metal). Roughness and metalness range from 0 to 1.',
      'transmission / ior':
        'Optional light transmission and index of refraction, useful for glass.',
      maps: 'Color (map), apparent texture (normalMap), and roughness (roughnessMap) maps, stored under catalog/. The example path is illustrative.',
    },
  },
  transfer: {
    title: 'Import and export',
    intro:
      'Start from the complete example or export your own plan and edit a copy. Plan files do not create models or materials; they only reference catalog IDs.',
    fields: {
      '01 · Import':
        'Copy the full example, save it as apartment.json, then choose Import JSON in Apartment. Encaixe (appinterface) files are supported too.',
      '02 · Export':
        'With the plan open in Apartment, select Export JSON to download the current plan. Keep a copy before replacing a plan: this removes the current one.',
    },
  },
  completePlan: 'Complete plan · apartment.json',
  roomExample: 'One object in rooms',
  furnitureExample: 'One object in furniture',
  procedural: 'Procedural model',
  glb: 'GLB model',
  materialExample: 'PBR material',
  openApartment: 'Open Apartment',
};

export default en;
