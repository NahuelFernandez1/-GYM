import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Divider, Paper, TextField, Typography } from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import InstallMobileIcon from '@mui/icons-material/InstallMobile';
import IosShareIcon from '@mui/icons-material/IosShare';
import { alumnoApi, cerrarSesionAlumno, mensajeDeError, PerfilAlumno } from './apiAlumno';
import { alCambiarInstalacion, esIPhone, estaInstalada, instalar, puedeInstalar } from './pwa';

const Perfil: React.FC<{ alSalir: () => void }> = ({ alSalir }) => {
  const [perfil, setPerfil] = useState<PerfilAlumno | null>(null);

  useEffect(() => {
    alumnoApi.perfil().then(setPerfil).catch(() => {});
  }, []);

  const salir = () => {
    cerrarSesionAlumno();
    alSalir();
  };

  return (
    <Box>
      <Paper elevation={1} sx={{ p: 2.5, mb: 1.5 }}>
        <Typography variant="h6">{perfil ? `${perfil.nombre} ${perfil.apellido}` : ' '}</Typography>
        <Typography variant="body2" color="text.secondary">DNI {perfil?.dniEnmascarado ?? ''}</Typography>
      </Paper>

      <Instalar />

      <CambiarPin />

      <Button fullWidth variant="outlined" color="error" startIcon={<LogoutIcon />} onClick={salir} sx={{ py: 1.2 }}>
        Cerrar sesión
      </Button>
    </Box>
  );
};

const Instalar: React.FC = () => {
  const [, refrescar] = useState(0);
  useEffect(() => alCambiarInstalacion(() => refrescar((n) => n + 1)), []);

  if (estaInstalada()) return null;

  if (puedeInstalar()) {
    return (
      <Paper elevation={1} sx={{ p: 2.5, mb: 1.5 }}>
        <Typography sx={{ fontWeight: 700 }}>Tené tu rutina a un toque</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Instalala en el celu y abrila como una app, sin buscar el link.
        </Typography>
        <Button variant="contained" startIcon={<InstallMobileIcon />} onClick={() => instalar()}>Instalar app</Button>
      </Paper>
    );
  }

  if (esIPhone()) {
    return (
      <Paper elevation={1} sx={{ p: 2.5, mb: 1.5 }}>
        <Typography sx={{ fontWeight: 700 }}>Tené tu rutina a un toque</Typography>
        <Typography variant="body2" color="text.secondary">
          En Safari, tocá <IosShareIcon sx={{ fontSize: 18, verticalAlign: 'text-bottom' }} /> (Compartir) y
          después <strong>“Agregar a inicio”</strong>.
        </Typography>
      </Paper>
    );
  }
  return null;
};

const CambiarPin: React.FC = () => {
  const [actual, setActual] = useState('');
  const [nuevo, setNuevo] = useState('');
  const [repetido, setRepetido] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const soloNumeros = (v: string) => v.replace(/\D/g, '').slice(0, 4);

  const cambiar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOk(false);
    if (actual.length !== 4 || nuevo.length !== 4) {
      setError('Los PIN son de 4 números.');
      return;
    }
    if (nuevo !== repetido) {
      setError('El PIN nuevo y el repetido no coinciden.');
      return;
    }
    setEnviando(true);
    try {
      await alumnoApi.cambiarPin(actual, nuevo);
      setOk(true);
      setActual('');
      setNuevo('');
      setRepetido('');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo cambiar el PIN.'));
    } finally {
      setEnviando(false);
    }
  };

  const campo = { type: 'password', size: 'small' as const, fullWidth: true,
    slotProps: { htmlInput: { inputMode: 'numeric' as const, maxLength: 4 } }, sx: { mb: 1.5 } };

  return (
    <Paper component="form" onSubmit={cambiar} elevation={1} sx={{ p: 2.5, mb: 2 }}>
      <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Cambiar PIN</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Al cambiarlo se cierra la sesión en los otros celulares.
      </Typography>
      <TextField label="PIN actual" value={actual} onChange={(e) => setActual(soloNumeros(e.target.value))} {...campo} />
      <Divider sx={{ mb: 1.5 }} />
      <TextField label="PIN nuevo" value={nuevo} onChange={(e) => setNuevo(soloNumeros(e.target.value))} {...campo} />
      <TextField label="Repetí el PIN nuevo" value={repetido} onChange={(e) => setRepetido(soloNumeros(e.target.value))} {...campo} />
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
      {ok && <Alert severity="success" sx={{ mb: 1.5 }}>Listo, tu PIN cambió.</Alert>}
      <Button type="submit" variant="contained" disabled={enviando}>Cambiar PIN</Button>
    </Paper>
  );
};

export default Perfil;
