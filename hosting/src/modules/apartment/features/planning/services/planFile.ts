import { importApartmentJson, type ImportResult } from '@nossa-mudanca/planner-core';
import { exportFileName, toJsonPlan, type ApartmentPlan } from '../models/plan';

/** Lê e valida um JSON enviado (ApartmentPlan ou projeto do appinterface). Nunca lança. */
export async function readPlanFile(file: File): Promise<ImportResult> {
  try {
    return importApartmentJson(await file.text());
  } catch (error) {
    return { ok: false, errors: [error instanceof Error ? error.message : String(error)] };
  }
}

/** Baixa o plano atual como arquivo JSON (reimportável). */
export function downloadPlan(plan: ApartmentPlan) {
  const blob = new Blob([JSON.stringify(toJsonPlan(plan), null, 2) + '\n'], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFileName(plan);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
