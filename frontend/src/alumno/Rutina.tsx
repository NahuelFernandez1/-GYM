import React, { useEffect, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { alumnoApi, DiaAlumno, EjercicioAlumno, FijoAlumno, mensajeDeError, NOMBRE_ALUMNO_KEY, PlanAlumno } from './apiAlumno';
import { usePlanAlumno } from './planAlumno';
import {
  Aviso, BotonCerrar, botonVerde, C, HojaInferior, IconoCheck, IconoPlay, indicado, iniciales, kgTexto, Logo, TITULO, tarjeta,
} from './comun';
import { formatearFecha } from '../utils/fechas';
import { useNavigate } from 'react-router-dom';

const NOMBRE_BLOQUE: Record<FijoAlumno['tipoBloque'], string> = {
  MOVILIDAD: 'Movilidad y calentamiento',
  ACTIVACION: 'Activación y core',
};

/** "CF1" -> "Circuito 1"; otro nombre se muestra tal cual. */
function tituloCircuito(cf: string): string {
  const n = cf.match(/^CF\s*(\d+)$/i);
  return n ? `Circuito ${n[1]}` : `Circuito ${cf}`;
}

/** Ejercicios seguidos del mismo circuito, en el orden del plan. */
function agrupar(ejercicios: EjercicioAlumno[]): { cf: string | null; ejercicios: EjercicioAlumno[] }[] {
  const grupos: { cf: string | null; ejercicios: EjercicioAlumno[] }[] = [];
  ejercicios.forEach((e) => {
    const cf = e.circuito?.trim() || null;
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.cf === cf) ultimo.ejercicios.push(e);
    else grupos.push({ cf, ejercicios: [e] });
  });
  return grupos;
}

interface VideoAbierto { nombre: string; detalle: string; videoId: string | null; videoUrl: string | null; nota: string | null }

const Rutina: React.FC = () => {
  const { plan, cargando, error, sinConexion, recargar } = usePlanAlumno();
  const navigate = useNavigate();
  const [semana, setSemana] = useState<number | null>(null);
  const [dia, setDia] = useState(0);
  const [anotando, setAnotando] = useState<EjercicioAlumno | null>(null);
  const [video, setVideo] = useState<VideoAbierto | null>(null);
  const nombre = localStorage.getItem(NOMBRE_ALUMNO_KEY) || '';

  // Arranca en la semana de hoy.
  useEffect(() => {
    if (plan && semana === null) setSemana(plan.semanaActual);
  }, [plan, semana]);

  const encabezado = (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2.5, pt: 2.5, pb: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Logo alto={20} />
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          <Box component="span" sx={{ fontSize: 12, color: C.gris }}>Hola,</Box>
          <Box component="span" sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 16 }}>{nombre || 'alumno'}</Box>
        </Box>
      </Box>
      <Box component="button" type="button" aria-label="Tu perfil" onClick={() => navigate('/alumno/perfil')}
        sx={{ width: 44, height: 44, borderRadius: 999, border: 'none', bgcolor: C.verdeClaro, color: C.verdeOscuro,
          fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>
        {iniciales(nombre)}
      </Box>
    </Box>
  );

  if (cargando && !plan) {
    return <>{encabezado}<Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box></>;
  }
  if (error) {
    return <>{encabezado}<Box sx={{ px: 2.5 }}><Aviso tono="error" accion={{ texto: 'Reintentar', onClick: recargar }}>{error}</Aviso></Box></>;
  }
  if (!plan) {
    return (
      <>
        {encabezado}
        <Box sx={{ ...tarjeta, mx: 2.5, p: 3, textAlign: 'center' }}>
          <Box sx={{ fontSize: 36, mb: 1 }} aria-hidden>💪</Box>
          <Box sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 18, mb: 0.5 }}>Tu profe todavía no te cargó un plan</Box>
          <Box sx={{ color: C.gris, fontSize: 14 }}>Cuando te lo mande, lo vas a ver acá.</Box>
        </Box>
      </>
    );
  }

  const s = semana ?? plan.semanaActual;
  const diaActual: DiaAlumno | undefined = plan.dias[Math.min(dia, plan.dias.length - 1)];
  const soloLectura = plan.vencido || sinConexion;
  const fijos = (['MOVILIDAD', 'ACTIVACION'] as const)
    .map((tipo) => ({ tipo, items: plan.ejerciciosFijos.filter((f) => f.tipoBloque === tipo) }))
    .filter((b) => b.items.length > 0);

  const total = diaActual?.ejercicios.length ?? 0;
  const hechos = diaActual?.ejercicios.filter((e) => e.semanas.find((x) => x.numeroSemana === s)?.registro?.hecho).length ?? 0;

  return (
    <>
      {encabezado}

      {(sinConexion || plan.vencido || plan.porEmpezar) && (
        <Box sx={{ px: 2.5, pb: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {sinConexion && (
            <Aviso tono="info" accion={{ texto: 'Reintentar', onClick: recargar }}>
              Sin conexión: te mostramos lo último que cargaste. Para anotar necesitás internet.
            </Aviso>
          )}
          {plan.porEmpezar && (
            <Aviso tono="info">
              Tu plan empieza el {formatearFecha(plan.fechaInicio)}. Ya lo podés ir mirando.
            </Aviso>
          )}
          {plan.vencido && (
            <Aviso tono="alerta">
              Tu plan terminó el {formatearFecha(plan.fechaFin)}. Lo podés ver, pero para anotar pedile uno nuevo a tu profe.
            </Aviso>
          )}
        </Box>
      )}

      {/* Tarjeta del plan con el selector de semana */}
      <Box sx={{ mx: 2.5, bgcolor: C.oscuro, borderRadius: '20px', px: 2.5, py: 2.25, color: '#fff', display: 'flex', flexDirection: 'column', gap: 1.75 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0 }}>
            <Box component="span" sx={{ fontSize: 12, color: '#86efac', fontWeight: 500 }}>Tu plan</Box>
            <Box component="span" sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 20, overflowWrap: 'anywhere' }}>{plan.nombre}</Box>
            <Box component="span" sx={{ fontSize: 13, color: '#cbd5e1' }}>
              Del {formatearFecha(plan.fechaInicio).slice(0, 5)} al {formatearFecha(plan.fechaFin).slice(0, 5)}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, bgcolor: C.oscuro2, borderRadius: 999, p: 0.25, flexShrink: 0 }}>
            <Box component="button" type="button" aria-label="Semana anterior" disabled={s <= 1} onClick={() => setSemana(s - 1)}
              sx={{ width: 44, height: 44, border: 'none', bgcolor: 'transparent', color: '#fff', fontSize: 20, borderRadius: 999,
                cursor: 'pointer', '&:disabled': { opacity: 0.3, cursor: 'default' } }}>‹</Box>
            <Box component="span" aria-live="polite" sx={{ fontSize: 13, fontWeight: 600, minWidth: 74, textAlign: 'center' }}>
              Semana {s} de {plan.cantidadSemanas}
            </Box>
            <Box component="button" type="button" aria-label="Semana siguiente" disabled={s >= plan.cantidadSemanas} onClick={() => setSemana(s + 1)}
              sx={{ width: 44, height: 44, border: 'none', bgcolor: 'transparent', color: '#fff', fontSize: 20, borderRadius: 999,
                cursor: 'pointer', '&:disabled': { opacity: 0.3, cursor: 'default' } }}>›</Box>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 0.75 }} aria-hidden>
          {Array.from({ length: plan.cantidadSemanas }, (_, i) => (
            <Box key={i} sx={{ flex: 1, height: 6, borderRadius: 999,
              bgcolor: i + 1 < s ? '#22c55e' : i + 1 === s ? '#86efac' : '#334155' }} />
          ))}
        </Box>
      </Box>

      {/* Dias */}
      {plan.dias.length > 0 && (
        <Box sx={{ display: 'flex', gap: 1, px: 2.5, pt: 2, pb: 0.5, overflowX: 'auto' }}>
          {plan.dias.map((d, i) => {
            const activo = i === Math.min(dia, plan.dias.length - 1);
            return (
              <Box key={d.id} component="button" type="button" onClick={() => setDia(i)} aria-pressed={activo}
                sx={{ flex: '1 0 auto', minWidth: 80, height: 48, borderRadius: '14px', fontFamily: 'Inter, sans-serif', fontSize: 14,
                  cursor: 'pointer', px: 1.5,
                  ...(activo
                    ? { border: 'none', bgcolor: C.oscuro, color: '#fff', fontWeight: 600 }
                    : { border: `1px solid ${C.borde}`, bgcolor: '#fff', color: '#334155', fontWeight: 500 }) }}>
                {d.diaSemana}
              </Box>
            );
          })}
        </Box>
      )}

      {/* Progreso del dia */}
      {total > 0 && (
        <Box sx={{ px: 2.5, pt: 1.25, display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box sx={{ flex: 1, height: 8, borderRadius: 999, bgcolor: C.borde, overflow: 'hidden' }}>
            <Box sx={{ height: 8, borderRadius: 999, bgcolor: C.verde, width: `${Math.round((hechos * 100) / total)}%`, transition: 'width .3s' }} />
          </Box>
          <Box component="span" sx={{ fontSize: 12, color: C.grisOscuro, fontWeight: 600, whiteSpace: 'nowrap' }}>
            {hechos} de {total} hechos
          </Box>
        </Box>
      )}

      {/* Bloques fijos */}
      {fijos.map((b) => (
        <Box key={b.tipo} sx={{ px: 2.5, pt: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Box component="span" sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 16 }}>{NOMBRE_BLOQUE[b.tipo]}</Box>
            <Box component="span" sx={{ fontSize: 12, color: C.gris }}>{b.items.length} ejercicios</Box>
          </Box>
          <Box sx={{ ...tarjeta, borderRadius: '16px', display: 'flex', flexDirection: 'column' }}>
            {b.items.map((f, i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, pl: 2, pr: 1, py: 0.5, minHeight: 52,
                borderBottom: i < b.items.length - 1 ? `1px solid ${C.bordeSuave}` : 'none' }}>
                <Box component="span" sx={{ fontSize: 14, flex: 1 }}>{f.nombre}</Box>
                {f.seriesReps && <Box component="span" sx={{ fontSize: 13, color: C.grisOscuro, whiteSpace: 'nowrap' }}>{f.seriesReps}</Box>}
                {(f.videoId || f.videoUrl) ? (
                  <Box component="button" type="button" aria-label={`Ver video de ${f.nombre}`}
                    onClick={() => setVideo({ nombre: f.nombre, detalle: `${NOMBRE_BLOQUE[f.tipoBloque]}${f.seriesReps ? ` · ${f.seriesReps}` : ''}`,
                      videoId: f.videoId, videoUrl: f.videoUrl, nota: null })}
                    sx={{ width: 44, height: 44, borderRadius: 999, border: 'none', bgcolor: C.azulClaro, color: C.azul, display: 'flex',
                      alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
                    <IconoPlay />
                  </Box>
                ) : <Box sx={{ width: 44, flexShrink: 0 }} />}
              </Box>
            ))}
          </Box>
        </Box>
      ))}

      {/* Ejercicios del dia, por circuito */}
      {diaActual?.notas && (
        <Box sx={{ px: 2.5, pt: 2 }}><Aviso tono="info">{diaActual.notas}</Aviso></Box>
      )}
      {diaActual && agrupar(diaActual.ejercicios).map((g, gi) => (
        <Box key={gi} sx={{ px: 2.5, pt: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            {g.cf && (
              <Box component="span" sx={{ height: 28, px: 1, borderRadius: '8px', bgcolor: C.verdeClaro, color: C.verdeOscuro,
                fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center' }}>{g.cf}</Box>
            )}
            <Box component="span" sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 16 }}>
              {g.cf ? tituloCircuito(g.cf) : 'Ejercicios'}
            </Box>
          </Box>
          {g.ejercicios.map((e) => (
            <TarjetaEjercicio key={e.id} ejercicio={e} semana={s} soloLectura={soloLectura}
              anotar={() => setAnotando(e)}
              verVideo={() => {
                const sem = e.semanas.find((x) => x.numeroSemana === s);
                setVideo({ nombre: e.nombre, detalle: `Indicado: ${indicado(sem?.series ?? null, sem?.reps ?? null, sem?.rir)}`,
                  videoId: e.videoId, videoUrl: e.videoUrl, nota: sem?.notasPeso ?? null });
              }} />
          ))}
        </Box>
      ))}
      {diaActual && diaActual.ejercicios.length === 0 && (
        <Box sx={{ textAlign: 'center', color: C.gris, py: 4 }}>Este día no tiene ejercicios.</Box>
      )}
      <Box sx={{ height: 24 }} />

      <HojaAnotar plan={plan} ejercicio={anotando} semana={s} onClose={() => setAnotando(null)} />
      <HojaVideo video={video} onClose={() => setVideo(null)} />
    </>
  );
};

// ---- Tarjeta de un ejercicio ----

const TarjetaEjercicio: React.FC<{
  ejercicio: EjercicioAlumno; semana: number; soloLectura: boolean; anotar: () => void; verVideo: () => void;
}> = ({ ejercicio: e, semana, soloLectura, anotar, verVideo }) => {
  const { actualizarRegistro } = usePlanAlumno();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const sem = e.semanas.find((x) => x.numeroSemana === semana);
  const reg = sem?.registro ?? null;
  const previo = e.semanas.find((x) => x.numeroSemana === semana - 1)?.registro;
  const hecho = !!reg?.hecho;
  const dosis = indicado(sem?.series ?? null, sem?.reps ?? null);

  // El boton redondo marca o desmarca, conservando los kilos y el comentario.
  const tildar = async () => {
    if (soloLectura || guardando) return;
    setGuardando(true);
    setError('');
    try {
      const r = await alumnoApi.anotar({
        ejercicioPlanificadoId: e.id, numeroSemana: semana, hecho: !hecho,
        kgUsados: reg?.kgUsados ?? null, comentario: reg?.comentario ?? null,
      });
      actualizarRegistro(e.id, semana, r);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo guardar.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Box sx={{ bgcolor: '#fff', border: hecho ? '1px solid #86efac' : `1px solid ${C.borde}`, borderRadius: '16px',
      pl: 2, pr: 1.75, py: 1.75, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="span" sx={{ fontSize: 15, fontWeight: 600 }}>{e.nombre}</Box>
          {(dosis || sem?.rir) && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
              {dosis && <Box component="span" sx={{ bgcolor: C.bordeSuave, color: C.texto, fontSize: 13, fontWeight: 600, px: 1, py: 0.5, borderRadius: '8px' }}>{dosis}</Box>}
              {sem?.rir && <Box component="span" sx={{ bgcolor: '#fef3c7', color: '#92400e', fontSize: 12, fontWeight: 600, px: 1, py: 0.5, borderRadius: '8px' }}>RIR {sem.rir}</Box>}
            </Box>
          )}
          {(e.videoId || e.videoUrl) && (
            <Box component="button" type="button" onClick={verVideo}
              sx={{ alignSelf: 'flex-start', height: 40, pl: 1.25, pr: 1.75, borderRadius: 999, border: 'none', bgcolor: C.azulClaro,
                color: C.azul, fontFamily: 'Inter, sans-serif', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}>
              <Box component="span" sx={{ width: 24, height: 24, borderRadius: 999, bgcolor: C.azul, color: '#fff', display: 'flex',
                alignItems: 'center', justifyContent: 'center' }}><IconoPlay tam={10} /></Box>
              Ver cómo se hace
            </Box>
          )}
          {sem?.notasPeso && (
            <Box component="span" sx={{ fontSize: 13, color: C.grisOscuro }}>
              <Box component="span" sx={{ fontWeight: 600 }}>Nota del profe:</Box> {sem.notasPeso}
            </Box>
          )}
        </Box>
        <Box component="button" type="button" onClick={tildar} disabled={soloLectura || guardando}
          aria-label={`${hecho ? 'Desmarcar' : 'Marcar como hecho'} ${e.nombre}`} aria-pressed={hecho}
          sx={{ width: 44, height: 44, borderRadius: 999, flexShrink: 0, border: hecho ? 'none' : '2px solid #cbd5e1',
            bgcolor: hecho ? C.verde : '#fff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', opacity: guardando ? 0.6 : 1, '&:disabled': { cursor: 'default' } }}>
          {hecho && <IconoCheck />}
        </Box>
      </Box>

      {reg?.kgUsados != null ? (
        <Box component="button" type="button" onClick={anotar} disabled={soloLectura}
          sx={{ height: 44, borderRadius: '12px', border: 'none', bgcolor: C.verdeMuyClaro, color: C.verdeOscuro, fontFamily: 'Inter, sans-serif',
            fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1.75, cursor: 'pointer',
            '&:disabled': { cursor: 'default' } }}>
          <span>Hiciste {kgTexto(reg.kgUsados)} kg</span>
          {!soloLectura && <Box component="span" sx={{ fontSize: 13, fontWeight: 500 }}>Editar</Box>}
        </Box>
      ) : !soloLectura && (
        <Box component="button" type="button" onClick={anotar}
          sx={{ height: 44, borderRadius: '12px', border: '1.5px dashed #cbd5e1', bgcolor: '#fff', color: '#334155', fontFamily: 'Inter, sans-serif',
            fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1.75, cursor: 'pointer' }}>
          <span>+ Anotar kilos</span>
          {previo?.kgUsados != null && (
            <Box component="span" sx={{ fontSize: 12, color: C.gris }}>Semana pasada: {kgTexto(previo.kgUsados)} kg</Box>
          )}
        </Box>
      )}
      {reg?.comentario && (
        <Box component="span" sx={{ fontSize: 13, color: C.grisOscuro }}>Tu comentario: “{reg.comentario}”</Box>
      )}
      {error && <Box role="alert" sx={{ fontSize: 13, color: '#b91c1c' }}>{error}</Box>}
    </Box>
  );
};

// ---- Panel para anotar kilos ----

const HojaAnotar: React.FC<{ plan: PlanAlumno; ejercicio: EjercicioAlumno | null; semana: number; onClose: () => void }> = (
  { ejercicio, semana, onClose },
) => {
  const { actualizarRegistro } = usePlanAlumno();
  const sem = ejercicio?.semanas.find((x) => x.numeroSemana === semana);
  const previo = ejercicio?.semanas.find((x) => x.numeroSemana === semana - 1)?.registro;
  const [kg, setKg] = useState('');
  const [comentario, setComentario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  // Al abrir: lo ya anotado, o los kilos de la semana pasada para arrancar.
  useEffect(() => {
    if (!ejercicio) return;
    const reg = sem?.registro;
    setKg(kgTexto(reg?.kgUsados ?? previo?.kgUsados ?? null));
    setComentario(reg?.comentario ?? '');
    setError('');
  }, [ejercicio]); // eslint-disable-line react-hooks/exhaustive-deps

  const numero = kg.trim() === '' ? null : Number(kg.replace(',', '.'));
  const invalido = numero !== null && (Number.isNaN(numero) || numero < 0 || numero > 9999.99);

  const sumar = (d: number) => {
    const actual = numero !== null && !Number.isNaN(numero) ? numero : 0;
    setKg(kgTexto(Math.max(0, Math.round((actual + d) * 100) / 100)));
  };

  const guardar = async () => {
    if (!ejercicio || invalido) return;
    setGuardando(true);
    setError('');
    try {
      const r = await alumnoApi.anotar({
        ejercicioPlanificadoId: ejercicio.id, numeroSemana: semana, hecho: true,
        kgUsados: numero, comentario: comentario.trim() || null,
      });
      actualizarRegistro(ejercicio.id, semana, r);
      onClose();
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo guardar.'));
    } finally {
      setGuardando(false);
    }
  };

  const botonPaso = {
    width: 56, height: 56, borderRadius: '14px', border: `1px solid ${C.borde}`, bgcolor: '#fff', fontSize: 22, color: C.texto,
    cursor: 'pointer', flexShrink: 0,
  };

  return (
    <HojaInferior abierta={!!ejercicio} onClose={onClose} titulo={ejercicio ? `Anotar ${ejercicio.nombre}` : ''}>
      {ejercicio && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box component="h2" sx={{ m: 0, fontFamily: TITULO, fontWeight: 700, fontSize: 18 }}>{ejercicio.nombre}</Box>
              <Box component="span" sx={{ fontSize: 13, color: C.grisOscuro }}>
                Indicado: {indicado(sem?.series ?? null, sem?.reps ?? null, sem?.rir) || '—'} · Semana {semana}
              </Box>
            </Box>
            <BotonCerrar onClick={onClose} />
          </Box>

          {previo?.kgUsados != null && (
            <Box sx={{ bgcolor: C.fondo, border: `1px solid ${C.borde}`, borderRadius: '12px', px: 1.75, py: 1.25, fontSize: 13, color: '#334155' }}>
              La semana pasada usaste <b>{kgTexto(previo.kgUsados)} kg</b>
            </Box>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="label" htmlFor="kg" sx={{ fontSize: 14, fontWeight: 600 }}>Kilos que usaste</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Box component="button" type="button" aria-label="Restar 2,5 kg" onClick={() => sumar(-2.5)} sx={botonPaso}>−</Box>
              <Box sx={{ flex: 1, height: 56, border: `2px solid ${invalido ? '#dc2626' : C.verde}`, borderRadius: '14px', display: 'flex',
                alignItems: 'center', justifyContent: 'center', gap: 0.75, boxSizing: 'border-box' }}>
                <Box component="input" id="kg" inputMode="decimal" value={kg} placeholder="0"
                  onChange={(ev: React.ChangeEvent<HTMLInputElement>) => setKg(ev.target.value.replace(/[^0-9.,]/g, '').slice(0, 7))}
                  sx={{ width: 90, border: 'none', outline: 'none', textAlign: 'right', fontFamily: TITULO, fontWeight: 700, fontSize: 24,
                    color: C.texto, bgcolor: 'transparent' }} />
                <Box component="span" sx={{ fontSize: 16, color: C.grisOscuro }}>kg</Box>
              </Box>
              <Box component="button" type="button" aria-label="Sumar 2,5 kg" onClick={() => sumar(2.5)} sx={botonPaso}>+</Box>
            </Box>
            {invalido && <Box component="span" sx={{ fontSize: 12, color: '#b91c1c' }}>Poné un número entre 0 y 9999.</Box>}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="label" htmlFor="coment" sx={{ fontSize: 14, fontWeight: 600 }}>
              Comentario para tu profe <Box component="span" sx={{ fontWeight: 400, color: C.gris }}>(opcional)</Box>
            </Box>
            <Box component="input" id="coment" value={comentario} maxLength={500} placeholder="Me costó la última serie"
              onChange={(ev: React.ChangeEvent<HTMLInputElement>) => setComentario(ev.target.value)}
              sx={{ height: 48, border: '1px solid #cbd5e1', borderRadius: '12px', px: 1.75, fontFamily: 'Inter, sans-serif', fontSize: 15,
                boxSizing: 'border-box', outline: 'none', '&:focus': { borderColor: C.verde } }} />
          </Box>

          {error && <Box role="alert" sx={{ fontSize: 14, color: '#b91c1c' }}>{error}</Box>}
          <Box component="button" type="button" onClick={guardar} disabled={guardando || invalido} sx={botonVerde}>
            {guardando ? 'Guardando…' : 'Guardar y marcar hecho'}
          </Box>
        </Box>
      )}
    </HojaInferior>
  );
};

// ---- Panel del video ----

const HojaVideo: React.FC<{ video: VideoAbierto | null; onClose: () => void }> = ({ video, onClose }) => {
  const idValido = !!video?.videoId && /^[A-Za-z0-9_-]{11}$/.test(video.videoId);
  return (
    <HojaInferior abierta={!!video} onClose={onClose} titulo={video ? `Video de ${video.nombre}` : ''}>
      {video && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box component="h2" sx={{ m: 0, fontFamily: TITULO, fontWeight: 700, fontSize: 18 }}>{video.nombre}</Box>
              <Box component="span" sx={{ fontSize: 13, color: C.grisOscuro }}>{video.detalle}</Box>
            </Box>
            <BotonCerrar onClick={onClose} etiqueta="Cerrar video" />
          </Box>

          {/* El iframe solo existe mientras el panel esta abierto: al cerrar, el video se corta. */}
          {idValido && (
            <Box sx={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', borderRadius: '16px', overflow: 'hidden', bgcolor: C.oscuro }}>
              <Box component="iframe"
                src={`https://www.youtube-nocookie.com/embed/${video.videoId}?rel=0&playsinline=1`}
                title={`Video: ${video.nombre}`}
                allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
            </Box>
          )}
          {!idValido && (
            <Box sx={{ bgcolor: C.fondo, border: `1px solid ${C.borde}`, borderRadius: '12px', px: 1.75, py: 1.25, fontSize: 13, color: '#334155' }}>
              Este video se mira en YouTube.
            </Box>
          )}

          {video.nota && (
            <Box sx={{ bgcolor: C.fondo, border: `1px solid ${C.borde}`, borderRadius: '12px', px: 1.75, py: 1.25, fontSize: 13, color: '#334155' }}>
              <b>Nota del profe:</b> {video.nota}
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 1.25 }}>
            {video.videoUrl && (
              <Box component="a" href={video.videoUrl} target="_blank" rel="noopener noreferrer"
                sx={{ flex: 1, height: 48, borderRadius: '14px', border: `1px solid ${C.borde}`, display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: 14, fontWeight: 500, color: '#334155', textDecoration: 'none' }}>
                Ver en YouTube
              </Box>
            )}
            <Box component="button" type="button" onClick={onClose} sx={{ ...botonVerde, flex: 1, height: 48, fontSize: 14 }}>
              Listo, a entrenar
            </Box>
          </Box>
        </Box>
      )}
    </HojaInferior>
  );
};

export default Rutina;
