import type ToolsTranslation from './base';

const en: ToolsTranslation = {
  link: 'View tools',
  title: 'Tool reference',
  subtitle: 'For MCP, WebMCP and chat',
  search: 'Find a tool',
  placeholder: 'Name or title…',
  index: 'Domains',
  empty: 'No matching tools.',
  clear: 'Clear search',
  fields: 'Input fields',
  domains: {
    move: { title: 'Move', summary: 'Details, addresses and members' },
    boxes: { title: 'Boxes', summary: 'Items, photos, audio and review' },
    home: { title: 'New home', summary: 'Floor plan, furniture, 3D models and materials' },
    truck: { title: 'Transport', summary: 'Vehicle and load plan' },
    chat: { title: 'Chat', summary: 'Assistant only, not available via MCP or WebMCP' },
  },
  countLabel: 'Tools',
  access: { read: 'Read', write: 'Writes', remove: 'Removes' },
  technical: 'Instructions sent to the AI (in English)',
  labels: {
    move_list: { title: 'List moves', summary: 'Shows the moves you take part in.' },
    move_upsert: {
      title: 'Create or edit move',
      summary: 'Creates a move (with a name) or changes an existing one.',
    },
    move_get: {
      title: 'View move',
      summary: 'Dates, addresses, members and totals of boxes, items and media.',
    },
    boxes_search: {
      title: 'Search packed items',
      summary: 'Finds where something is by meaning: items, photos, read text and audio.',
    },
    boxes_list_boxes: {
      title: 'List boxes',
      summary: 'Lists the boxes in the move, without items.',
    },
    boxes_get_box: {
      title: 'View box',
      summary: 'Items, photos, nested boxes and contributors of one box.',
    },
    boxes_create_box: {
      title: 'Create box',
      summary: 'Creates the next box with an automatic code (CX, CR or CI).',
    },
    boxes_update_box: {
      title: 'Edit box',
      summary: 'Changes name, category, size, destination, fragile flag and transport.',
    },
    boxes_change_box_code: {
      title: 'Change box prefix',
      summary: 'Moves the box to CX, CR or CI and carries its items, photos and audio.',
    },
    boxes_upsert_item: {
      title: 'Create or edit item',
      summary: 'Adds an item (or adds to its quantity) or changes an existing one.',
    },
    boxes_remove_item: {
      title: 'Remove item',
      summary: 'Takes the item out of the box; history is kept.',
    },
    boxes_list_media: {
      title: 'List photos and audio',
      summary: 'Filter by box, item or what still needs a description.',
    },
    boxes_get_media: {
      title: 'Open photo or audio',
      summary: 'Details and a temporary link; the content too, on request.',
    },
    boxes_set_media_text: {
      title: 'Save media text',
      summary: 'Saves a photo description, read text (OCR) or an audio transcript.',
    },
    boxes_list_pending_media: {
      title: 'List media without text',
      summary: 'Photos and audio that still need a description, OCR or transcript.',
    },
    boxes_list_pending_review: {
      title: 'Next box to review',
      summary: 'Returns one box at a time, with items and media, and says if more remain.',
    },
    boxes_mark_reviewed: {
      title: 'Finish box review',
      summary: 'Saves the reviewed items and marks the box reviewed in one step.',
    },
    boxes_upload_photo: { title: 'Upload photo', summary: 'Attaches a photo to a box or an item.' },
    home_get_plan: {
      title: 'View plan',
      summary: 'Summary of the rooms and furniture in New home.',
    },
    home_search_furniture: {
      title: 'Search furniture',
      summary: 'By name, kind, room, transport, model or size.',
    },
    home_upsert_room: {
      title: 'Create or edit room',
      summary: 'Adds a rectangular room or changes an existing one, in meters.',
    },
    home_upsert_furniture: {
      title: 'Create or edit furniture',
      summary: 'Creates furniture with a name and size or changes an existing item.',
    },
    home_remove_furniture: {
      title: 'Remove furniture',
      summary: 'Takes the furniture off the plan; history is kept.',
    },
    home_list_materials: {
      title: 'List materials',
      summary: 'Catalog of finishes, filterable by category.',
    },
    home_get_material: {
      title: 'View material',
      summary: 'Physical parameters and textures of one material.',
    },
    home_list_models: {
      title: 'List 3D models',
      summary: 'App and move models, with their default size.',
    },
    home_upsert_model: {
      title: 'Create or edit 3D model',
      summary: 'Creates or replaces a move model; built-in models stay untouched.',
    },
    truck_get_plan: {
      title: 'View vehicle load',
      summary: 'Vehicle setup and the latest load plan.',
    },
    truck_update_config: {
      title: 'Configure vehicle',
      summary: 'Changes the vehicle, cargo area and default box size.',
    },
    tools_enable_domains: {
      title: 'Enable tool domains',
      summary: 'The chat turns on only the domains it needs in each conversation.',
    },
    ui_show: {
      title: 'Show in the reply',
      summary: 'Shows photos, audio and box links as evidence in the conversation.',
    },
  },
  back: 'Assistant',
  noInput: 'This tool takes no input fields.',
  example: 'Example input',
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
};

export default en;
