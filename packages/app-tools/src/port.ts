import type {
  ApartmentPlanView,
  Audio,
  AudioContent,
  AudioWithUrl,
  AiReview,
  Box,
  BoxDetails,
  BoxForReview,
  Furniture,
  FurnitureSearchEntry,
  Item,
  Move,
  MoveOverview,
  PendingMedia,
  Photo,
  PhotoImage,
  PhotoWithUrl,
  RoomSummary,
  TruckPlanView,
} from './types.js';
import type { ToolInput } from './tools.js';
import type { RegisteredModel } from '@nossa-mudanca/planner-core';
import type { RegisteredMaterial } from '@nossa-mudanca/materials';

/** Quem chama: o usuário autenticado. Toda implementação deve checar members. */
export interface ToolContext {
  uid: string;
  /** Nome/foto para memberProfiles ao criar mudança. */
  name?: string;
  photoURL?: string;
}

export interface Removed {
  removed: true;
  deletedAt: string;
}

export interface MovesPort {
  listMoves(ctx: ToolContext): Promise<{ moves: Move[] }>;
  createMove(ctx: ToolContext, input: ToolInput<'create_move'>): Promise<Move>;
  updateMove(ctx: ToolContext, input: ToolInput<'update_move'>): Promise<Move>;
}

export interface BoxesPort {
  listBoxes(ctx: ToolContext, input: ToolInput<'list_boxes'>): Promise<{ boxes: Box[] }>;
  getBox(ctx: ToolContext, input: ToolInput<'get_box'>): Promise<BoxDetails>;
  createBox(ctx: ToolContext, input: ToolInput<'create_box'>): Promise<Box>;
  updateBox(ctx: ToolContext, input: ToolInput<'update_box'>): Promise<Box>;
  removeBox(ctx: ToolContext, input: ToolInput<'remove_box'>): Promise<Removed & { boxCode: string }>;
  /** Troca o prefixo do código (docs/data-model.md); implementar com changeBoxCode (boxCodes.ts). */
  changeBoxCode(ctx: ToolContext, input: ToolInput<'change_box_code'>): Promise<Box>;
}

export interface ItemsPort {
  addItem(ctx: ToolContext, input: ToolInput<'add_item'>): Promise<Item>;
  updateItem(ctx: ToolContext, input: ToolInput<'update_item'>): Promise<Item>;
  removeItem(ctx: ToolContext, input: ToolInput<'remove_item'>): Promise<Removed & { itemId: string }>;
}

export interface PhotosPort {
  listPhotos(ctx: ToolContext, input: ToolInput<'list_photos'>): Promise<{ photos: PhotoWithUrl[] }>;
  getPhotoImage(ctx: ToolContext, input: ToolInput<'get_photo_image'>): Promise<PhotoImage>;
  setPhotoDescription(ctx: ToolContext, input: ToolInput<'set_photo_description'>): Promise<Photo>;
  setPhotoExtractedText(ctx: ToolContext, input: ToolInput<'set_photo_extracted_text'>): Promise<Photo>;
  uploadPhoto(ctx: ToolContext, input: ToolInput<'upload_photo'>): Promise<Photo>;
  removePhoto(ctx: ToolContext, input: ToolInput<'remove_photo'>): Promise<Removed & { path: string }>;
}

export interface AudiosPort {
  listAudios(ctx: ToolContext, input: ToolInput<'list_audios'>): Promise<{ audios: AudioWithUrl[] }>;
  getAudio(ctx: ToolContext, input: ToolInput<'get_audio'>): Promise<AudioContent>;
  setAudioTranscript(ctx: ToolContext, input: ToolInput<'set_audio_transcript'>): Promise<Audio>;
  removeAudio(ctx: ToolContext, input: ToolInput<'remove_audio'>): Promise<Removed & { path: string }>;
}

export interface OverviewPort {
  listPendingMedia(ctx: ToolContext, input: ToolInput<'list_pending_media'>): Promise<{ pending: PendingMedia[] }>;
  getMoveOverview(ctx: ToolContext, input: ToolInput<'get_move_overview'>): Promise<MoveOverview>;
  listBoxesNeedingReview(ctx: ToolContext, input: ToolInput<'list_boxes_needing_review'>): Promise<{ boxes: BoxForReview[] }>;
  markBoxAiValidated(
    ctx: ToolContext,
    input: ToolInput<'mark_box_ai_validated'>,
  ): Promise<{ boxCode: string; aiReview: AiReview }>;
}

export interface ApartmentPort {
  getApartmentPlan(ctx: ToolContext, input: ToolInput<'get_apartment_plan'>): Promise<ApartmentPlanView>;
  searchFurniture(ctx: ToolContext, input: ToolInput<'search_furniture'>): Promise<{ furniture: FurnitureSearchEntry[] }>;
  addRoom(ctx: ToolContext, input: ToolInput<'add_room'>): Promise<RoomSummary>;
  updateRoom(ctx: ToolContext, input: ToolInput<'update_room'>): Promise<RoomSummary>;
  addFurniture(ctx: ToolContext, input: ToolInput<'add_furniture'>): Promise<Furniture>;
  updateFurniture(ctx: ToolContext, input: ToolInput<'update_furniture'>): Promise<Furniture>;
  removeFurniture(ctx: ToolContext, input: ToolInput<'remove_furniture'>): Promise<Removed & { furnitureId: string }>;
}

export interface TruckPort {
  getTruckPlan(ctx: ToolContext, input: ToolInput<'get_truck_plan'>): Promise<TruckPlanView>;
  updateTruckConfig(ctx: ToolContext, input: ToolInput<'update_truck_config'>): Promise<TruckPlanView>;
}

export interface ModelsPort {
  listMaterials(
    ctx: ToolContext,
    input: ToolInput<'list_materials'>,
  ): Promise<{ materials: RegisteredMaterial[] }>;
  getMaterial(
    ctx: ToolContext,
    input: ToolInput<'get_material'>,
  ): Promise<{ material: RegisteredMaterial }>;
  listModels(ctx: ToolContext, input: ToolInput<'list_models'>): Promise<{ standard: readonly RegisteredModel[]; models: RegisteredModel[] }>;
  createModel(
    ctx: ToolContext,
    input: ToolInput<'create_model'>,
  ): Promise<RegisteredModel>;
  updateModel(
    ctx: ToolContext,
    input: ToolInput<'update_model'>,
  ): Promise<RegisteredModel>;
}

/** Porta completa: o backend implementa com Admin SDK, o front com Firestore Web. Não há exclusão de mudança. */
export type AppToolsPort = MovesPort &
  BoxesPort &
  ItemsPort &
  PhotosPort &
  AudiosPort &
  OverviewPort &
  ApartmentPort &
  TruckPort & ModelsPort;
