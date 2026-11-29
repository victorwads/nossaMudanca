import { useEffect, useRef } from 'react';

export interface AvatarProps {
  name: string;
  photoURL?: string | null;
  size?: 'small' | 'large';
}

/** Foto redonda ou a inicial do nome. */
export function Avatar({ name, photoURL, size = 'small' }: AvatarProps) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?';
  return (
    <span className={`ds-avatar ds-avatar--${size}`} aria-hidden="true">
      {photoURL ? <img src={photoURL} alt="" referrerPolicy="no-referrer" /> : initial}
    </span>
  );
}

export function AvatarButton({
  label,
  onClick,
  ...avatar
}: AvatarProps & { label: string; onClick: () => void }) {
  return (
    <button type="button" className="ds-avatar-button" onClick={onClick} aria-label={label}>
      <Avatar {...avatar} />
    </button>
  );
}

export type QrScannerError = 'unsupported' | 'denied';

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

export interface QrScannerProps {
  /** Chamado uma vez com o texto do primeiro QR lido. */
  onDetected: (text: string) => void;
  onError: (error: QrScannerError) => void;
  label: string;
}

/** Câmera traseira lendo QR codes; para a câmera ao desmontar. */
export function QrScanner({ onDetected, onError, label }: QrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const callbacks = useRef({ onDetected, onError });

  useEffect(() => {
    callbacks.current = { onDetected, onError };
  }, [onDetected, onError]);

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
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
      } catch {
        callbacks.current.onError('denied');
        return;
      }
      if (state.stopped) return;
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      const read = await createFrameReader();
      const tick = async () => {
        if (state.stopped) return;
        const text = await read(video).catch(() => null);
        if (text && !isStopped()) {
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
  }, []);

  return <video ref={videoRef} className="ds-scanner" aria-label={label} muted playsInline />;
}
