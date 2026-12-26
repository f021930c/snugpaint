export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface SnugPaintNativeBridge {
  saveImage?: (base64Png: string, filename: string) => void;
  printImage?: (base64Png: string, title: string) => void;
  speak?: (text: string) => void;
  stopSpeaking?: () => void;
}

declare global {
  interface Window {
    SnugPaintNative?: SnugPaintNativeBridge;
    __snugInstallPrompt?: BeforeInstallPromptEvent;
    webkitAudioContext?: typeof AudioContext;
  }

  interface Navigator {
    standalone?: boolean;
    audioSession?: { type: string };
  }
}
