import type { Box, BoxDetails, Item, Move, Photo, PhotoImage, PhotoWithUrl } from './types.js';
import type { ToolInput } from './tools.js';

/** Quem chama: o usuário autenticado. Toda implementação deve checar members. */
export interface ToolContext {
  uid: string;
}

export interface MovesPort {
  listMoves(ctx: ToolContext): Promise<{ moves: Move[] }>;
}

export interface BoxesPort {
  listBoxes(ctx: ToolContext, input: ToolInput<'list_boxes'>): Promise<{ boxes: Box[] }>;
  getBox(ctx: ToolContext, input: ToolInput<'get_box'>): Promise<BoxDetails>;
  createBox(ctx: ToolContext, input: ToolInput<'create_box'>): Promise<Box>;
  updateBox(ctx: ToolContext, input: ToolInput<'update_box'>): Promise<Box>;
}

export interface ItemsPort {
  addItem(ctx: ToolContext, input: ToolInput<'add_item'>): Promise<Item>;
  updateItem(ctx: ToolContext, input: ToolInput<'update_item'>): Promise<Item>;
  removeItem(ctx: ToolContext, input: ToolInput<'remove_item'>): Promise<{ removed: true; itemId: string }>;
}

export interface PhotosPort {
  listPhotos(ctx: ToolContext, input: ToolInput<'list_photos'>): Promise<{ photos: PhotoWithUrl[] }>;
  getPhotoImage(ctx: ToolContext, input: ToolInput<'get_photo_image'>): Promise<PhotoImage>;
  setPhotoDescription(ctx: ToolContext, input: ToolInput<'set_photo_description'>): Promise<Photo>;
  uploadPhoto(ctx: ToolContext, input: ToolInput<'upload_photo'>): Promise<Photo>;
}

/** Porta completa: o backend implementa com Admin SDK, o front com Firestore Web. */
export type AppToolsPort = MovesPort & BoxesPort & ItemsPort & PhotosPort;
