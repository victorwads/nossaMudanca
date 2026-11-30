import type NanoTranslation from './base';

const en: NanoTranslation = {
  desktopHint: 'Use Chrome on a computer to process images and use Gemini Nano on this device.',
  enableHint: (address) => `Enable it at ${address} (Chrome AI Services).`,
  pasteHint: 'Copy the address and paste it into the Chrome address bar.',
  copy: 'Copy',
  copied: 'Address copied. Paste it into the Chrome address bar.',
  copyFailed:
    'Could not copy. Select the address, copy it manually, and paste it into the Chrome address bar.',
};

export default en;
