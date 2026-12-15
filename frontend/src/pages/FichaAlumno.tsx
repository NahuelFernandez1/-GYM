import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Paper, TextField, Tooltip, Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import { alumnoService, planificacionService } from '../services/api';
import { Alumno, PinGenerado, Planificacion, RegistroPanel } from '../types';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatearFecha } from '../utils/fechas';
import { linkWhatsApp, numeroWhatsApp } from '../utils/whatsapp';

const ESTADO_PLAN: Record<string, { color: 'default' | 'success' | 'warning'; texto: string }> = {
  BORRADOR: { color: 'warning', texto: 'Borrador' },
  ENVIADA: { color: 'success', texto: 'Enviada' },
  ARCHIVADA: { color: 'default', texto: 'Archivada' },
};

function fechaHora(valor?: string | null): string {
  if (!valor) return '';
  return `${formatearFecha(valor)} ${valor.slice(11, 16)}`.trim();
}

/** Ficha del alumno para el profe: acceso a la app (PIN por WhatsApp) y lo que anoto. */
const FichaAlumno: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [alumno, setAlumno] = useState<Alumno | null>(null);
  const [planes, setPlanes] = useState<Planificacion[]>([]);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    if (!id) return;
    try {
      const [a, p] = await Promise.all([alumnoService.getById(id), planificacionService.getByAlumno(id)]);
      setAlumno(a.data);
      setPlanes([...p.data].sort((x, y) => (y.fechaInicio || '').localeCompare(x.fechaInicio || '') || (y.id! - x.id!)));
    } catch (e: any) {
      setError(e.response?.status === 404 ? 'No existe ese alumno.' : 'No se pudo cargar el alumno.');
    }
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!alumno) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto' }}>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/alumnos')} sx={{ mb: 1.5, color: '#64748b' }}>
        Alumnos
      </Button>

      <Paper elevation={1} sx={{ p: 3, mb: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Typography variant="h4">{alumno.nombre} {alumno.apellido}</Typography>
          <Chip label={alumno.estado} size="small"
            color={alumno.estado === 'ACTIVO' ? 'success' : alumno.estado === 'SUSPENDIDO' ? 'error' : 'default'} />
        </Box>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          DNI {alumno.dni || '—'} · Tel. {alumno.telefono || '—'} · {alumno.email || 'sin email'}
        </Typography>
      </Paper>

      <AccesoApp alumno={alumno} alCambiar={cargar} />

      <Registros planes={planes} />

      <Paper elevation={1} sx={{ p: 3, mb: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 1.5 }}>Planes</Typography>
        {planes.length === 0 && <Typography color="text.secondary">No tiene planes.</Typography>}
        {planes.map((p) => (
          <Box key={p.id} component={RouterLink} to={`/planificaciones/${p.id}`}
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, borderTop: '1px solid #f1f5f9',
              textDecoration: 'none', color: 'inherit', '&:hover': { bgcolor: '#f8fafc' } }}>
            <Typography sx={{ fontWeight: 600, flex: 1 }}>{p.nombre}</Typography>
            <Typography variant="body2" color="text.secondary">
              {formatearFecha(p.fechaInicio)}{p.fechaFin ? ` al ${formatearFecha(p.fechaFin)}` : ''}
            </Typography>
            <Chip size="small" label={ESTADO_PLAN[p.estado]?.texto ?? p.estado} color={ESTADO_PLAN[p.estado]?.color ?? 'default'} />
          </Box>
        ))}
      </Paper>
    </Box>
  );
};

// ---- Acceso a la app ----

const AccesoApp: React.FC<{ alumno: Alumno; alCambiar: () => void }> = ({ alumno, alCambiar }) => {
  const [pin, setPin] = useState<PinGenerado | null>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const [confirmarNuevo, setConfirmarNuevo] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState('');

  const generar = async (nuevo: boolean) => {
    setTrabajando(true);
    setError('');
    try {
      const r = nuevo ? await alumnoService.resetearPin(alumno.id!) : await alumnoService.darAcceso(alumno.id!);
      setPin(r.data);
      alCambiar();
    } catch (e: any) {
      setError(e.response?.data?.error || 'No se pudo generar el PIN.');
    } finally {
      setTrabajando(false);
    }
  };

  const quitar = async () => {
    setTrabajando(true);
    setError('');
    try {
      await alumnoService.quitarAcceso(alumno.id!);
      alCambiar();
    } catch (e: any) {
      setError(e.response?.data?.error || 'No se pudo quitar el acceso.');
    } finally {
      setTrabajando(false);
    }
  };

  return (
    <Paper elevation={1} sx={{ p: 3, mb: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <PhoneIphoneIcon color="primary" />
        <Typography variant="h6">App del alumno</Typography>
        <Chip size="small" sx={{ ml: 1 }} label={alumno.accesoActivo ? 'Con acceso' : 'Sin acceso'}
          color={alumno.accesoActivo ? 'success' : 'default'} />
      </Box>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {alumno.accesoActivo
          ? (alumno.ultimoIngresoApp ? `Último ingreso: ${fechaHora(alumno.ultimoIngresoApp)}` : 'Todavía no entró.')
          : 'Dale acceso para que vea su rutina, anote sus kilos y vea su cuota desde el celular. Entra con su DNI y un PIN.'}
      </Typography>
      {!alumno.dni && <Alert severity="warning" sx={{ mb: 2 }}>Cargale el DNI: lo necesita para entrar.</Alert>}
      {alumno.estado === 'INACTIVO' && alumno.accesoActivo && (
        <Alert severity="info" sx={{ mb: 2 }}>Está inactivo: no puede entrar hasta que vuelva a estar activo.</Alert>
      )}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        {!alumno.accesoActivo ? (
          <Button variant="contained" disabled={trabajando || !alumno.dni} onClick={() => generar(false)}>
            Dar acceso
          </Button>
        ) : (
          <>
            <Button variant="contained" disabled={trabajando} onClick={() => setConfirmarNuevo(true)}>Generar PIN nuevo</Button>
            <Button variant="outlined" color="error" disabled={trabajando} onClick={() => setConfirmarQuitar(true)}>
              Quitar acceso
            </Button>
          </>
        )}
      </Box>

      <ConfirmDialog
        open={confirmarNuevo}
        titulo="¿Generar un PIN nuevo?"
        mensaje="El PIN anterior deja de funcionar y se cierra la sesión en sus celulares. Le vas a tener que mandar el nuevo."
        textoConfirmar="Generar"
        colorConfirmar="primary"
        onConfirm={() => generar(true)}
        onClose={() => setConfirmarNuevo(false)}
      />
      <ConfirmDialog
        open={confirmarQuitar}
        titulo="¿Quitar el acceso a la app?"
        mensaje="No va a poder entrar más hasta que le des acceso de nuevo. Lo que anotó no se borra."
        textoConfirmar="Quitar acceso"
        onConfirm={quitar}
        onClose={() => setConfirmarQuitar(false)}
      />
      <DialogoPin pin={pin} nombre={alumno.nombre} onClose={() => setPin(null)} />
    </Paper>
  );
};

const DialogoPin: React.FC<{ pin: PinGenerado | null; nombre: string; onClose: () => void }> = ({ pin, nombre, onClose }) => {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => setCopiado(false), [pin]);
  if (!pin) return null;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(pin.mensaje);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };
  const tieneNumero = !!numeroWhatsApp(pin.telefono);

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>PIN de {nombre}</DialogTitle>
      <DialogContent>
        <Box sx={{ textAlign: 'center', my: 1 }}>
          <Typography sx={{ fontSize: '2.6rem', fontWeight: 800, letterSpacing: '0.35em', fontFamily: 'monospace' }}>
            {pin.pin}
          </Typography>
        </Box>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Este PIN se muestra solo ahora. Si lo pierde, generale uno nuevo.
        </Alert>
        <Typography variant="subtitle2" sx={{ mb: 0.75 }}>Mensaje</Typography>
        <Paper variant="outlined" sx={{ p: 1.5, whiteSpace: 'pre-wrap', bgcolor: '#f8fafc', fontSize: '0.9rem' }}>
          {pin.mensaje}
        </Paper>
        {!tieneNumero && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
            {pin.telefono ? `El teléfono "${pin.telefono}" no parece un celular válido:` : 'No tiene teléfono cargado:'} WhatsApp
            se va a abrir para que elijas el contacto.
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, flexWrap: 'wrap', gap: 1 }}>
        <Button startIcon={copiado ? <CheckIcon /> : <ContentCopyIcon />} onClick={copiar}>
          {copiado ? 'Copiado' : 'Copiar mensaje'}
        </Button>
        <Button variant="contained" startIcon={<WhatsAppIcon />} href={linkWhatsApp(pin.telefono, pin.mensaje)}
          target="_blank" rel="noopener noreferrer" sx={{ background: '#25d366 !important' }}>
          Enviar por WhatsApp
        </Button>
        <Button onClick={onClose} sx={{ color: '#64748b' }}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
};

// ---- Lo que anoto ----

const Registros: React.FC<{ planes: Planificacion[] }> = ({ planes }) => {
  const enviados = planes.filter((p) => p.estado === 'ENVIADA');
  const [planId, setPlanId] = useState<number | ''>('');
  const [registros, setRegistros] = useState<RegistroPanel[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (planId === '' && enviados.length > 0) setPlanId(enviados[0].id!);
  }, [enviados, planId]);

  useEffect(() => {
    if (planId === '') return;
    setRegistros(null);
    setError('');
    planificacionService.registros(planId)
      .then((r) => setRegistros(r.data))
      .catch(() => setError('No se pudo cargar lo que anotó.'));
  }, [planId]);

  const plan = planes.find((p) => p.id === planId);
  const semanas = plan?.cantidadSemanas ?? 0;

  // dia -> ejercicio -> registros por semana (en el orden en que llegan)
  const porDia = useMemo(() => {
    const dias = new Map<string, Map<number, { nombre: string; porSemana: Map<number, RegistroPanel> }>>();
    (registros ?? []).forEach((r) => {
      if (!dias.has(r.diaSemana)) dias.set(r.diaSemana, new Map());
      const ejercicios = dias.get(r.diaSemana)!;
      if (!ejercicios.has(r.ejercicioPlanificadoId)) {
        ejercicios.set(r.ejercicioPlanificadoId, { nombre: r.ejercicio, porSemana: new Map() });
      }
      ejercicios.get(r.ejercicioPlanificadoId)!.porSemana.set(r.numeroSemana, r);
    });
    return dias;
  }, [registros]);

  const comentarios = (registros ?? []).filter((r) => r.comentario)
    .sort((a, b) => b.fechaActualizacion.localeCompare(a.fechaActualizacion));

  return (
    <Paper elevation={1} sx={{ p: 3, mb: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Typography variant="h6" sx={{ flex: 1 }}>Lo que anotó en la app</Typography>
        {enviados.length > 1 && (
          <TextField select size="small" label="Plan" value={planId} onChange={(e) => setPlanId(Number(e.target.value))}
            sx={{ minWidth: 220 }}>
            {enviados.map((p) => <MenuItem key={p.id} value={p.id}>{p.nombre} ({formatearFecha(p.fechaInicio)})</MenuItem>)}
          </TextField>
        )}
      </Box>

      {enviados.length === 0 && (
        <Typography color="text.secondary">No tiene planes enviados: en la app solo ve los planes enviados.</Typography>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {planId !== '' && !registros && !error && <CircularProgress size={24} />}
      {registros && registros.length === 0 && (
        <Typography color="text.secondary">Todavía no anotó nada en {plan?.nombre}.</Typography>
      )}

      {registros && registros.length > 0 && (
        <Box sx={{ overflowX: 'auto' }}>
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', minWidth: 520,
            '& td, & th': { borderBottom: '1px solid #f1f5f9', py: 1, px: 1, textAlign: 'center', fontSize: '0.875rem' },
            '& td:first-of-type, & th:first-of-type': { textAlign: 'left' } }}>
            <thead>
              <tr>
                <Box component="th" sx={{ color: '#475569' }}>Ejercicio</Box>
                {Array.from({ length: semanas }, (_, i) => (
                  <Box component="th" key={i} sx={{ color: '#475569' }}>S{i + 1}</Box>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from(porDia.entries()).map(([dia, ejercicios]) => (
                <React.Fragment key={dia}>
                  <tr>
                    <Box component="td" colSpan={semanas + 1} sx={{ fontWeight: 700, bgcolor: '#f8fafc' }}>{dia}</Box>
                  </tr>
                  {Array.from(ejercicios.entries()).map(([epId, e]) => (
                    <tr key={epId}>
                      <td>{e.nombre}</td>
                      {Array.from({ length: semanas }, (_, i) => {
                        const r = e.porSemana.get(i + 1);
                        return (
                          <td key={i}>
                            {r && (
                              <Tooltip title={`Anotado el ${fechaHora(r.fechaActualizacion)}${r.comentario ? ` · "${r.comentario}"` : ''}`}>
                                <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                                  {r.hecho && <CheckIcon sx={{ fontSize: 16, color: 'success.main' }} />}
                                  {r.kgUsados != null && <span>{Number(r.kgUsados)} kg</span>}
                                  {r.comentario && <ChatBubbleIcon sx={{ fontSize: 14, color: '#94a3b8' }} />}
                                </Box>
                              </Tooltip>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </Box>
        </Box>
      )}

      {comentarios.length > 0 && (
        <Box sx={{ mt: 2.5 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Comentarios</Typography>
          {comentarios.map((r) => (
            <Box key={`${r.ejercicioPlanificadoId}-${r.numeroSemana}`} sx={{ py: 1, borderTop: '1px solid #f1f5f9' }}>
              <Typography variant="body2">“{r.comentario}”</Typography>
              <Typography variant="caption" color="text.secondary">
                {r.ejercicio} · {r.diaSemana} · semana {r.numeroSemana} · {fechaHora(r.fechaActualizacion)}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
};

export default FichaAlumno;
