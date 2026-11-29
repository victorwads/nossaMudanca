import {
  packTruck,
  type PackResult,
  type Truck,
  type TruckItem,
} from '@nossa-mudanca/planner-core';

export type PackOutput = Pick<PackResult, 'placed' | 'unplaced'>;

/** Calcula a carga num Web Worker (sem travar a tela); sem suporte a Worker, calcula aqui. */
export function computeLoad(items: TruckItem[], truck: Truck): Promise<PackOutput> {
  if (typeof Worker === 'undefined') return Promise.resolve(packTruck(items, truck));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./packTruck.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<PackOutput>) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message));
    };
    worker.postMessage({ items, truck });
  });
}
