import {
  collectHomeImport,
  detectHomeImport,
  type HomeImportBatch,
  type ImportFile,
} from '@nossa-mudanca/planner-core';
import { exportFileName, type ApartmentPlan } from '../models/plan';

export interface HomeFileProblem {
  name: string;
  code: 'tooLarge' | 'unreadable' | 'badJson' | 'unknown' | 'invalid';
  details?: string[];
}

// Limit the whole selection as well as each read; GLB models can be encoded in a package.
const MAX_IMPORT_BYTES = 200 * 1024 * 1024;

export async function readHomeFiles(
  files: readonly File[],
): Promise<{ batch: HomeImportBatch; problems: HomeFileProblem[] }> {
  const docs: ImportFile[] = [];
  const problems: HomeFileProblem[] = [];
  let size = 0;
  for (const file of files) {
    if (!/.(json|home)$/i.test(file.name)) continue;
    const name = file.webkitRelativePath || file.name;
    size += file.size;
    if (size > MAX_IMPORT_BYTES) {
      problems.push({ name, code: 'tooLarge' });
      break;
    }
    let raw: string;
    try {
      raw = await file.text();
    } catch {
      problems.push({ name, code: 'unreadable' });
      continue;
    }
    let value: unknown;
    try {
      value = JSON.parse(raw.replace(/^\uFEFF/, '')) as unknown;
    } catch {
      problems.push({ name, code: 'badJson' });
      continue;
    }
    const document = detectHomeImport(value);
    if (document.kind === 'invalid')
      problems.push({ name, code: 'invalid', details: document.errors });
    else if (document.kind === 'unknown') problems.push({ name, code: 'unknown' });
    else docs.push({ name, document });
  }
  return { batch: collectHomeImport(docs), problems };
}

export function homeFileName(plan: ApartmentPlan, backup: boolean) {
  return (
    exportFileName(plan).slice(0, -5) +
    (backup ? `-backup-${new Date().toISOString().replace(/[:.]/g, '-')}` : '') +
    '.nossa-mudanca.json'
  );
}

export function downloadHomeJson(name: string, content: unknown) {
  const blob = new Blob([JSON.stringify(content, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
