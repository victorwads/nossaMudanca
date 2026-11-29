import type { AudioRecording, BoxAudio } from '../models/audio';

export type AudioUploadError = 'tooLarge' | 'failed';

export class AudioUploadFailure extends Error {
  constructor(readonly reason: AudioUploadError) {
    super(`Falha ao enviar o áudio: ${reason}`);
  }
}

export interface AudioRepository {
  /** Áudios da caixa, mais recentes primeiro (removidos ficam de fora). */
  list(boxCode: string): Promise<BoxAudio[]>;
  /** Envia ao Storage e cria o documento (transcrição pendente). */
  add(boxCode: string, recording: AudioRecording): Promise<BoxAudio>;
  /** Remoção lógica (deletedAt/deletedBy); o arquivo é mantido. */
  remove(boxCode: string, audio: BoxAudio): Promise<void>;
}
