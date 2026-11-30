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
        'Model ID from list_models, such as sofa or cardboard-box. If the model is unavailable, furniture is rendered as a block with the same dimensions.',
      modelOwner:
        'For a personal model, provide the owner’s UID in this separate field. For a standard model, omit it or use default.',
      'materialId / materialOverrides':
        'materialId applies one material overall; materialOverrides maps slot names to material IDs. For each slot, priority is override, overall material, then model default.',
    },
  },
  models: {
    title: 'Standard and personal models',
    intro:
      'Box (cardboard-box) is the only built-in model. Personal models live at users/{uid}/models/{modelId}, where the ID is generated from the model name (its slug). Their owner can edit them; signed-in users can view models used in shared plans.',
    fields: {
      name: 'Display name. Optionally provide nameEn for English and kind to classify the model.',
      defaultDims: 'Reference dimensions in meters: width, depth, and height.',
      materialSlots:
        'Each part slot or GLB material name points to a materialId from the registry. A slot can include a hex color only for a tintable material.',
      parts:
        'Procedural box parts with a center [x, y, z], size, and slot. Y is up and the viewer scales the geometry to the furniture dimensions. Radius rounds the corners. Provide either parts or file.',
      file: 'GLB file path relative to the owner’s users/{uid}/models/ Storage directory. Provide either file or parts. This example path is illustrative.',
    },
  },
  materials: {
    title: 'Versioned material registry',
    intro:
      'Materials are registered in @nossa-mudanca/materials, not in Firestore. PBR stands for physically based rendering: the surface responds to light according to its properties.',
    fields: {
      'id / type / category':
        'Stable material ID, kind (textured or tintable), and category such as wood, fabric, glass, or metal. Look up materials with list_materials or get_material.',
      'color / roughness / metalness':
        'Base color, roughness (0 = smooth), and metallic appearance (1 = metal). Roughness and metalness range from 0 to 1.',
      'transmission / ior':
        'Light transmission and index of refraction; for example, glass uses high transmission.',
      maps: 'Optional color (map), surface detail (normalMap), and roughness (roughnessMap) textures served under /materials/.',
    },
  },
  transfer: {
    title: 'Import and export',
    intro:
      'Start from the complete example or export your plan and edit a copy. A plan can reference models and materials by ID, but importing it does not create those records.',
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
  materialExample: 'Textured material from the registry',
  openApartment: 'Open Apartment',
};

export default en;
