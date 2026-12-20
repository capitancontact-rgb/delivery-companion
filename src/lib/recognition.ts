// Reconocimiento de voz (beta). Solo detecta capacidades y crea el objeto del navegador:
// no graba audio ni guarda transcripciones.

export interface RecognitionAlternative {
  transcript: string;
  confidence: number;
}

export interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: RecognitionAlternative;
}

export interface RecognitionResultEvent extends Event {
  resultIndex: number;
  results: { readonly length: number; [index: number]: RecognitionResult };
}

export interface RecognitionErrorEvent extends Event {
  error: string;
}

export interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onaudioend: (() => void) | null;
  onspeechend: (() => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type AvailabilityOptions = { langs: string[]; processLocally: boolean };

export interface RecognitionClass {
  new (): Recognition;
  prototype: object;
  available?: (options: AvailabilityOptions) => Promise<string>;
  install?: (options: AvailabilityOptions) => Promise<boolean>;
}

export const LANG = 'ja-JP';

export function getRecognition(): { api: string | null; ctor: RecognitionClass | null } {
  if (typeof window === 'undefined') return { api: null, ctor: null };
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  if (w.SpeechRecognition) return { api: 'SpeechRecognition', ctor: w.SpeechRecognition };
  if (w.webkitSpeechRecognition) return { api: 'webkitSpeechRecognition', ctor: w.webkitSpeechRecognition };
  return { api: null, ctor: null };
}

/** El navegador permite exigir procesamiento local (propiedad processLocally). */
export const supportsLocal = (ctor: RecognitionClass): boolean =>
  'processLocally' in ctor.prototype && typeof ctor.available === 'function';

export type PackStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unknown';

export const PACK_TEXT: Record<PackStatus, string> = {
  available: 'Instalado',
  downloadable: 'Se puede descargar',
  downloading: 'Descargando…',
  unavailable: 'No disponible',
  unknown: 'El navegador no lo indica',
};

/** Estado del paquete japonés local. No pide permisos ni descarga nada. */
export async function localPackStatus(ctor: RecognitionClass): Promise<PackStatus> {
  if (!supportsLocal(ctor)) return 'unknown';
  try {
    const status = await ctor.available!({ langs: [LANG], processLocally: true });
    return (['available', 'downloadable', 'downloading', 'unavailable'] as const).find((s) => s === status) ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Descarga el paquete japonés. Solo se llama tras una acción del usuario. */
export async function installLocalPack(ctor: RecognitionClass): Promise<boolean> {
  try {
    return (await ctor.install?.({ langs: [LANG], processLocally: true })) === true;
  } catch {
    return false;
  }
}

export type MicStatus = { permission: 'granted' | 'denied' | 'prompt' | 'unknown'; devices: number | null };

/** Estado del micrófono sin pedir permiso. */
export async function micStatus(): Promise<MicStatus> {
  let permission: MicStatus['permission'] = 'unknown';
  let devices: number | null = null;
  try {
    const p = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    if (p && (p.state === 'granted' || p.state === 'denied' || p.state === 'prompt')) permission = p.state;
  } catch {
    // Algunos navegadores no permiten consultar el micrófono.
  }
  try {
    const list = await navigator.mediaDevices?.enumerateDevices();
    if (list) devices = list.filter((d) => d.kind === 'audioinput').length;
  } catch {
    // Sin acceso a la lista de dispositivos.
  }
  return { permission, devices };
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Permiso del micrófono denegado. Actívalo en Chrome: candado de la dirección → Permisos → Micrófono.',
  'service-not-allowed': 'El navegador no permite usar el reconocimiento de voz aquí.',
  'audio-capture': 'No se puede usar el micrófono. Puede que no haya o que otra aplicación lo esté usando.',
  'no-speech': 'No se ha detectado voz. Acerca el teléfono al interfono y vuelve a probar.',
  network: 'El reconocimiento necesita conexión y no la hay.',
  'language-not-supported': 'El japonés no está disponible para el reconocimiento en este teléfono.',
  'language-unavailable': 'El japonés no está disponible para el reconocimiento en este teléfono.',
  'start-failed': 'No se ha podido iniciar el micrófono. Vuelve a probar.',
  'bad-grammar': 'El reconocimiento ha fallado. Vuelve a probar.',
};

/** Texto del error. */
export function describeError(code: string): string {
  if (code === 'aborted') return 'El navegador ha interrumpido la escucha. Pulsa para volver a escuchar.';
  return ERRORS[code] ?? `El reconocimiento ha fallado (${code}).`;
}
