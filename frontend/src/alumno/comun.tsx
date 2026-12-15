import React from 'react';
import { Box, Drawer } from '@mui/material';

/**
 * Piezas compartidas de la app del alumno, con los colores y medidas del diseño
 * (mismos verdes, oscuro y tipografias que el panel; zonas tactiles de 44 px o mas).
 */
export const C = {
  verde: '#15803d',
  verdeOscuro: '#166534',
  verdeClaro: '#dcfce7',
  verdeMuyClaro: '#f0fdf4',
  oscuro: '#0f172a',
  oscuro2: '#1e293b',
  texto: '#0f172a',
  gris: '#64748b',
  grisOscuro: '#475569',
  borde: '#e2e8f0',
  bordeSuave: '#f1f5f9',
  fondo: '#f8fafc',
  azul: '#1d4ed8',
  azulClaro: '#eff6ff',
};

export const TITULO = '"Plus Jakarta Sans", "Inter", sans-serif';

/** El logo real de la web (logo.png), sobre una pastilla blanca para que se lea en fondo oscuro. */
export const Logo: React.FC<{ alto?: number }> = ({ alto = 22 }) => (
  <Box sx={{ bgcolor: '#fff', border: `1px solid ${C.borde}`, borderRadius: 999, px: 1.5, py: 0.75,
    display: 'inline-flex', alignItems: 'center', lineHeight: 0 }}>
    <Box component="img" src="/logo.png" alt="+GYM" sx={{ height: alto, width: 'auto' }} />
  </Box>
);

/** "LM" para "Lucia Martinez". */
export function iniciales(nombre?: string | null, apellido?: string | null): string {
  return `${(nombre || '').trim()[0] || ''}${(apellido || '').trim()[0] || ''}`.toUpperCase() || '+';
}

/** "62.5" -> "62,5" */
export function kgTexto(kg: number | string | null | undefined): string {
  if (kg === null || kg === undefined || kg === '') return '';
  const n = Number(kg);
  return Number.isNaN(n) ? String(kg) : String(Math.round(n * 100) / 100).replace('.', ',');
}

/** "3 × 7 · RIR 3" con lo que haya cargado. */
export function indicado(series: number | null, reps: string | null, rir?: string | null): string {
  const partes: string[] = [];
  if (series && reps) partes.push(`${series} × ${reps}`);
  else if (series) partes.push(`${series} series`);
  else if (reps) partes.push(reps);
  if (rir) partes.push(`RIR ${rir}`);
  return partes.join(' · ');
}

/** Panel que sube desde abajo (anotar kilos, video). Al cerrarse se desmonta su contenido. */
export const HojaInferior: React.FC<{ abierta: boolean; onClose: () => void; titulo: string; children: React.ReactNode }> = (
  { abierta, onClose, titulo, children },
) => (
  <Drawer
    anchor="bottom"
    open={abierta}
    onClose={onClose}
    slotProps={{ paper: { 'aria-label': titulo, sx: {
      borderRadius: '24px 24px 0 0', maxWidth: 560, mx: 'auto', width: '100%',
      px: 2.5, pt: 1.5, pb: 'calc(24px + env(safe-area-inset-bottom))', maxHeight: '92dvh',
    } } as any }}
  >
    <Box sx={{ width: 40, height: 4, borderRadius: 999, bgcolor: '#cbd5e1', alignSelf: 'center', mx: 'auto', mb: 2 }} aria-hidden />
    {children}
  </Drawer>
);

/** Boton redondo "×" de 44 px. */
export const BotonCerrar: React.FC<{ onClick: () => void; etiqueta?: string }> = ({ onClick, etiqueta = 'Cerrar' }) => (
  <Box component="button" type="button" onClick={onClick} aria-label={etiqueta}
    sx={{ width: 44, height: 44, border: 'none', bgcolor: C.bordeSuave, borderRadius: 999, fontSize: 18,
      color: '#334155', flexShrink: 0, cursor: 'pointer' }}>
    ×
  </Box>
);

/** Estilo base de los botones grandes (verde lleno). */
export const botonVerde = {
  height: 54, borderRadius: '14px', border: 'none', bgcolor: C.verde, color: '#fff', fontFamily: 'Inter, sans-serif',
  fontSize: 16, fontWeight: 600, cursor: 'pointer', width: '100%',
  '&:disabled': { opacity: 0.6, cursor: 'default' },
} as const;

export const tarjeta = {
  bgcolor: '#fff', border: `1px solid ${C.borde}`, borderRadius: '20px',
} as const;

// ---- Iconos del diseño (SVG simples) ----

export const IconoPlay: React.FC<{ tam?: number }> = ({ tam = 14 }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4l13 8-13 8z" /></svg>
);

export const IconoCheck: React.FC<{ tam?: number }> = ({ tam = 20 }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5L20 7" /></svg>
);

export const IconoRutina = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"
    strokeLinejoin="round" aria-hidden><path d="M2 12h2M20 12h2M6 8v8M18 8v8M9 12h6M4 10v4M20 10v4" /></svg>
);

export const IconoCuota = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"
    strokeLinejoin="round" aria-hidden><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18M7 15h3" /></svg>
);

export const IconoPerfil = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"
    strokeLinejoin="round" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>
);

export const IconoCalendario = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"
    strokeLinejoin="round" aria-hidden><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
);

/** Cartel de aviso (sin conexion, plan vencido, error) con boton opcional. */
export const Aviso: React.FC<{ tono: 'info' | 'alerta' | 'error'; children: React.ReactNode; accion?: { texto: string; onClick: () => void } }> = (
  { tono, children, accion },
) => {
  const col = { info: ['#eff6ff', '#bfdbfe', '#1e3a8a'], alerta: ['#fef3c7', '#fde68a', '#92400e'], error: ['#fee2e2', '#fecaca', '#991b1b'] }[tono];
  return (
    <Box role={tono === 'error' ? 'alert' : 'status'} sx={{ bgcolor: col[0], border: `1px solid ${col[1]}`, color: col[2],
      borderRadius: '14px', px: 2, py: 1.5, fontSize: 14, lineHeight: 1.45, display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Box sx={{ flex: 1 }}>{children}</Box>
      {accion && (
        <Box component="button" type="button" onClick={accion.onClick}
          sx={{ minHeight: 44, px: 1.5, border: 'none', borderRadius: '10px', bgcolor: '#fff', color: col[2], fontWeight: 600,
            fontSize: 13, cursor: 'pointer', flexShrink: 0 }}>
          {accion.texto}
        </Box>
      )}
    </Box>
  );
};
