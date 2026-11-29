/** Tipos compartilhados entre front e back. Espelham docs/data-model.md. */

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
  members: string[];
  memberProfiles: Record<string, MemberProfile>;
  createdBy: string;
  lastBoxSequence: number;
  origin?: MoveLocation;
  destination?: MoveLocation;
}

export interface BoxDimensions {
  widthCm: number;
  heightCm: number;
  depthCm: number;
}

export interface Box {
  code: string;
  sequence: number;
  category: string;
  dimensions: BoxDimensions | null;
  itemCount: number;
  /** Fotos soltas da caixa (fotos de item contam no item). */
  photoCount: number;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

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
}

export interface PhotoImage {
  photo: Photo;
  base64: string;
  mimeType: string;
}
