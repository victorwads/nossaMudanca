import type { MediaSource } from './mediaSource.js';
/** Tipos compartilhados entre front e back. Espelham docs/data-model.md. */
import type { encodeFurniture, encodeModelDefinition, HomeBox } from '@nossa-mudanca/planner-core';
import type { BoxPrefix } from './paths.js';

export interface MoveLocation {
  address?: string;
  scheduledAt?: string;
}

export interface MemberProfile {
  name: string;
  photoURL?: string;
}

export interface Move {
  id: string;
  name: string;
  /** Notas livres descrevendo a mudança. */
  notes?: string;
  members: string[];
  memberProfiles: Record<string, MemberProfile>;
  createdBy: string;
  /** Legado: espelha boxSequences.CX (clientes antigos ainda leem). */
  lastBoxSequence: number;
  /** Última sequência usada por prefixo (docs/data-model.md, "Prefixos e troca de código da caixa"). */
  boxSequences: Record<BoxPrefix, number>;
  origin?: MoveLocation;
  destination?: MoveLocation;
}

export interface BoxDimensions {
  widthCm: number;
  heightCm: number;
  depthCm: number;
}

export interface Box extends Pick<HomeBox, 'destinationRoomId' | 'placement'> {
  code: string;
  sequence: number;
  /** Nome livre ("Panelas"); vazio quando não informado. */
  name: string;
  category: string;
  dimensions: BoxDimensions | null;
  /** Caixa mãe (esta está dentro dela), mesma mudança; null = solta. */
  parentBoxCode: string | null;
  itemCount: number;
  /** Fotos soltas da caixa (fotos de item contam no item). */
  photoCount: number;
  /** Áudios gravados para a caixa. */
  audioCount: number;
  /** Revisão dos itens pela IA, como gravada (null = nunca marcada). */
  aiReview: AiReview | null;
  /** Quem escreveu na caixa ou no conteúdo dela (uids; docs/data-model.md, 'Contribuidores'). */
  contributors: string[];
  /** Caixa frágil (docs/data-model.md, "Caixa frágil"); ausente no documento = false. */
  fragile: boolean;
  labeled: boolean;
  /** Última impressão da etiqueta da caixa em ISO, ou null se não etiquetada. */
  labeledAt: string | null;
  /** Observação curta da caixa frágil (ex.: "Contém vidro"); null = sem observação. */
  fragileNote: string | null;
  /** Como a caixa vai: caminhão (padrão) ou carro (código CR). */
  transport: BoxTransport;
  /** Código anterior, quando o código foi trocado (boxes_change_box_code); null = código original. */
  renamedFrom: string | null;
  /** Só em lápides: o código novo desta caixa (o antigo some das listas). */
  renamedTo: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export const BOX_TRANSPORTS = ['truck', 'car'] as const;
export type BoxTransport = (typeof BOX_TRANSPORTS)[number];

export interface Item {
  id: string;
  name: string;
  quantity: number;
  description: string;
  photoCount: number;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export type DescribedBy = 'user' | 'ai';

export interface Photo {
  id: string;
  /** Caminho do documento no Firestore, identifica a foto nas ferramentas. */
  path: string;
  moveId: string;
  boxCode: string;
  /** Presente apenas em fotos de item. */
  itemId?: string;
  storagePath: string;
  contentType: string;
  width?: number;
  height?: number;
  description: string | null;
  describedBy?: DescribedBy;
  describedAt?: string;
  describedSource?: MediaSource;
  /** Texto lido na imagem (OCR); '' = verificado, sem texto; null = pendente. */
  extractedText: string | null;
  extractedBy?: DescribedBy;
  extractedAt?: string;
  extractedSource?: MediaSource;
  uploadedBy: string;
  createdAt: string;
}

/** Foto com URL temporária para visualização (ex.: pela IA). */
export interface PhotoWithUrl extends Photo {
  url: string;
  urlExpiresAt: string;
}

export interface BoxDetails extends Box {
  items: (Item & { photos: Photo[] })[];
  photos: Photo[];
  /** Caixas (vivas) que estão dentro desta. */
  childBoxes: Pick<Box, 'code' | 'name'>[];
}

/** Exclusão lógica: documentos (ou móveis) com deletedAt não aparecem no app nem no MCP. */
export interface SoftDeleted {
  deletedAt?: string;
  deletedBy?: string;
}

export type { Furniture, Room, RoomKind, FurnitureKind } from '@nossa-mudanca/planner-core';

/** Cômodo sem a geometria detalhada (outline, paredes, piso), que só o app edita. */
export interface RoomSummary {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  enabled?: boolean;
  publishedAreaSquareMeters?: number;
}

export type FurnitureView = ReturnType<typeof encodeFurniture>;
export type ModelView = ReturnType<typeof encodeModelDefinition> & { id: string };
export type FurnitureSearchEntry = FurnitureView & { roomName: string | null };

export interface ApartmentPlanView {
  exists: boolean;
  name: string;
  rooms: RoomSummary[];
  furniture: FurnitureSearchEntry[];
}

export interface TruckPlanView {
  config: {
    preset: import('./truck.js').TruckPresetId;
    truck: import('./truck.js').TruckSize;
    defaultBoxCm: { width: number; height: number; depth: number };
  };
  /** Último cálculo de carga salvo pelo app (null se nunca calculado). */
  load: {
    computedAt: string;
    signature: string;
    truck: import('./truck.js').TruckSize;
    placements: unknown[];
    unplaced: unknown[];
  } | null;
  updatedAt?: string;
  updatedBy?: string;
}
/** Áudio gravado para a caixa (moves/{moveId}/boxes/{boxCode}/audios/{audioId}). */
export interface Audio {
  id: string;
  path: string;
  moveId: string;
  boxCode: string;
  storagePath: string;
  contentType: string;
  durationMs: number;
  sizeBytes: number;
  /** null = pendente de transcrição. */
  transcript: string | null;
  transcribedBy?: 'user' | 'ai';
  transcribedAt?: string;
  transcribedSource?: MediaSource;
  uploadedBy: string;
  createdAt: string;
}

export interface AudioWithUrl extends Audio {
  url: string;
  urlExpiresAt: string;
}

export type MediaContent =
  | { type: "photo"; media: PhotoWithUrl; image?: { data: string; mimeType: string } }
  | { type: "audio"; media: AudioWithUrl & { base64?: string } };
/** O que falta processar por IA numa mídia (docs/data-model.md, 'Processamento de mídia por IA'). */
export const PENDING_KINDS = ['photo_description', 'photo_text', 'audio_transcript'] as const;
export type PendingKind = (typeof PENDING_KINDS)[number];

export interface PendingMedia {
  kind: 'photo' | 'audio';
  /** Caminho do documento (use em boxes_get_media e nas tools de gravação). */
  path: string;
  boxCode: string;
  boxName: string;
  itemId?: string;
  itemName?: string;
  missing: PendingKind[];
  contentType: string;
  createdAt: string;
  url: string;
  urlExpiresAt: string;
}

export type PendingCounts = Record<PendingKind, number>;

export interface MoveSummary {
  move: Omit<Move, 'boxSequences' | 'lastBoxSequence'> & {
    createdAt: string | null;
    updatedAt: string | null;
  };
  totals: {
    boxes: number;
    boxesByPrefix: Record<BoxPrefix, number>;
    boxesByTransport: Record<BoxTransport, number>;
    openBoxes: number;
    closedBoxes: number;
    fragileBoxes: number;
    items: number;
    photos: number;
    audios: number;
    pending: PendingCounts;
    boxesNeedingReview: number;
  };
  apartment: { exists: boolean };
  truck: { exists: boolean };
}
/** docs/data-model.md, 'Revisão de itens pela IA'. */
export interface AiReview {
  status: 'pending' | 'validated';
  validatedAt?: string;
  validatedBy?: 'ai';
  /** Última mudança de mídia (upload/remoção de foto ou áudio). */
  contentChangedAt?: string;
}

/** Tudo que a IA precisa para reconciliar os itens de uma caixa. */
export interface BoxForReview {
  code: string;
  name: string;
  category: string;
  aiReview: AiReview;
  /** Send this token verbatim when marking the reviewed snapshot (null for legacy boxes). */
  expectedContentChangedAt: string | null;
  items: Pick<Item, 'id' | 'name' | 'quantity' | 'description'>[];
  audios: { path: string; transcript: string | null; createdAt: string }[];
  photos: {
    path: string;
    itemId?: string;
    itemName?: string;
    description: string | null;
    extractedText: string | null;
    createdAt: string;
  }[];
}
