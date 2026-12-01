import type { BoxPlacement, HomeBox } from '@nossa-mudanca/planner-core';
import {
  compareBoxes,
  type Box,
  type BoxDimensions,
  type BoxItem,
  type BoxPrefix,
} from '../models/box';

export type HomeBoxChanges = (
  boxes: readonly HomeBox[],
) => ReadonlyMap<string, BoxPlacement | null>;

/** Persistência das caixas da mudança atual. Implementações: localStorage e Firestore. */
export interface BoxRepository {
  /** Caixas com seus itens. */
  list(): Promise<Box[]>;
  /** Lê somente metadados de caixas CX soltas e atualiza posições sem tocar no conteúdo. */
  layoutHomeBoxes(changes: HomeBoxChanges): Promise<HomeBox[]>;
  setDestination(code: string, roomId: string | null): Promise<void>;
  /** Caixa pelo código; código trocado (lápide com renamedTo) devolve a caixa do código novo. */
  get(code: string): Promise<Box | null>;
  /** Cria uma caixa com o próximo código sequencial do prefixo (padrão CX). */
  create(dimensions?: BoxDimensions | null, prefix?: BoxPrefix): Promise<Box>;
  /** Próximo código livre do prefixo (prévia da troca de código; pode mudar se outro criar antes). */
  previewCode(prefix: BoxPrefix): Promise<string>;
  /** Troca o prefixo do código (docs/data-model.md): devolve a caixa com o código novo. */
  changeCode(box: Box, prefix: BoxPrefix): Promise<Box>;
  /** Salva os campos da caixa (categoria, medidas); `box` já reflete a mudança. */
  saveBox(box: Box): Promise<void>;
  /** Atualiza só o estado da etiqueta, sem sobrescrever os demais campos da caixa. */
  setLabel(box: Pick<Box, 'code' | 'contributors'>, labeledAt: string | null): Promise<void>;
  /** Salva um item criado/alterado; `box` já contém o item (para contadores). */
  saveItem(box: Box, item: BoxItem): Promise<void>;
  /** Remove o item; `box` já está sem ele. */
  removeItem(box: Box, itemId: string): Promise<void>;
  remove(code: string): Promise<void>;
}

/** Ordem da lista: abertas com itens, vazias, fechadas; cada grupo por updatedAt desc. */
export const sortBoxes = (boxes: Box[]): Box[] => [...boxes].sort(compareBoxes);
