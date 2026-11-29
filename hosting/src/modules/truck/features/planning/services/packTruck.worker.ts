import { packTruck, type Truck, type TruckItem } from '@nossa-mudanca/planner-core';

/** Empacotamento fora da thread principal: a heurística testa várias estratégias. */
self.onmessage = (event: MessageEvent<{ items: TruckItem[]; truck: Truck }>) => {
  const { items, truck } = event.data;
  const result = packTruck(items, truck);
  self.postMessage({ placed: result.placed, unplaced: result.unplaced });
};
