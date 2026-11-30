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
        'Model ID from home_list_models for the current move, such as sofa or the built-in cardboard-box. If the model is unavailable, furniture is rendered as a block with the same dimensions.',
      'materialId / materialOverrides':
        'materialId applies one material overall; materialOverrides maps slot names to material IDs. For each slot, priority is override, overall material, then model default.',
    },
  },
  models: {
    title: 'Standard and move models',
    intro:
      'Box (cardboard-box) is the only built-in model. Custom models are shared by members of the move and stored at moves/{moveId}/models/{slug}. The slug is generated from the name when creating the model.',
    fields: {
      name: 'Display name. Optionally provide nameEn for English and kind to classify the model.',
      defaultDims: 'Reference dimensions in meters: width, depth, and height.',
      materialSlots:
        'Each part slot or GLB material name points to a materialId from the registry. A slot can include a hex color only for a tintable material.',
      parts:
        'Procedural box parts with a center [x, y, z], size, and slot. Y is up and the viewer scales the geometry to the furniture dimensions. Radius rounds the corners. Provide either parts or file.',
      file: 'GLB file path relative to the move’s moves/{moveId}/models/ directory in Storage. Provide either file or parts. This example path is illustrative.',
    },
  },
  materials: {
    title: 'Versioned material registry',
    intro:
      'Materials are registered in @nossa-mudanca/materials, not in Firestore. PBR stands for physically based rendering: the surface responds to light according to its properties.',
    fields: {
      'id / type / category':
        'Stable material ID, kind (textured or tintable), and category such as wood, fabric, glass, or metal. Look up materials with home_list_materials or home_get_material.',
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
        'Copy the full example, save it as apartment.json, then choose Import → Import floor plan JSON in Apartment. Raw Encaixe (appinterface) files import the floor plan only.',
      '02 · Migrate from appinterface':
        'With appinterface next to the workspace and dependencies installed in both, run pnpm export:appinterface from the workspace root. It reads the saved plan and writes plan.json, furniture.json, and models/*.json to ../exports-appinterface/, outside Git. Geometry and materials are approximations.',
      '03 · Import models before the floor plan':
        'At /home, choose Import, select all model JSON files together, then import plan.json. It already contains the furniture; furniture.json is for reference only. If a plan already exists, import the models under Models and materials → This move before replacing the plan.',
      '04 · Export':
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
