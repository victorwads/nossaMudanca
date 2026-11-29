import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { parseAudioPath, parsePhotoPath, type ToolContext } from '@nossa-mudanca/app-tools';
import { digest, secret } from '../auth/security.js';
import type { PhotoFile } from '../http/app.js';
import { isDeleted, isMember, type MediaRef, type PhotoFiles, type PhotoLinkIssuer } from './firestore-app-tools.js';

export const PHOTO_LINK_TTL_MS = 15 * 60 * 1000;

interface MediaLink {
  /** Documento da foto/áudio: o link morre se ele (ou a caixa/item) for removido. */
  path: string;
  storagePath: string;
  contentType: string;
  moveId: string;
  uid: string;
  /** Campo para política de TTL do Firestore (limpeza automática). */
  expireAt: Timestamp;
}

/** Documentos que precisam continuar vivos para o link valer (caixa, item e a mídia). */
function chain(path: string): string[] | null {
  const photo = parsePhotoPath(path);
  const audio = photo ? null : parseAudioPath(path);
  const location = photo ?? audio;
  if (!location) return null;
  const box = `moves/${location.moveId}/boxes/${location.boxCode}`;
  return [box, ...(photo?.itemId ? [`${box}/items/${photo.itemId}`] : []), path];
}

/**
 * Links temporários servidos pela própria função (/mcp/photo/{token}) para fotos e áudios:
 * funcionam no emulador e em produção sem permissão de signBlob. Guardamos só o digest do token.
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

  async issue(ctx: ToolContext, media: MediaRef) {
    const token = secret();
    const expires = this.clock() + PHOTO_LINK_TTL_MS;
    await this.ref(token).set({
      path: media.path,
      storagePath: media.storagePath,
      contentType: media.contentType,
      moveId: media.moveId,
      uid: ctx.uid,
      expireAt: Timestamp.fromMillis(expires),
    } satisfies MediaLink);
    return { url: `${this.baseUrl}/mcp/photo/${token}`, expiresAt: new Date(expires).toISOString() };
  }

  async resolve(token: string): Promise<PhotoFile | null> {
    const snapshot = await this.ref(token).get();
    const link = snapshot.data() as MediaLink | undefined;
    if (!link || link.expireAt.toMillis() <= this.clock()) return null;
    const docs = chain(link.path);
    if (!docs) return null;
    // Quem gerou o link precisa continuar membro, e nada no caminho pode ter sido removido.
    const [move, ...rest] = await this.db.getAll(
      this.db.doc(`moves/${link.moveId}`),
      ...docs.map((path) => this.db.doc(path)),
    );
    if (!isMember(move.data(), link.uid)) return null;
    if (rest.some((doc) => !doc.exists || isDeleted(doc.data()))) return null;
    try {
      return { contentType: link.contentType, data: await this.files.read(link.storagePath) };
    } catch {
      return null;
    }
  }
}
