import * as THREE from 'three';

export function labelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const fontPx = 48;
  const font = `600 ${fontPx}px system-ui, sans-serif`;
  let width = 256;
  if (context) {
    context.font = font;
    width = Math.ceil(context.measureText(text).width) + 32;
  }
  canvas.width = width;
  canvas.height = fontPx + 24;
  if (context) {
    context.font = font;
    context.fillStyle = 'rgba(255,255,255,0.88)';
    context.beginPath();
    context.roundRect(0, 0, canvas.width, canvas.height, 16);
    context.fill();
    context.fillStyle = '#1b2420';
    context.textBaseline = 'middle';
    context.fillText(text, 16, canvas.height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, depthWrite: false, toneMapped: false }),
  );
  const heightM = 0.3;
  sprite.scale.set((heightM * canvas.width) / canvas.height, heightM, 1);
  sprite.renderOrder = 10;
  return sprite;
}
