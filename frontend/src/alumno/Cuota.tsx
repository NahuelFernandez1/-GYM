import React, { useEffect, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { alumnoApi, CuotaAlumno, mensajeDeError } from './apiAlumno';
import { usePlanAlumno } from './planAlumno';
import { Aviso, C, IconoCalendario, IconoCheck, TITULO, tarjeta } from './comun';
import { formatearFecha } from '../utils/fechas';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Colores por estado: verde al dia, amarillo por vencer, rojo vencida. */
const ESTILO: Record<CuotaAlumno['estado'], { etiqueta: string; fondo: string; borde: string; texto: string; fuerte: string }> = {
  AL_DIA: { etiqueta: 'Al día', fondo: '#dcfce7', borde: '#bbf7d0', texto: '#166534', fuerte: '#14532d' },
  POR_VENCER: { etiqueta: 'Pendiente', fondo: '#fef3c7', borde: '#fde68a', texto: '#92400e', fuerte: '#78350f' },
  VENCIDA: { etiqueta: 'Vencida', fondo: '#fee2e2', borde: '#fecaca', texto: '#991b1b', fuerte: '#7f1d1d' },
  SIN_DATOS: { etiqueta: 'Sin datos', fondo: '#f1f5f9', borde: '#e2e8f0', texto: '#475569', fuerte: '#0f172a' },
};

const pesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

function mesDe(fecha?: string | null): string {
  if (!fecha) return '';
  return MESES[Number(fecha.slice(5, 7)) - 1] || '';
}

function textoDias(dias: number): string {
  if (dias === 0) return 'vence hoy';
  if (dias === 1) return 'falta 1 día';
  if (dias > 1) return `faltan ${dias} días`;
  if (dias === -1) return 'venció ayer';
  return `venció hace ${-dias} días`;
}

const Cuota: React.FC = () => {
  const { plan } = usePlanAlumno();
  const [cuota, setCuota] = useState<CuotaAlumno | null>(null);
  const [error, setError] = useState('');

  const cargar = () => {
    setError('');
    alumnoApi.cuota().then(setCuota).catch((e) => setError(mensajeDeError(e, 'No se pudo cargar tu cuota.')));
  };
  useEffect(cargar, []);

  return (
    <Box sx={{ px: 2.5, pt: 3, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
      <Box component="h1" sx={{ m: 0, fontFamily: TITULO, fontWeight: 700, fontSize: 24 }}>Tu cuota</Box>

      {error && <Aviso tono="error" accion={{ texto: 'Reintentar', onClick: cargar }}>{error}</Aviso>}
      {!cuota && !error && <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>}

      {cuota && (() => {
        const e = ESTILO[cuota.estado];
        return (
          <Box sx={{ bgcolor: e.fondo, border: `1px solid ${e.borde}`, borderRadius: '20px', p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box component="span" sx={{ fontSize: 13, fontWeight: 600, color: e.texto }}>{mesDe(cuota.fechaVencimiento) || 'Tu cuota'}</Box>
              <Box component="span" sx={{ bgcolor: '#fff', color: e.texto, fontSize: 12, fontWeight: 600, px: 1.25, py: 0.75, borderRadius: 999 }}>
                {e.etiqueta}
              </Box>
            </Box>
            {cuota.estado === 'SIN_DATOS' ? (
              <Box component="span" sx={{ fontSize: 14, color: e.texto }}>Todavía no hay datos de tu cuota. Consultá en el gimnasio.</Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {cuota.monto != null && (
                  <Box component="span" sx={{ fontFamily: TITULO, fontWeight: 800, fontSize: 32, color: e.fuerte }}>
                    {pesos.format(Number(cuota.monto))}
                  </Box>
                )}
                <Box component="span" sx={{ fontSize: 14, color: e.texto }}>
                  {cuota.diasRestantes != null && cuota.diasRestantes < 0 ? 'Venció' : 'Vence'} el {formatearFecha(cuota.fechaVencimiento).slice(0, 5)}
                  {cuota.diasRestantes != null && ` · ${textoDias(cuota.diasRestantes)}`}
                </Box>
              </Box>
            )}
          </Box>
        );
      })()}

      {plan && (
        <Box sx={{ ...tarjeta, borderRadius: '16px', p: 2, display: 'flex', alignItems: 'center', gap: 1.75 }}>
          <Box sx={{ width: 44, height: 44, borderRadius: '12px', bgcolor: C.verdeClaro, color: C.verdeOscuro, display: 'flex',
            alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <IconoCalendario />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Box component="span" sx={{ fontSize: 15, fontWeight: 600 }}>{plan.nombre}</Box>
            <Box component="span" sx={{ fontSize: 13, color: C.gris }}>
              {plan.vencido ? 'Terminó' : plan.porEmpezar ? 'Empieza' : 'Vigente'} del {formatearFecha(plan.fechaInicio).slice(0, 5)} al {formatearFecha(plan.fechaFin).slice(0, 5)}
            </Box>
          </Box>
        </Box>
      )}

      {cuota && cuota.ultimosPagos.length > 0 && (
        <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          <Box component="span" sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 16 }}>Últimos pagos</Box>
          <Box sx={{ ...tarjeta, borderRadius: '16px', display: 'flex', flexDirection: 'column' }}>
            {cuota.ultimosPagos.map((p, i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.75,
                borderBottom: i < cuota.ultimosPagos.length - 1 ? `1px solid ${C.bordeSuave}` : 'none' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Box component="span" sx={{ fontSize: 15, fontWeight: 500 }}>{mesDe(p.fechaVencimiento)}</Box>
                  <Box component="span" sx={{ fontSize: 12, color: C.gris }}>
                    {p.fechaPago ? `Pagado el ${formatearFecha(p.fechaPago).slice(0, 5)}` : 'Pagado'}
                  </Box>
                </Box>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, bgcolor: C.verdeClaro, color: C.verdeOscuro,
                  fontSize: 12, fontWeight: 600, px: 1.25, py: 0.75, borderRadius: 999 }}>
                  <IconoCheck tam={14} /> Pagado
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}
      <Box sx={{ height: 16 }} />
    </Box>
  );
};

export default Cuota;
