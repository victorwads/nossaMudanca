import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { cameraConstraints, listCameras, type CameraOption } from './devices';

export type { CameraOption } from './devices';

export type CameraScanError = 'unsupported' | 'denied';

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorApi {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorConstructor = new (options: { formats: string[] }) => BarcodeDetectorApi;
type FrameReader = (video: HTMLVideoElement) => Promise<string | null>;

/** Leitor nativo (BarcodeDetector) quando existe; senão jsQR sobre quadros do vídeo. */
async function createFrameReader(): Promise<FrameReader> {
  const Detector = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor })
    .BarcodeDetector;
  if (Detector) {
    const detector = new Detector({ formats: ['qr_code'] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return (video) => {
    if (!context || !video.videoWidth) return Promise.resolve(null);
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    return Promise.resolve(jsQR(image.data, image.width, image.height)?.data ?? null);
  };
}

const DEFAULT_STORAGE_KEY = 'ds.camera.deviceId';

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string | null) {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // armazenamento indisponível (modo privado): só não lembra a escolha
  }
}

async function openStream(deviceId: string | null): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ video: cameraConstraints(deviceId), audio: false });
}

export interface CameraQrScannerProps {
  /** Chamado uma vez com o texto do primeiro QR lido. */
  onDetected: (text: string) => void;
  onError: (error: CameraScanError) => void;
  /** Rótulo acessível do vídeo. */
  label: string;
  /** Rótulo do seletor de câmera. */
  cameraLabel: string;
  /** Nome de câmera sem rótulo do sistema (posição começando em 1). */
  cameraName: (position: number) => string;
  /** Chave do localStorage que lembra a última câmera escolhida. */
  storageKey?: string;
}

/**
 * Leitor de QR com seletor de câmera: começa pela última escolhida (ou a traseira),
 * troca o stream ao mudar e para a câmera ao desmontar.
 */
export function CameraQrScanner({
  onDetected,
  onError,
  label,
  cameraLabel,
  cameraName,
  storageKey = DEFAULT_STORAGE_KEY,
}: CameraQrScannerProps) {
  const selectId = useId();
  const videoRef = useRef<HTMLVideoElement>(null);
  const callbacks = useRef({ onDetected, onError });
  const [requested, setRequested] = useState<string | null>(() => readStored(storageKey));
  const [active, setActive] = useState<string | null>(null);
  const [cameras, setCameras] = useState<CameraOption[]>([]);

  useEffect(() => {
    callbacks.current = { onDetected, onError };
  }, [onDetected, onError]);

  useEffect(() => {
    if (!('mediaDevices' in navigator)) return;
    const devices = navigator.mediaDevices;
    const refresh = () => {
      void listCameras().then(setCameras, () => undefined);
    };
    devices.addEventListener('devicechange', refresh);
    return () => {
      devices.removeEventListener('devicechange', refresh);
    };
  }, []);

  useEffect(() => {
    const state = { stopped: false };
    const isStopped = () => state.stopped;
    let stream: MediaStream | null = null;
    let timer = 0;

    async function start() {
      const video = videoRef.current;
      if (!video) return;
      if (!('mediaDevices' in navigator)) {
        callbacks.current.onError('unsupported');
        return;
      }
      try {
        stream = await openStream(requested);
      } catch {
        if (!requested) {
          callbacks.current.onError('denied');
          return;
        }
        // câmera lembrada sumiu (desconectada): volta para a padrão
        writeStored(storageKey, null);
        try {
          stream = await openStream(null);
        } catch {
          callbacks.current.onError('denied');
          return;
        }
      }
      if (isStopped()) {
        stream.getTracks().forEach((track) => {
          track.stop();
        });
        return;
      }
      const settings = stream.getVideoTracks()[0]?.getSettings();
      setActive(settings?.deviceId ?? requested);
      setCameras(await listCameras().catch(() => []));
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      const read = await createFrameReader();
      const tick = async () => {
        if (state.stopped) return;
        const text = await read(video).catch(() => null);
        if (isStopped()) return;
        if (text) {
          state.stopped = true;
          callbacks.current.onDetected(text);
          return;
        }
        timer = window.setTimeout(() => void tick(), 250);
      };
      void tick();
    }

    void start();
    return () => {
      state.stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => {
        track.stop();
      });
    };
  }, [requested, storageKey]);

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value || null;
    writeStored(storageKey, next);
    setRequested(next);
  }

  const selected = active ?? requested ?? '';
  return (
    <div className="ds-stack ds-gap-2">
      {cameras.length > 1 && (
        <div className="ds-field">
          <label className="ds-field__label" htmlFor={selectId}>
            {cameraLabel}
          </label>
          <select id={selectId} className="ds-input" value={selected} onChange={handleChange}>
            {!cameras.some((camera) => camera.deviceId === selected) && <option value="" />}
            {cameras.map((camera, index) => (
              <option key={camera.deviceId} value={camera.deviceId}>
                {camera.label || cameraName(index + 1)}
              </option>
            ))}
          </select>
        </div>
      )}
      <video ref={videoRef} className="ds-scanner" aria-label={label} muted playsInline />
    </div>
  );
}
