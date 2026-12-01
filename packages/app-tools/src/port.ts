import type { pendingReviewResult } from './reviewInstructions.js';

import type {
  ApartmentPlanView,
  Audio,
  MediaContent,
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
  /** Move open in the app; tools default to it when moveId is omitted or an alias such as "active". */
  currentMoveId?: string;
}

export interface Removed {
  removed: true;
  deletedAt: string;
}

export interface MovesPort {
  getMove(ctx: ToolContext, input: ToolInput<'move_get'>): Promise<MoveSummary>;
  listMoves(ctx: ToolContext): Promise<{ moves: Move[] }>;
  upsertMove(ctx: ToolContext, input: ToolInput<'move_upsert'>): Promise<Move>;
}

export type BoxUpdateInput = Omit<ToolInput<'boxes_update_box'>, 'boxCode' | 'boxCodes'> & { boxCode: string };

export interface BoxesPort {
  searchBoxes(ctx: ToolContext, input: ToolInput<'boxes_search'>): Promise<BoxSearchResult>;
  listBoxes(ctx: ToolContext, input: ToolInput<'boxes_list_boxes'>): Promise<{ boxes: Box[] }>;
  getBox(ctx: ToolContext, input: ToolInput<'boxes_get_box'>): Promise<BoxDetails>;
  createBox(ctx: ToolContext, input: ToolInput<'boxes_create_box'>): Promise<Box>;
  updateBox(ctx: ToolContext, input: BoxUpdateInput): Promise<Box>;
  /** Troca o prefixo do código (docs/data-model.md); implementar com changeBoxCode (boxCodes.ts). */
  changeBoxCode(ctx: ToolContext, input: ToolInput<'boxes_change_box_code'>): Promise<Box>;
}

export interface ItemsPort {
  upsertItem(ctx: ToolContext, input: ToolInput<'boxes_upsert_item'>): Promise<Item>;
  removeItem(ctx: ToolContext, input: ToolInput<'boxes_remove_item'>): Promise<Removed & { itemId: string }>;
}

export interface PhotosPort {
  listMedia(ctx: ToolContext, input: ToolInput<'boxes_list_media'>): Promise<{ photos: PhotoWithUrl[]; audios: AudioWithUrl[] }>;
  getMedia(ctx: ToolContext, input: ToolInput<'boxes_get_media'>): Promise<MediaContent>;
  setMediaText(ctx: ToolContext, input: ToolInput<'boxes_set_media_text'>): Promise<Photo | Audio>;
  uploadPhoto(ctx: ToolContext, input: ToolInput<'boxes_upload_photo'>): Promise<Photo>;
}

export interface AiReviewPort {
  listPendingMedia(ctx: ToolContext, input: ToolInput<'boxes_list_pending_media'>): Promise<{ pending: PendingMedia[] }>;
  listPendingReview(ctx: ToolContext, input: ToolInput<'boxes_list_pending_review'>): Promise<ReturnType<typeof pendingReviewResult>>;
  markReviewed(
    ctx: ToolContext,
    input: ToolInput<'boxes_mark_reviewed'>,
  ): Promise<{ boxCode: string; aiReview: AiReview; items: Item[] }>;
}

export interface ApartmentPort {
  getApartmentPlan(ctx: ToolContext, input: ToolInput<'home_get_plan'>): Promise<ApartmentPlanView>;
  searchFurniture(ctx: ToolContext, input: ToolInput<'home_search_furniture'>): Promise<{ furniture: FurnitureSearchEntry[] }>;
  upsertRoom(ctx: ToolContext, input: ToolInput<'home_upsert_room'>): Promise<RoomSummary>;
  upsertFurniture(ctx: ToolContext, input: ToolInput<'home_upsert_furniture'>): Promise<FurnitureView>;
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
  upsertModel(ctx: ToolContext, input: ToolInput<'home_upsert_model'>): Promise<ModelView>;
}

/** Porta completa: o backend implementa com Admin SDK, o front com Firestore Web. Não há exclusão de mudança. */
export type AppToolsPort = MovesPort &
  BoxesPort &
  ItemsPort &
  PhotosPort &
  AiReviewPort &
  ApartmentPort &
  TruckPort & ModelsPort;
