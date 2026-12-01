/**
 * Protocolo da impressora térmica PD01 ("cat printer") via Web Bluetooth.
 * Referência: EtiquetaFácil (src/infrastructure/pd01-printer.js) e https://github.com/rhnvrm/catprinter (MIT).
 */
import { clampPrintEnergy, DEFAULT_PRINT_ENERGY } from '../models/printEnergy';

export const PD01_SERVICE = '0000ae30-0000-1000-8000-00805f9b34fb';
export const PD01_TX_CHARACTERISTIC = '0000ae01-0000-1000-8000-00805f9b34fb';
export const PD01_ROW_BYTES = 48;
export const PD01_MAX_LABELS = 20;
const CHUNK_SIZE = 20;

export function crc8(data: readonly number[]): number {
  let crc = 0;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ (crc & 128 ? 7 : 0)) & 255;
  }
  return crc;
}

export function frame(command: number, data: readonly number[] = []): Uint8Array {
  return Uint8Array.from([
    0x51,
    0x78,
    command,
    0,
    data.length & 255,
    data.length >> 8,
    ...data,
    crc8(data),
    255,
  ]);
}

const START = [0xaa, 0x55, 0x17, 0x38, 0x44, 0x5f, 0x5f, 0x5f, 0x44, 0x38, 0x2c];
const END = [0xaa, 0x55, 0x17, 0, 0, 0, 0, 0, 0, 0, 0x17];
/** Energia térmica: 0xAF (uint16 big-endian) seguido de 0xBE=01 para aplicá-la. */
export function energyFrames(value: number): Uint8Array[] {
  const energy = clampPrintEnergy(value);
  return [frame(0xaf, [energy >> 8, energy & 255]), frame(0xbe, [1])];
}

const jobStart = (energy: number) => [
  frame(0xa3, [0]),
  frame(0xa4, [0x32]),
  ...energyFrames(energy),
  frame(0xa6, START),
];
const jobEnd = () => [
  frame(0xbd, [40]),
  frame(0xa1, [0x30, 0]),
  frame(0xa6, END),
  frame(0xa3, [0]),
];

/** Monta os quadros de um trabalho contínuo com várias etiquetas já rasterizadas. */
export function jobFrames(
  rasters: readonly (readonly Uint8Array[])[],
  energy: number = DEFAULT_PRINT_ENERGY,
): Uint8Array[][] {
  return rasters.map((rows, index) => [
    ...(index === 0 ? jobStart(energy) : []),
    ...rows.map((row) => frame(0xa2, [...row])),
    ...(index === rasters.length - 1 ? jobEnd() : []),
  ]);
}

/* Tipos mínimos de Web Bluetooth (não incluídos no lib.dom do TypeScript). */
interface BleCharacteristic {
  properties: { writeWithoutResponse: boolean };
  writeValueWithoutResponse(value: Uint8Array): Promise<void>;
}
export interface BleDevice extends EventTarget {
  id?: string;
  name?: string;
  gatt?: {
    connected: boolean;
    connect(): Promise<{
      getPrimaryService(
        uuid: string,
      ): Promise<{ getCharacteristic(uuid: string): Promise<BleCharacteristic> }>;
    }>;
    disconnect(): void;
  };
}
export interface BleApi {
  requestDevice(options: { filters: object[]; optionalServices: string[] }): Promise<BleDevice>;
  /** Dispositivos já autorizados (Chrome; nem todo navegador expõe). */
  getDevices?(): Promise<BleDevice[]>;
}

export function getBluetooth(): BleApi | null {
  if (typeof navigator === 'undefined') return null;
  return (navigator as Navigator & { bluetooth?: BleApi }).bluetooth ?? null;
}

export class Pd01Error extends Error {
  constructor(
    readonly reason:
      | 'unsupported'
      | 'busy'
      | 'notConnected'
      | 'tooMany'
      | 'incompatible'
      | 'disconnected'
      | 'cancelled',
  ) {
    super(reason);
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class Pd01Printer {
  private device: BleDevice | null = null;
  private tx: BleCharacteristic | null = null;
  private busy = false;
  private readonly control = { cancelled: false };

  constructor(
    private readonly bluetooth: BleApi | null = getBluetooth(),
    private readonly onDisconnect: () => void = () => undefined,
  ) {}

  get supported(): boolean {
    return this.bluetooth !== null;
  }

  get connected(): boolean {
    return this.isConnected();
  }

  private isConnected(): boolean {
    return Boolean(this.device?.gatt?.connected && this.tx);
  }

  get deviceName(): string {
    return this.device?.name ?? 'PD01';
  }

  get deviceId(): string | null {
    return this.device?.id ?? null;
  }

  /**
   * Conecta à impressora lembrada (`getDevices`, sem seletor) quando possível; senão, ou se ela
   * não responder, abre o seletor do navegador.
   */
  async connect(remembered?: { id: string | null; name: string | null }): Promise<void> {
    if (!this.bluetooth) throw new Pd01Error('unsupported');
    if (this.busy) throw new Pd01Error('busy');
    this.busy = true;
    try {
      this.disconnect();
      const known = await this.findRemembered(remembered);
      if (known) {
        try {
          await this.attach(known);
          return;
        } catch {
          this.disconnect();
        }
      }
      await this.attach(
        await this.bluetooth.requestDevice({
          filters: [{ namePrefix: 'PD01' }, { services: [PD01_SERVICE] }],
          optionalServices: [PD01_SERVICE],
        }),
      );
    } catch (error) {
      this.disconnect();
      throw error;
    } finally {
      this.busy = false;
    }
  }

  private async findRemembered(remembered?: {
    id: string | null;
    name: string | null;
  }): Promise<BleDevice | null> {
    if (!remembered?.id || !this.bluetooth?.getDevices) return null;
    try {
      const devices = await this.bluetooth.getDevices();
      return devices.find((device) => device.id === remembered.id) ?? null;
    } catch {
      return null;
    }
  }

  private async attach(device: BleDevice): Promise<void> {
    if (!device.gatt) throw new Pd01Error('incompatible');
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(PD01_SERVICE);
    const tx = await service.getCharacteristic(PD01_TX_CHARACTERISTIC);
    if (!tx.properties.writeWithoutResponse) throw new Pd01Error('incompatible');
    device.addEventListener('gattserverdisconnected', () => {
      if (this.device !== device) return;
      this.tx = null;
      this.onDisconnect();
    });
    this.device = device;
    this.tx = tx;
  }

  private isCancelled(): boolean {
    return this.control.cancelled;
  }

  /** Interrompe o envio na próxima fatia; dados já enviados não podem ser desfeitos. */
  cancel(): void {
    this.control.cancelled = true;
  }

  disconnect(): void {
    const device = this.device;
    this.tx = null;
    this.device = null;
    device?.gatt?.disconnect();
  }

  /** Envia rasters (linhas de 48 bytes = 384 px) num único trabalho. Não reenvia em caso de falha. */
  async print(
    rasters: readonly (readonly Uint8Array[])[],
    /** Percentual do trabalho e etiqueta (1-based) sendo enviada. */
    onProgress: (percent: number, label: number) => void,
    energy: number = DEFAULT_PRINT_ENERGY,
    onLabelSent?: (index: number) => void,
  ): Promise<void> {
    if (this.busy) throw new Pd01Error('busy');
    if (!this.connected) throw new Pd01Error('notConnected');
    if (rasters.length === 0 || rasters.length > PD01_MAX_LABELS) throw new Pd01Error('tooMany');
    this.busy = true;
    this.control.cancelled = false;
    try {
      const labels = jobFrames(rasters, energy);
      const total = labels.reduce((sum, frames) => sum + frames.length, 0);
      let sent = 0;
      for (let index = 0; index < labels.length; index++) {
        onProgress(Math.round((sent / total) * 100), index + 1);
        for (const bytes of labels[index] ?? []) {
          for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
            if (this.isCancelled()) throw new Pd01Error('cancelled');
            if (!this.tx || !this.isConnected()) throw new Pd01Error('disconnected');
            await this.tx.writeValueWithoutResponse(bytes.slice(offset, offset + CHUNK_SIZE));
            await wait(20);
          }
          sent++;
          onProgress(Math.round((sent / total) * 100), index + 1);
        }
        onLabelSent?.(index);
        if (index < labels.length - 1) await wait(2000);
      }
    } finally {
      this.busy = false;
    }
  }
}
