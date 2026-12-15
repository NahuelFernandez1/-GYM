import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Checkbox, Chip, CircularProgress,
  FormControlLabel, IconButton, Paper, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PlayCircleIcon from '@mui/icons-material/PlayCircle';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutlineOutlined';
import {
  alumnoApi, DiaAlumno, EjercicioAlumno, FijoAlumno, mensajeDeError, PlanAlumno, Registro,
} from './apiAlumno';
import VideoDialog from './VideoDialog';
import { formatearFecha } from '../utils/fechas';

const NOMBRE_BLOQUE: Record<FijoAlumno['tipoBloque'], string> = {
  MOVILIDAD: 'Movilidad',
  ACTIVACION: 'Activación',
};

/** La rutina del alumno: elige semana y dia, ve cada ejercicio con su video y anota. */
const Rutina: React.FC = () => {
  const [plan, setPlan] = useState<PlanAlumno | null>(null);
  const [cargando, setCargando] = useState(true);
  const [sinConexion, setSinConexion] = useState(false);
  const [error, setError] = useState('');
  const [semana, setSemana] = useState(1);
  const [dia, setDia] = useState(0);
  const [video, setVideo] = useState<{ id: string; titulo: string } | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const p = await alumnoApi.plan();
      setPlan(p);
      setSinConexion(false);
      if (p) setSemana(p.semanaActual);
    } catch (e: any) {
      const guardado = alumnoApi.planGuardado();
      if (!e?.response && guardado) {
        setPlan(guardado);
        setSemana(guardado.semanaActual);
        setSinConexion(true);
      } else {
        setError(mensajeDeError(e, 'No se pudo cargar tu rutina.'));
      }
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  /** Pone el registro nuevo dentro del plan (sin volver a pedirlo) y lo guarda para offline. */
  const alGuardar = (ejercicioId: number, numeroSemana: number, registro: Registro | null) => {
    setPlan((p) => {
      if (!p) return p;
      const nuevo: PlanAlumno = {
        ...p,
        dias: p.dias.map((d) => ({
          ...d,
          ejercicios: d.ejercicios.map((e) => e.id !== ejercicioId ? e : {
            ...e,
            semanas: e.semanas.map((s) => s.numeroSemana !== numeroSemana ? s : { ...s, registro }),
          }),
        })),
      };
      alumnoApi.guardarPlanLocal(nuevo);
      return nuevo;
    });
  };

  if (cargando) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  }
  if (error) {
    return (
      <Alert severity="error" action={<Button color="inherit" size="small" onClick={cargar}>Reintentar</Button>}>
        {error}
      </Alert>
    );
  }
  if (!plan) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }} elevation={1}>
        <FitnessCenterVacio />
        <Typography variant="h6" sx={{ mt: 1 }}>Todavía no tenés una rutina</Typography>
        <Typography variant="body2" color="text.secondary">
          Cuando tu profe te mande el plan, lo vas a ver acá.
        </Typography>
      </Paper>
    );
  }

  const diaActual: DiaAlumno | undefined = plan.dias[Math.min(dia, plan.dias.length - 1)];
  const soloLectura = plan.vencido || sinConexion;

  return (
    <Box>
      {sinConexion && (
        <Alert severity="info" sx={{ mb: 1.5 }}
          action={<Button color="inherit" size="small" onClick={cargar}>Reintentar</Button>}>
          Sin conexión: te mostramos lo último que cargaste. Para anotar necesitás internet.
        </Alert>
      )}
      {plan.vencido && (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          Tu plan terminó el {formatearFecha(plan.fechaFin)}. Lo podés seguir viendo, pero para anotar
          pedile uno nuevo a tu profe.
        </Alert>
      )}

      <Paper elevation={1} sx={{ p: 2, mb: 1.5 }}>
        <Typography variant="h6" sx={{ lineHeight: 1.2 }}>{plan.nombre}</Typography>
        <Typography variant="body2" color="text.secondary">
          {formatearFecha(plan.fechaInicio)} al {formatearFecha(plan.fechaFin)}
          {!plan.vencido && ` · Hoy: semana ${plan.semanaActual} de ${plan.cantidadSemanas}`}
        </Typography>

        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5, mb: 0.75, fontWeight: 600 }}>
          SEMANA
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', pb: 0.5 }}>
          {Array.from({ length: plan.cantidadSemanas }, (_, i) => i + 1).map((s) => (
            <Chip
              key={s}
              label={s}
              onClick={() => setSemana(s)}
              color={s === semana ? 'primary' : 'default'}
              variant={s === semana ? 'filled' : 'outlined'}
              sx={{ minWidth: 44, fontSize: '0.95rem',
                ...(s === plan.semanaActual && s !== semana && !plan.vencido
                  ? { borderColor: 'primary.main', borderWidth: 2 } : {}) }}
            />
          ))}
        </Box>
      </Paper>

      {plan.ejerciciosFijos.length > 0 && (
        <BloquesFijos fijos={plan.ejerciciosFijos} verVideo={(id, titulo) => setVideo({ id, titulo })} />
      )}

      {plan.dias.length > 0 && (
        <Paper elevation={1} sx={{ mb: 1.5 }}>
          <Tabs value={Math.min(dia, plan.dias.length - 1)} onChange={(_, v) => setDia(v)}
            variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile>
            {plan.dias.map((d) => <Tab key={d.id} label={d.diaSemana} sx={{ fontWeight: 700 }} />)}
          </Tabs>
        </Paper>
      )}

      {diaActual && (
        <>
          <ProgresoDia dia={diaActual} semana={semana} />
          {diaActual.notas && <Alert severity="info" icon={false} sx={{ mb: 1.5 }}>{diaActual.notas}</Alert>}
          {diaActual.ejercicios.map((e, i) => {
            const circuitoAnterior = i > 0 ? diaActual.ejercicios[i - 1].circuito : undefined;
            const nuevoCircuito = e.circuito && e.circuito !== circuitoAnterior;
            return (
              <React.Fragment key={e.id}>
                {nuevoCircuito && (
                  <Typography variant="overline" color="text.secondary" component="p"
                    sx={{ fontWeight: 700, mt: i > 0 ? 1 : 0, ml: 0.5 }}>
                    Circuito {e.circuito}
                  </Typography>
                )}
                <TarjetaEjercicio
                  key={`${e.id}-${semana}`}
                  ejercicio={e}
                  semana={semana}
                  soloLectura={soloLectura}
                  verVideo={(id) => setVideo({ id, titulo: e.nombre })}
                  alGuardar={alGuardar}
                />
              </React.Fragment>
            );
          })}
          {diaActual.ejercicios.length === 0 && (
            <Typography color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>Este día no tiene ejercicios.</Typography>
          )}
        </>
      )}

      <VideoDialog video={video} onClose={() => setVideo(null)} />
    </Box>
  );
};

const FitnessCenterVacio = () => (
  <Box sx={{ width: 64, height: 64, borderRadius: '50%', bgcolor: '#dcfce7', mx: 'auto',
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }}>💪</Box>
);

const ProgresoDia: React.FC<{ dia: DiaAlumno; semana: number }> = ({ dia, semana }) => {
  const total = dia.ejercicios.length;
  if (total === 0) return null;
  const hechos = dia.ejercicios.filter((e) => e.semanas.find((s) => s.numeroSemana === semana)?.registro?.hecho).length;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, px: 0.5 }}>
      <Box sx={{ flex: 1, height: 8, bgcolor: '#e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
        <Box sx={{ width: `${(hechos / total) * 100}%`, height: '100%', bgcolor: 'primary.main', transition: 'width .3s' }} />
      </Box>
      <Typography variant="caption" sx={{ fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
        {hechos} de {total} hechos
      </Typography>
    </Box>
  );
};

const BloquesFijos: React.FC<{ fijos: FijoAlumno[]; verVideo: (id: string, titulo: string) => void }> = ({ fijos, verVideo }) => {
  const bloques = (['MOVILIDAD', 'ACTIVACION'] as const)
    .map((tipo) => ({ tipo, items: fijos.filter((f) => f.tipoBloque === tipo) }))
    .filter((b) => b.items.length > 0);
  return (
    <Box sx={{ mb: 1.5 }}>
      {bloques.map((b) => (
        <Accordion key={b.tipo} disableGutters elevation={1} sx={{ '&:before': { display: 'none' }, mb: 1, borderRadius: '14px !important' }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography sx={{ fontWeight: 700 }}>{NOMBRE_BLOQUE[b.tipo]}</Typography>
            <Typography color="text.secondary" sx={{ ml: 1 }}>· {b.items.length} ejercicios</Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 0 }}>
            {b.items.map((f, i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1,
                borderTop: i > 0 ? '1px solid #f1f5f9' : 'none' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{f.nombre}</Typography>
                  {f.seriesReps && <Typography variant="caption" color="text.secondary">{f.seriesReps}</Typography>}
                </Box>
                {f.videoId && (
                  <IconButton color="primary" aria-label={`Ver video de ${f.nombre}`} onClick={() => verVideo(f.videoId!, f.nombre)}>
                    <PlayCircleIcon />
                  </IconButton>
                )}
              </Box>
            ))}
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  );
};

/** "3 series × 10 reps · RIR 2" con lo que haya cargado. */
function textoPrescripcion(series: number | null, reps: string | null, rir: string | null): string {
  const partes: string[] = [];
  if (series && reps) partes.push(`${series} × ${reps}`);
  else if (series) partes.push(`${series} series`);
  else if (reps) partes.push(`${reps} reps`);
  if (rir) partes.push(`RIR ${rir}`);
  return partes.join(' · ');
}

interface TarjetaProps {
  ejercicio: EjercicioAlumno;
  semana: number;
  soloLectura: boolean;
  verVideo: (id: string) => void;
  alGuardar: (ejercicioId: number, semana: number, registro: Registro | null) => void;
}

const TarjetaEjercicio: React.FC<TarjetaProps> = ({ ejercicio, semana, soloLectura, verVideo, alGuardar }) => {
  const s = ejercicio.semanas.find((x) => x.numeroSemana === semana);
  const registro = s?.registro ?? null;

  const [hecho, setHecho] = useState(registro?.hecho ?? false);
  const [kg, setKg] = useState(registro?.kgUsados != null ? String(registro.kgUsados) : '');
  const [comentario, setComentario] = useState(registro?.comentario ?? '');
  const [verComentario, setVerComentario] = useState(!!registro?.comentario);
  const [verDescripcion, setVerDescripcion] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [estado, setEstado] = useState<'' | 'ok' | 'error'>('');
  const [mensaje, setMensaje] = useState('');

  const kgNumero = kg.trim() === '' ? null : Number(kg.replace(',', '.'));
  const kgInvalido = kgNumero !== null && (Number.isNaN(kgNumero) || kgNumero < 0 || kgNumero > 9999.99);

  const cambiado = useMemo(() =>
    hecho !== (registro?.hecho ?? false)
    || kgNumero !== (registro?.kgUsados != null ? Number(registro.kgUsados) : null)
    || comentario.trim() !== (registro?.comentario ?? ''),
  [hecho, kgNumero, comentario, registro]);

  const guardar = async (hechoAGuardar = hecho) => {
    if (kgInvalido) return;
    setGuardando(true);
    setEstado('');
    try {
      const r = await alumnoApi.anotar({
        ejercicioPlanificadoId: ejercicio.id,
        numeroSemana: semana,
        hecho: hechoAGuardar,
        kgUsados: kgNumero,
        comentario: comentario.trim() || null,
      });
      alGuardar(ejercicio.id, semana, r);
      setEstado('ok');
    } catch (e) {
      setEstado('error');
      setMensaje(mensajeDeError(e, 'No se pudo guardar.'));
    } finally {
      setGuardando(false);
    }
  };

  // Tildar "Lo hice" guarda en el momento (es lo mas comun en el gimnasio).
  const tildar = (valor: boolean) => {
    setHecho(valor);
    guardar(valor);
  };

  const prescripcion = s ? textoPrescripcion(s.series, s.reps, s.rir) : '';

  return (
    <Paper elevation={1} sx={{ p: 2, mb: 1.25, borderLeft: hecho ? '4px solid #16a34a' : '4px solid transparent' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.25 }}>{ejercicio.nombre}</Typography>
          {prescripcion && (
            <Typography sx={{ fontWeight: 600, color: 'primary.dark', mt: 0.25 }}>{prescripcion}</Typography>
          )}
          {s?.notasPeso && <Typography variant="body2" color="text.secondary">{s.notasPeso}</Typography>}
          {ejercicio.descripcion && (
            <Typography variant="caption" color="text.secondary" component="p"
              onClick={() => setVerDescripcion((v) => !v)}
              sx={{ mt: 0.5, cursor: 'pointer', ...(verDescripcion ? {} : {
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }) }}>
              {ejercicio.descripcion}
            </Typography>
          )}
        </Box>
        {ejercicio.videoId && (
          <Button size="small" startIcon={<PlayCircleIcon />} onClick={() => verVideo(ejercicio.videoId!)}
            sx={{ flexShrink: 0 }}>
            Video
          </Button>
        )}
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
        <FormControlLabel
          disabled={soloLectura || guardando}
          control={<Checkbox checked={hecho} onChange={(e) => tildar(e.target.checked)}
            icon={<CheckCircleIcon sx={{ color: '#cbd5e1' }} />} checkedIcon={<CheckCircleIcon />} />}
          label={<Typography sx={{ fontWeight: 600 }}>Lo hice</Typography>}
          sx={{ mr: 'auto' }}
        />
        <TextField
          size="small" label="Kg" value={kg} disabled={soloLectura}
          onChange={(e) => setKg(e.target.value.replace(/[^0-9.,]/g, ''))}
          error={kgInvalido}
          slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 7 } }}
          sx={{ width: 96 }}
        />
        {!verComentario && !soloLectura && (
          <IconButton aria-label="Agregar comentario" onClick={() => setVerComentario(true)}>
            <ChatBubbleOutlineIcon />
          </IconButton>
        )}
      </Box>

      {(verComentario || (soloLectura && comentario)) && (
        <TextField
          size="small" fullWidth multiline minRows={1} maxRows={4} disabled={soloLectura}
          label="Comentario para tu profe" value={comentario}
          onChange={(e) => setComentario(e.target.value.slice(0, 500))}
          sx={{ mt: 1.25 }}
        />
      )}

      {!soloLectura && (cambiado || guardando || estado) && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1, mt: 1.25 }}>
          {estado === 'ok' && !cambiado && <Typography variant="caption" color="success.main" sx={{ fontWeight: 700 }}>Guardado ✓</Typography>}
          {estado === 'error' && <Typography variant="caption" color="error">{mensaje}</Typography>}
          {(cambiado || guardando) && (
            <Button size="small" variant="contained" disabled={guardando || kgInvalido} onClick={() => guardar()}>
              {guardando ? <CircularProgress size={18} color="inherit" /> : 'Guardar'}
            </Button>
          )}
        </Box>
      )}
    </Paper>
  );
};

export default Rutina;
