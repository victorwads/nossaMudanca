import { compareBoxes, type Box, type BoxDimensions, type BoxItem } from '../models/box';

/** Persistência das caixas da mudança atual. Implementações: localStorage e Firestore. */
export interface BoxRepository {
  /** Caixas com seus itens. */
  list(): Promise<Box[]>;
  get(code: string): Promise<Box | null>;
  /** Cria uma caixa com o próximo código sequencial. */
  create(dimensions?: BoxDimensions | null): Promise<Box>;
  /** Salva os campos da caixa (categoria, medidas); `box` já reflete a mudança. */
  saveBox(box: Box): Promise<void>;
  /** Salva um item criado/alterado; `box` já contém o item (para contadores). */
  saveItem(box: Box, item: BoxItem): Promise<void>;
  /** Remove o item; `box` já está sem ele. */
  removeItem(box: Box, itemId: string): Promise<void>;
  remove(code: string): Promise<void>;
}

/** Ordem da lista: abertas com itens, vazias, fechadas; cada grupo por updatedAt desc. */
export const sortBoxes = (boxes: Box[]): Box[] => [...boxes].sort(compareBoxes);
