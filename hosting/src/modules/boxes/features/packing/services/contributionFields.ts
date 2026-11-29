import { boxTouch } from '@nossa-mudanca/app-tools';
import { arrayUnion, type FieldValue } from 'firebase/firestore';

/**
 * Campos gravados no documento da caixa em toda escrita de usuário nela ou no conteúdo
 * (itens, fotos, áudios, fechar/reabrir, caixa mãe): updatedAt/updatedBy e o uid em
 * `contributors` por arrayUnion (docs/data-model.md, "Contribuidores e ordenação das caixas").
 * Vão no mesmo batch/transação da escrita.
 */
export function contributionFields(
  uid: string,
  updatedAt: string = new Date().toISOString(),
  /** Contribuidores já conhecidos (ex.: derivados de caixa antiga) para não se perderem. */
  seed: readonly string[] = [],
): { updatedAt: string; updatedBy: string; contributors: FieldValue } {
  return boxTouch({ updatedAt, updatedBy: uid }, (...uids) => arrayUnion(...uids), seed) as {
    updatedAt: string;
    updatedBy: string;
    contributors: FieldValue;
  };
}
