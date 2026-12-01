import type PlannerDocsTranslation from './base';

const en: PlannerDocsTranslation = {
  link: 'New home guide',
  title: 'New home guide',
  subtitle:
    'See where your furniture fits before moving day. Start with a floor plan and include the 3D models when you share the file.',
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
      'The floor plan records dimensions and positions, even without 3D models. Both examples are importable files. Use meters throughout the JSON: for 90 cm, enter 0.9, not 90.',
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
      'width / depth': 'Room width and depth in meters.',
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
    title: '3D models',
    intro:
      'The model defines an object’s shape, not its position. A box (cardboard-box) is built in. Move members can share their own models, built from simple parts or supplied as a 3D file in GLB format.',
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
    title: 'Materials',
    intro:
      'A material defines a finish, such as fabric on the seat or wood on the sofa feet. Choose a material from the app catalog and use its ID in the model. The example shows a catalog entry, not a file to import.',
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
  tools: {
    title: 'Assistant tools',
    intro:
      'MCP and WebMCP use the same catalog to read and organize a move. Tools are grouped by domain; in the chat, the AI turns on only the domains it needs in each conversation.',
    fields: {
      'Create or edit':
        'Names with upsert update the record when given an id and create a new one when the id is omitted.',
      'Review box by box':
        'boxes_list_pending_review returns one ready box at a time, with items, photo descriptions, read text and transcripts. Then boxes_mark_reviewed saves the reviewed items with final quantities and marks the box reviewed. Keep existing IDs and call again if another box is ready.',
      'Photos and audio':
        'boxes_list_media and boxes_get_media read the media; boxes_set_media_text saves a photo description, read text or an audio transcript.',
      Removals:
        'Removing an item or furniture is a soft delete: history is kept and the move itself is never deleted.',
    },
  },
  toolsLink: 'Browse all tools',
  transfer: {
    title: 'Getting started',
    intro:
      'Select the move you want to plan. In New home, each floor plan shows the rooms and objects for that move.',
    fields: {
      'I have a file':
        'Open New home → Import and choose the package. Check the preview before confirming. If you already have a floor plan, the app downloads a backup before replacing it.',
      'I want to start without a file':
        'Ask the Assistant: “Create a 4 × 3 m living room.” Then open the 2D plan to position your furniture or use the Objects tab to adjust its dimensions.',
      'I want to edit the file myself':
        'Copy the one-room example in Floor plan file. Adjust the measurements, save it as plain text with a .json extension, and import it in New home.',
    },
  },
  bundle: {
    title: 'Single package',
    intro:
      'Use Export package to save the floor plan and the move’s models together. To open it again, choose Import → Choose package.',
    fields: {
      'Inside the package':
        'The plan field contains rooms and objects. The models field holds the move’s 3D models and can be empty ([]). For GLB models, the export includes the geometry in glbBase64.',
      'What if I have separate files?':
        'In Import, choose the JSON files or their folder. You can import just models without changing the floor plan. For matching models, choose which version to keep. Objects without a model appear as blocks.',
    },
  },
  fieldReference: 'Field reference',
  backToIndex: 'Back to contents',
  packageExample: 'Importable package · living room with sofa',
  minimalPlan: 'One-room floor plan · room.json',
  completePlan: 'Floor plan with walls and sofa · new-home.json',
  roomExample: 'One object in rooms',
  furnitureExample: 'One object in furniture',
  procedural: 'Procedural model',
  glb: 'GLB model',
  materialExample: 'Textured material from the registry',
  openApartment: 'Open New home',
};

export default en;
