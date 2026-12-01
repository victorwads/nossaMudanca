import type { BoxAudio } from '../models/audio';

export interface AudioRepository {
  /** Áudios da caixa, mais recentes primeiro (removidos ficam de fora). */
  list(boxCode: string): Promise<BoxAudio[]>;
  // Envio de áudios: fila global (features/uploads), que sobrevive à troca de tela.
  /** Remoção lógica (deletedAt/deletedBy); o arquivo é mantido. */
  clearTranscript(boxCode: string, id: string): Promise<void>;
  remove(boxCode: string, audio: BoxAudio): Promise<void>;
}
