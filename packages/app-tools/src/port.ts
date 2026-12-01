import type { pendingReviewResult } from './reviewInstructions.js';

import type {
  ApartmentPlanView,
  Audio,
  AudioContent,
  AudioWithUrl,
  AiReview,
  Box,
  BoxDetails,
  FurnitureView,
  ModelView,
  FurnitureSearchEntry,
  Item,
  Move,
  MoveSummary,
  PendingMedia,
  Photo,
  PhotoImage,
  PhotoWithUrl,
  RoomSummary,
  TruckPlanView,
} from './types.js';
import type { ToolInput } from './tools.js';
import type { BoxSearchResult } from './boxesSearch.js';
import type { encodeMaterial } from '@nossa-mudanca/materials';

type MaterialView = ReturnType<typeof encodeMaterial>;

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
  getMove(ctx: ToolContext, input: ToolInput<'move_get'>): Promise<MoveSummary>;
  listMoves(ctx: ToolContext): Promise<{ moves: Move[] }>;
  createMove(ctx: ToolContext, input: ToolInput<'move_create'>): Promise<Move>;
  updateMove(ctx: ToolContext, input: ToolInput<'move_update'>): Promise<Move>;
}

export interface BoxesPort {
  searchBoxes(ctx: ToolContext, input: ToolInput<'boxes_search'>): Promise<BoxSearchResult>;
  listBoxes(ctx: ToolContext, input: ToolInput<'boxes_list_boxes'>): Promise<{ boxes: Box[] }>;
  getBox(ctx: ToolContext, input: ToolInput<'boxes_get_box'>): Promise<BoxDetails>;
  createBox(ctx: ToolContext, input: ToolInput<'boxes_create_box'>): Promise<Box>;
  updateBox(ctx: ToolContext, input: ToolInput<'boxes_update_box'>): Promise<Box>;
  removeBox(ctx: ToolContext, input: ToolInput<'boxes_remove_box'>): Promise<Removed & { boxCode: string }>;
  /** Troca o prefixo do código (docs/data-model.md); implementar com changeBoxCode (boxCodes.ts). */
  changeBoxCode(ctx: ToolContext, input: ToolInput<'boxes_change_box_code'>): Promise<Box>;
}

export interface ItemsPort {
  addItem(ctx: ToolContext, input: ToolInput<'boxes_add_item'>): Promise<Item>;
  updateItem(ctx: ToolContext, input: ToolInput<'boxes_update_item'>): Promise<Item>;
  removeItem(ctx: ToolContext, input: ToolInput<'boxes_remove_item'>): Promise<Removed & { itemId: string }>;
}

export interface PhotosPort {
  listPhotos(ctx: ToolContext, input: ToolInput<'boxes_list_photos'>): Promise<{ photos: PhotoWithUrl[] }>;
  getPhotoImage(ctx: ToolContext, input: ToolInput<'boxes_get_photo_image'>): Promise<PhotoImage>;
  setPhotoDescription(ctx: ToolContext, input: ToolInput<'boxes_set_photo_description'>): Promise<Photo>;
  setPhotoExtractedText(ctx: ToolContext, input: ToolInput<'boxes_set_photo_extracted_text'>): Promise<Photo>;
  uploadPhoto(ctx: ToolContext, input: ToolInput<'boxes_upload_photo'>): Promise<Photo>;
  removePhoto(ctx: ToolContext, input: ToolInput<'boxes_remove_photo'>): Promise<Removed & { path: string }>;
}

export interface AudiosPort {
  listAudios(ctx: ToolContext, input: ToolInput<'boxes_list_audios'>): Promise<{ audios: AudioWithUrl[] }>;
  getAudio(ctx: ToolContext, input: ToolInput<'boxes_get_audio'>): Promise<AudioContent>;
  setAudioTranscript(ctx: ToolContext, input: ToolInput<'boxes_set_audio_transcript'>): Promise<Audio>;
  removeAudio(ctx: ToolContext, input: ToolInput<'boxes_remove_audio'>): Promise<Removed & { path: string }>;
}

export interface AiReviewPort {
  listPendingMedia(ctx: ToolContext, input: ToolInput<'boxes_list_pending_media'>): Promise<{ pending: PendingMedia[] }>;
  listPendingReview(ctx: ToolContext, input: ToolInput<'boxes_list_pending_review'>): Promise<ReturnType<typeof pendingReviewResult>>;
  markBoxAiValidated(
    ctx: ToolContext,
    input: ToolInput<'boxes_mark_box_ai_validated'>,
  ): Promise<{ boxCode: string; aiReview: AiReview }>;
}

export interface ApartmentPort {
  getApartmentPlan(ctx: ToolContext, input: ToolInput<'home_get_plan'>): Promise<ApartmentPlanView>;
  searchFurniture(ctx: ToolContext, input: ToolInput<'home_search_furniture'>): Promise<{ furniture: FurnitureSearchEntry[] }>;
  addRoom(ctx: ToolContext, input: ToolInput<'home_add_room'>): Promise<RoomSummary>;
  updateRoom(ctx: ToolContext, input: ToolInput<'home_update_room'>): Promise<RoomSummary>;
  addFurniture(ctx: ToolContext, input: ToolInput<'home_add_furniture'>): Promise<FurnitureView>;
  updateFurniture(ctx: ToolContext, input: ToolInput<'home_update_furniture'>): Promise<FurnitureView>;
  removeFurniture(ctx: ToolContext, input: ToolInput<'home_remove_furniture'>): Promise<Removed & { furnitureId: string }>;
}

export interface TruckPort {
  getTruckPlan(ctx: ToolContext, input: ToolInput<'truck_get_plan'>): Promise<TruckPlanView>;
  updateTruckConfig(ctx: ToolContext, input: ToolInput<'truck_update_config'>): Promise<TruckPlanView>;
}

export interface ModelsPort {
  listMaterials(
    ctx: ToolContext,
    input: ToolInput<'home_list_materials'>,
  ): Promise<{ materials: MaterialView[] }>;
  getMaterial(
    ctx: ToolContext,
    input: ToolInput<'home_get_material'>,
  ): Promise<{ material: MaterialView }>;
  listModels(ctx: ToolContext, input: ToolInput<'home_list_models'>): Promise<{ standard: readonly ModelView[]; models: ModelView[] }>;
  createModel(
    ctx: ToolContext,
    input: ToolInput<'home_create_model'>,
  ): Promise<ModelView>;
  updateModel(
    ctx: ToolContext,
    input: ToolInput<'home_update_model'>,
  ): Promise<ModelView>;
}

/** Porta completa: o backend implementa com Admin SDK, o front com Firestore Web. Não há exclusão de mudança. */
export type AppToolsPort = MovesPort &
  BoxesPort &
  ItemsPort &
  PhotosPort &
  AudiosPort &
  AiReviewPort &
  ApartmentPort &
  TruckPort & ModelsPort;
