/**
 * Instalar la app del alumno en el celular (PWA). Solo para /alumno: el panel sigue
 * siendo una pagina comun.
 * - Cambia el manifest por el del alumno (abre en /alumno/rutina, nombre y colores propios).
 * - Registra un service worker limitado a /alumno/ (sw-alumno.js): guarda la pagina
 *   para que abra sin señal; la API nunca se guarda ahi (el plan offline va en localStorage).
 * - Guarda el aviso de instalacion de Android/Chrome para ofrecerlo con un boton.
 */

type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let avisoInstalar: EventoInstalar | null = null;
const escuchas = new Set<() => void>();

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  avisoInstalar = e as EventoInstalar;
  escuchas.forEach((f) => f());
});

window.addEventListener('appinstalled', () => {
  avisoInstalar = null;
  escuchas.forEach((f) => f());
});

export function usarManifestDelAlumno() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (link && !link.href.endsWith('/manifest-alumno.json')) link.href = '/manifest-alumno.json';
  const color = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (color) color.content = '#14532d';

  if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
    navigator.serviceWorker.register('/sw-alumno.js', { scope: '/alumno/' }).catch(() => {});
  }
}

/** Ya esta abierta como app instalada (no en el navegador). */
export function estaInstalada(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}

export function esIPhone(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/**
 * Abierta dentro del navegador interno de una app (WhatsApp, Instagram, Facebook): desde
 * ahi no se puede instalar, hay que abrirla en Safari o Chrome.
 */
export function enNavegadorDeApp(): boolean {
  return /WhatsApp|FBAN|FBAV|Instagram|Line\//i.test(navigator.userAgent);
}

export function puedeInstalar(): boolean {
  return avisoInstalar !== null;
}

export async function instalar(): Promise<boolean> {
  if (!avisoInstalar) return false;
  await avisoInstalar.prompt();
  const { outcome } = await avisoInstalar.userChoice;
  avisoInstalar = null;
  escuchas.forEach((f) => f());
  return outcome === 'accepted';
}

export function alCambiarInstalacion(f: () => void): () => void {
  escuchas.add(f);
  return () => escuchas.delete(f);
}
