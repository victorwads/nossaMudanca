import { Schema, type Part } from 'firebase/ai';
import type { FirebaseApp } from 'firebase/app';
import {
  CLOUD_MEDIA_MODEL,
  generateMediaInCloud,
  type CloudMediaUsage,
} from '../../media-queue/services/cloudMediaModel';

export const CLOUD_PHOTO_MODEL = CLOUD_MEDIA_MODEL;
const RESPONSE = Schema.object({
  properties: { description: Schema.string(), extractedText: Schema.string() },
});

export function generatePhotoInCloud(
  app: FirebaseApp,
  parts: Part[],
  signal: AbortSignal,
  onUsage?: (usage: CloudMediaUsage) => void,
) {
  return generateMediaInCloud(app, parts, RESPONSE, signal, onUsage);
}
