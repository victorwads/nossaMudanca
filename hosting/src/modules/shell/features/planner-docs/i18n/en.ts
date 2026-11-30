import type PlannerDocsTranslation from './base';

const en: PlannerDocsTranslation = {
  link: 'Planner guide',
  title: 'Planner guide',
  subtitle:
    'From the floor plan to transport: understand the JSON files that describe your new home’s floor plan, furniture, and 3D finishes.',
  eyebrow: 'REFERENCE · JSON V2',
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
    plan: 'New home',
    room: 'Living room',
    sofa: 'Sofa',
  },
  plan: {
    title: 'Floor plan file',
    intro:
      'The floor plan file contains rooms and furniture. You can import the complete example below; the other blocks are snippets or catalog documents.',
    fields: {
      format:
        'Use nossa-mudanca/plan for a standalone plan. Inside a package, only include its contents.',
      version: 'Use 2. Older v1 files are still readable.',
      units: 'All lengths are in meters (the default). Do not enter centimeters.',
      name: 'The plan’s display name, such as “New home”.',
      furniture: 'Omit for an unfurnished home; defaults to [].',
      rooms:
        'Include at least one room. The furniture list can be empty. IDs must be unique within each list.',
    },
  },
  unloading: {
    title: 'Unload boxes',
    intro:
      'Use the box details to choose a room. When you open New home, unpacked cargo boxes without a position are arranged in stacks of up to three. 2D and 3D edits are saved; repositioning automatic boxes does not undo manual edits.',
    fields: {
      defaultBoxRoomId:
        'On the plan. If unset, uses the largest living room or the largest active room.',
      destinationRoomId: 'On the box. Use an active room ID or clear it to use the default.',
      placement:
        'On the box, not in the plan file: x/z (center), y (base height) in meters, rotation in degrees, roomId, auto, and placedAt (UTC ISO timestamp).',
    },
  },
  rooms: {
    title: 'Rooms and walls',
    intro:
      'Coordinates are in meters. Viewed from above, x increases to the right and y increases downwards.',
    fields: {
      'id / name':
        'Use a stable slug such as living-room or sofa-1 and a display name. Do not change IDs when renaming.',
      kind: 'Room type: living (default), bedroom, kitchen, bathroom, balcony or hall.',
      'x / y': 'Top-left corner in meters, defaults to (0, 0).',
      'width / depth': 'Top-left corner, width, and depth of the rectangle.',
      outline:
        'For a nonrectangular room, provide at least three vertices in order around the perimeter, using floor plan coordinates.',
      walls:
        'Endpoints a/b mark the centerline. Omit walls to use the perimeter; [] creates none. Set thickness (default 0.12 m), height and kind (full, half or railing). For railing, height is the parapet height (0 for none); railing.height is the additional rail height and postSpacing is optional.',
      openings:
        'Door or window openings. wallId refers to a wall id in this room. offset measures from a to the start, width and height are opening dimensions, and sill is the height above the floor (0 for a floor-level door).',
      fixtures:
        'Fixed elements with id, kind (shaft, barbecue, counter, column or other), outline, height and optional elevation. These are not furniture and are excluded from load planning.',
      'wallHeight / ceilingHeight':
        'Default wall height: 2.50 m. The ceiling covers the outline at wall height unless ceilingHeight sets another height or null (no ceiling).',
    },
  },
  furniture: {
    title: 'Furniture and transport',
    intro:
      'The example sofa measures 225 × 90 × 85 cm and goes in the cargo vehicle. In the file, the same dimensions are stored in meters.',
    fields: {
      'id / name':
        'Use a stable slug such as living-room or sofa-1 and a display name. Do not change IDs when renaming.',
      kind: 'Type, such as furniture (default), appliance or bed.',
      roomId: 'Optional. When present, it must match the id of a room in rooms.',
      dimensions:
        'Use width, depth and height in meters. The viewer scales the model to fit the furniture dimensions, not the other way around.',
      'x / z / rotationDegrees':
        'Defaults to (0, 0), rotation 0°. Furniture center on the floor plan (z is the room’s y). Rotation is in degrees around the vertical axis; elevation is the height of the base above the floor in meters.',
      transport:
        'none: left out of the load plan; truck: goes in the cargo vehicle; car: goes in the car. Older files still accept goesInTruck; prefer transport.',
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
      defaultDimensions: 'Reference dimensions in meters: width, depth, and height.',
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
      'transmission / indexOfRefraction':
        'Light transmission and index of refraction; for example, glass uses high transmission.',
      maps: 'Optional color, normal, and roughness textures served under /materials/.',
    },
  },
  transfer: {
    title: 'Getting started with New home',
    intro: 'Start by importing, asking the assistant, or making a plan by hand.',
    fields: {
      '01 · Import a package or folder':
        'Open New home → Import. Select a single package, several JSON files, or a folder. Review the rooms, objects, and models in the preview. To replace an existing plan, confirm to download a backup before the change.',
      '02 · Start from scratch with the assistant':
        'Open Assistant and ask: “Create a plan with a 4 × 5 m living room and a 3 × 3 m kitchen next to it.” It uses the home_* tools, such as home_add_room and home_add_furniture, in the active move. Include any measurements and room positions you want.',
      '03 · Draw and edit by hand':
        'To outline rooms, enter their measurements in meters under rooms in the example below and import the file. Drag and rotate objects in the 2D plan. Use the Furniture tab to add objects and change their dimensions and destinations.',
      'Package format':
        'One JSON file with format: nossa-mudanca/home, version: 2, units: "meters", plan (rooms, walls, openings, fixtures, and objects), and models (this move’s models; can be []). Export package downloads this file. GLB models include their binary file in glbBase64.',
      'Separate files and dependencies':
        'The app also accepts floor plan and model JSONs. Materials are defined in code and models reference them by ID. When you confirm, models are imported before the plan and objects. Objects with unavailable models appear as blocks. If a model already exists, choose whether to keep it or use the imported one.',
    },
  },
  packageExample: 'Complete package · new-home.nossa-mudanca.json',
  minimalPlan: 'Minimal plan · one room',
  completePlan: 'Complete plan · new-home.json',
  roomExample: 'One object in rooms',
  furnitureExample: 'One object in furniture',
  procedural: 'Procedural model',
  glb: 'GLB model',
  materialExample: 'Textured material from the registry',
  openApartment: 'Open New home',
};

export default en;
