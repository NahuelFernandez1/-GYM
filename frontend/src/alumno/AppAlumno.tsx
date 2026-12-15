import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, BottomNavigation, BottomNavigationAction, Box, Button, CircularProgress, Paper, TextField, Typography,
} from '@mui/material';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import PaymentsIcon from '@mui/icons-material/Payments';
import PersonIcon from '@mui/icons-material/Person';
import { alumnoApi, haySesionAlumno, mensajeDeError, NOMBRE_ALUMNO_KEY } from './apiAlumno';
import Rutina from './Rutina';
import Cuota from './Cuota';
import Perfil from './Perfil';
import { usarManifestDelAlumno } from './pwa';

/**
 * App del alumno, en /alumno. Pensada para el celular: ingreso con DNI + PIN y
 * tres pestañas abajo (rutina, cuota, perfil). No comparte sesion con el panel.
 */
const AppAlumno: React.FC = () => {
  const [conSesion, setConSesion] = useState(haySesionAlumno());
  const location = useLocation();

  useEffect(() => {
    usarManifestDelAlumno();
  }, []);

  // El link del WhatsApp es /alumno; la app instalada vive en /alumno/ (el alcance del
  // service worker no puede ser "/alumno" porque tambien tomaria /alumnos del panel).
  if (location.pathname === '/alumno') return <Navigate to="/alumno/" replace />;

  if (!conSesion) return <Ingreso alIngresar={() => setConSesion(true)} />;
  return <Principal alSalir={() => setConSesion(false)} />;
};

// ---- Ingreso ----

const Ingreso: React.FC<{ alIngresar: () => void }> = ({ alIngresar }) => {
  const [dni, setDni] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const ingresar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!dni.trim() || pin.length !== 4) {
      setError('Poné tu DNI y tu PIN de 4 números.');
      return;
    }
    setEnviando(true);
    try {
      await alumnoApi.ingresar(dni.trim(), pin);
      alIngresar();
    } catch (err) {
      setError(mensajeDeError(err, 'DNI o PIN incorrecto.'));
      setPin('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2,
      background: 'linear-gradient(160deg, #052e16 0%, #14532d 55%, #16a34a 100%)' }}>
      <Paper component="form" onSubmit={ingresar} elevation={2}
        sx={{ width: '100%', maxWidth: 380, p: 3.5, borderRadius: 4 }}>
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Box component="img" src="/logo192.png" alt="+GYM" sx={{ width: 72, height: 72, mb: 1 }} />
          <Typography variant="h5">Tu rutina</Typography>
          <Typography variant="body2" color="text.secondary">Entrá con tu DNI y tu PIN</Typography>
        </Box>
        <TextField
          label="DNI" fullWidth value={dni} autoComplete="username"
          onChange={(e) => setDni(e.target.value.replace(/[^0-9.]/g, ''))}
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 12 } }}
          sx={{ mb: 2 }}
        />
        <TextField
          label="PIN" type="password" fullWidth value={pin} autoComplete="current-password"
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 4 } }}
          sx={{ mb: 2 }}
        />
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Button type="submit" variant="contained" fullWidth size="large" disabled={enviando} sx={{ py: 1.4 }}>
          {enviando ? <CircularProgress size={24} color="inherit" /> : 'Ingresar'}
        </Button>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ textAlign: 'center', mt: 2 }}>
          ¿No tenés PIN o te lo olvidaste? Pedíselo a tu profe.
        </Typography>
      </Paper>
    </Box>
  );
};

// ---- Con sesion: pestañas ----

const PESTANAS = [
  { ruta: '/alumno/', texto: 'Rutina', icono: <FitnessCenterIcon /> },
  { ruta: '/alumno/cuota', texto: 'Cuota', icono: <PaymentsIcon /> },
  { ruta: '/alumno/perfil', texto: 'Perfil', icono: <PersonIcon /> },
];

const Principal: React.FC<{ alSalir: () => void }> = ({ alSalir }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const actual = PESTANAS.findIndex((p) => p.ruta === location.pathname);
  const nombre = localStorage.getItem(NOMBRE_ALUMNO_KEY) || '';

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default', pb: 'calc(72px + env(safe-area-inset-bottom))' }}>
      <Box sx={{ bgcolor: '#14532d', color: '#fff', px: 2, pt: 'calc(14px + env(safe-area-inset-top))', pb: 1.75 }}>
        <Box sx={{ maxWidth: 640, mx: 'auto', display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box component="img" src="/logo192.png" alt="" sx={{ width: 32, height: 32 }} />
          <Typography sx={{ fontWeight: 700, fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
            {nombre ? `Hola, ${nombre}` : '+GYM'}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ maxWidth: 640, mx: 'auto', px: 1.5, pt: 2 }}>
        <Routes>
          <Route index element={<Rutina />} />
          <Route path="cuota" element={<Cuota />} />
          <Route path="perfil" element={<Perfil alSalir={alSalir} />} />
          <Route path="*" element={<Navigate to="/alumno/" replace />} />
        </Routes>
      </Box>

      <Paper elevation={3} sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, borderRadius: 0,
        borderTop: '1px solid #e2e8f0', pb: 'env(safe-area-inset-bottom)', zIndex: 10 }}>
        <BottomNavigation showLabels value={actual === -1 ? 0 : actual}
          onChange={(_, i) => navigate(PESTANAS[i].ruta)}>
          {PESTANAS.map((p) => <BottomNavigationAction key={p.ruta} label={p.texto} icon={p.icono} />)}
        </BottomNavigation>
      </Paper>
    </Box>
  );
};

export default AppAlumno;
