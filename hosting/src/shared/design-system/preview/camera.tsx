import { useState } from 'react';
import { Button } from '../buttons';
import { CameraQrScanner } from '../camera';
import { Stack } from '../containers';
import { Text } from '../typography';

export function CameraPreview() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState('');
  return (
    <Stack>
      <Button onClick={() => setOpen(!open)}>{open ? 'Stop camera' : 'Start camera'}</Button>
      {open && (
        <CameraQrScanner
          label="QR scanner"
          cameraLabel="Camera"
          cameraName={(position) => `Camera ${position}`}
          storageKey="ds.preview.camera"
          onDetected={(text) => {
            setResult(text);
            setOpen(false);
          }}
          onError={() => {
            setResult('Camera unavailable');
            setOpen(false);
          }}
        />
      )}
      {result && <Text>{result}</Text>}
    </Stack>
  );
}
