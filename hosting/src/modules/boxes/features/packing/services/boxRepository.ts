import type { Box, BoxDimensions } from '../models/box';

/** Persistência das caixas. Implementações: localStorage (modo local) e Firestore. */
export interface BoxRepository {
  list(): Promise<Box[]>;
  get(code: string): Promise<Box | null>;
  /** Cria uma caixa com o próximo código sequencial. */
  create(dimensions?: BoxDimensions | null): Promise<Box>;
  save(box: Box): Promise<void>;
  remove(code: string): Promise<void>;
}

export const sortBoxes = (boxes: Box[]): Box[] =>
  [...boxes].sort((a, b) => b.sequence - a.sequence);
