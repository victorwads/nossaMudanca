export interface CameraOption {
  deviceId: string;
  label: string;
}

/** Câmeras de vídeo disponíveis; rótulos só vêm preenchidos após a permissão. */
export async function listCameras(): Promise<CameraOption[]> {
  if (!('mediaDevices' in navigator)) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((device) => device.kind === 'videoinput' && device.deviceId)
    .map((device) => ({ deviceId: device.deviceId, label: device.label }));
}

/** Restrições de vídeo: câmera escolhida (exata) ou traseira por padrão. */
export function cameraConstraints(deviceId: string | null): MediaTrackConstraints {
  return deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' };
}
