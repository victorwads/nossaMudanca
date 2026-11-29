import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import type { Photo, ToolContext } from '@nossa-mudanca/app-tools';
import { digest, secret } from '../auth/security.js';
import type { PhotoFile } from '../http/app.js';
import { isMember, type PhotoFiles, type PhotoLinkIssuer } from './firestore-app-tools.js';

export const PHOTO_LINK_TTL_MS = 15 * 60 * 1000;

interface PhotoLink {
  storagePath: string;
  contentType: string;
  moveId: string;
  uid: string;
  /** Campo para política de TTL do Firestore (limpeza automática). */
  expireAt: Timestamp;
}

/**
 * Links temporários servidos pela própria função (/mcp/photo/{token}): funcionam no
 * emulador e em produção sem permissão de signBlob. Guardamos só o digest do token.
 */
export class FirestorePhotoLinks implements PhotoLinkIssuer {
  constructor(
    private readonly db: Firestore,
    private readonly files: PhotoFiles,
    private readonly baseUrl: string,
    private readonly clock: () => number = Date.now,
  ) {}

  private ref(token: string) {
    return this.db.collection('mcp_photo_links').doc(digest(token));
  }

  async issue(ctx: ToolContext, photo: Photo) {
    const token = secret();
    const expires = this.clock() + PHOTO_LINK_TTL_MS;
    await this.ref(token).set({
      storagePath: photo.storagePath,
      contentType: photo.contentType,
      moveId: photo.moveId,
      uid: ctx.uid,
      expireAt: Timestamp.fromMillis(expires),
    } satisfies PhotoLink);
    return { url: `${this.baseUrl}/mcp/photo/${token}`, expiresAt: new Date(expires).toISOString() };
  }

  async resolve(token: string): Promise<PhotoFile | null> {
    const snapshot = await this.ref(token).get();
    const link = snapshot.data() as PhotoLink | undefined;
    if (!link || link.expireAt.toMillis() <= this.clock()) return null;
    // Quem gerou o link precisa continuar membro da mudança.
    const move = await this.db.collection('moves').doc(link.moveId).get();
    if (!isMember(move.data(), link.uid)) return null;
    try {
      return { contentType: link.contentType, data: await this.files.read(link.storagePath) };
    } catch {
      return null;
    }
  }
}
