import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Typography } from '@mui/material';
import { alumnoApi, CuotaAlumno, mensajeDeError } from './apiAlumno';
import { formatearFecha } from '../utils/fechas';

const ESTILO: Record<CuotaAlumno['estado'], { titulo: string; color: string; fondo: string }> = {
  AL_DIA: { titulo: 'Al día', color: '#15803d', fondo: '#dcfce7' },
  POR_VENCER: { titulo: 'Por vencer', color: '#b45309', fondo: '#fef3c7' },
  VENCIDA: { titulo: 'Vencida', color: '#b91c1c', fondo: '#fee2e2' },
  SIN_DATOS: { titulo: 'Sin datos', color: '#475569', fondo: '#f1f5f9' },
};

const pesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

function textoDias(dias: number): string {
  if (dias === 0) return 'Vence hoy';
  if (dias === 1) return 'Vence mañana';
  if (dias > 1) return `Faltan ${dias} días`;
  if (dias === -1) return 'Venció ayer';
  return `Venció hace ${-dias} días`;
}

const Cuota: React.FC = () => {
  const [cuota, setCuota] = useState<CuotaAlumno | null>(null);
  const [error, setError] = useState('');

  const cargar = () => {
    setError('');
    alumnoApi.cuota().then(setCuota).catch((e) => setError(mensajeDeError(e, 'No se pudo cargar tu cuota.')));
  };
  useEffect(cargar, []);

  if (error) {
    return <Alert severity="error" action={<Button color="inherit" size="small" onClick={cargar}>Reintentar</Button>}>{error}</Alert>;
  }
  if (!cuota) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  const e = ESTILO[cuota.estado];
  return (
    <Paper elevation={1} sx={{ p: 3, textAlign: 'center' }}>
      <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>Tu cuota</Typography>
      <Box sx={{ display: 'inline-block', px: 2.5, py: 1, borderRadius: 3, bgcolor: e.fondo, color: e.color, my: 1.5 }}>
        <Typography variant="h5" sx={{ color: 'inherit' }}>{e.titulo}</Typography>
      </Box>

      {cuota.estado === 'SIN_DATOS' ? (
        <Typography color="text.secondary">Todavía no hay datos de tu cuota. Consultá en el gimnasio.</Typography>
      ) : (
        <>
          <Typography sx={{ fontWeight: 600 }}>Vence el {formatearFecha(cuota.fechaVencimiento)}</Typography>
          {cuota.diasRestantes != null && (
            <Typography color="text.secondary">{textoDias(cuota.diasRestantes)}</Typography>
          )}
        </>
      )}
      {cuota.monto != null && (
        <Typography sx={{ mt: 2 }}>
          Monto: <strong>{pesos.format(Number(cuota.monto))}</strong>
        </Typography>
      )}
      {(cuota.estado === 'VENCIDA' || cuota.estado === 'POR_VENCER') && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Si ya pagaste, puede tardar en actualizarse. Cualquier duda, consultá en el gimnasio.
        </Typography>
      )}
    </Paper>
  );
};

export default Cuota;
