import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Switch, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import { alumnoService, planificacionService } from '../services/api';
import { Alumno, PinGenerado, PlanConRegistros, Planificacion } from '../types';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatearFecha } from '../utils/fechas';
import { linkWhatsApp, numeroWhatsApp } from '../utils/whatsapp';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const TITULO = '"Plus Jakarta Sans", "Inter", sans-serif';
const tarjeta = { bgcolor: '#fff', border: '1px solid #e2e8f0', borderRadius: '20px', px: 3, py: 2.75 } as const;

/** Estado de la cuota segun el vencimiento del alumno (mismas reglas que la app del alumno). */
function estadoCuota(vence?: string): { texto: string; color: string } {
  if (!vence) return { texto: 'Sin datos', color: '#64748b' };
  const hoy = new Date();
  const [a, m, d] = vence.split('-').map(Number);
  const dias = Math.round((Date.UTC(a, m - 1, d) - Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000);
  if (dias < 0) return { texto: 'Vencida', color: '#b91c1c' };
  if (dias <= 7) return { texto: 'Pendiente', color: '#92400e' };
  return { texto: 'Al día', color: '#15803d' };
}

/** "Hoy, 08:12" / "Ayer, 21:40" / "12/12/2026 08:12". */
function cuando(valor?: string | null): string {
  if (!valor) return 'Nunca entró';
  const fecha = valor.slice(0, 10);
  const hora = valor.slice(11, 16);
  const hoy = new Date();
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ayer = new Date(hoy.getTime() - 86400000);
  if (fecha === iso(hoy)) return `Hoy, ${hora}`;
  if (fecha === iso(ayer)) return `Ayer, ${hora}`;
  return `${formatearFecha(fecha)} ${hora}`;
}

function iniciales(a: Alumno): string {
  return `${a.nombre?.[0] || ''}${a.apellido?.[0] || ''}`.toUpperCase() || 'A';
}

const Dato: React.FC<{ etiqueta: string; valor: React.ReactNode; color?: string }> = ({ etiqueta, valor, color }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, minWidth: 0 }}>
    <Typography component="span" sx={{ fontSize: 12, color: '#64748b' }}>{etiqueta}</Typography>
    <Typography component="span" sx={{ fontSize: 15, fontWeight: 500, color: color || '#0f172a', overflowWrap: 'anywhere' }}>{valor}</Typography>
  </Box>
);

/** Ficha del alumno para el profe: datos, acceso a la app (PIN por WhatsApp) y lo que registro. */
const FichaAlumno: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [alumno, setAlumno] = useState<Alumno | null>(null);
  const [plan, setPlan] = useState<PlanConRegistros | null | undefined>(undefined);
  const [error, setError] = useState('');

  const cargarAlumno = useCallback(async () => {
    if (!id) return;
    try {
      setAlumno((await alumnoService.getById(id)).data);
    } catch (e: any) {
      setError(e.response?.status === 404 ? 'No existe ese alumno.' : 'No se pudo cargar el alumno.');
    }
  }, [id]);

  // El plan que el alumno ve en la app, con lo que registró.
  const cargarPlan = useCallback(() => {
    if (!id) return;
    alumnoService.registros(id)
      .then((r) => setPlan(r.status === 204 || !r.data ? null : r.data))
      .catch(() => setPlan(null));
  }, [id]);

  useEffect(() => {
    cargarAlumno();
    cargarPlan();
  }, [cargarAlumno, cargarPlan]);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!alumno) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  const cuota = estadoCuota(alumno.fechaVencimientoCuota);
  const mesCuota = alumno.fechaVencimientoCuota ? MESES[Number(alumno.fechaVencimientoCuota.slice(5, 7)) - 1] : '';
  const estadoTexto = alumno.estado === 'ACTIVO' ? 'activo' : alumno.estado === 'SUSPENDIDO' ? 'suspendido' : 'inactivo';

  return (
    <Box sx={{ maxWidth: 1240 }}>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/alumnos')} sx={{ mb: 1.5, color: '#64748b' }}>
        Alumnos
      </Button>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2.5, alignItems: 'start' }}>
        {/* Datos */}
        <Box sx={{ ...tarjeta, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
            <Box sx={{ width: 56, height: 56, borderRadius: 999, bgcolor: '#dcfce7', color: '#166534', display: 'flex', alignItems: 'center',
              justifyContent: 'center', fontWeight: 700, fontSize: 18, flexShrink: 0 }}>{iniciales(alumno)}</Box>
            <Box>
              <Typography sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 20 }}>{alumno.nombre} {alumno.apellido}</Typography>
              <Typography sx={{ fontSize: 13, color: '#475569' }}>
                Alumno {estadoTexto}{plan ? ` · ${plan.nombre}` : ''}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
            <Dato etiqueta="DNI" valor={alumno.dni || '—'} />
            <Dato etiqueta="Celular" valor={alumno.telefono || '—'} />
            <Dato etiqueta={mesCuota ? `Cuota de ${mesCuota}` : 'Cuota'} valor={cuota.texto} color={cuota.color} />
            <Dato etiqueta={plan?.vencido ? 'Último plan (vencido)' : 'Plan vigente'}
              valor={plan ? `${formatearFecha(plan.fechaInicio).slice(0, 5)} al ${formatearFecha(plan.fechaFin).slice(0, 5)}` : 'Sin plan enviado'} />
          </Box>
        </Box>

        <AccesoApp alumno={alumno} alCambiar={cargarAlumno} />

        <Box sx={{ gridColumn: '1 / -1' }}>
          <PlanesEnApp alumno={alumno} alCambiar={cargarPlan} />
        </Box>

        <Box sx={{ gridColumn: '1 / -1' }}>
          <Registros plan={plan} />
        </Box>
      </Box>
    </Box>
  );
};

// ---- Acceso a la app ----

const AccesoApp: React.FC<{ alumno: Alumno; alCambiar: () => void }> = ({ alumno, alCambiar }) => {
  const [generado, setGenerado] = useState<PinGenerado | null>(null);
  const [confirmar, setConfirmar] = useState<'' | 'enviar' | 'reset' | 'quitar'>('');
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState('');
  const [copiado, setCopiado] = useState(false);
  const tieneCelular = !!numeroWhatsApp(alumno.telefono);

  /**
   * Genera el PIN y abre WhatsApp con el mensaje. La ventana se abre antes de pedir el PIN
   * (en el mismo toque) para que el navegador no la bloquee como ventana emergente.
   */
  const generar = async (tipo: 'enviar' | 'reset') => {
    setError('');
    setCopiado(false);
    const ventana = tieneCelular ? window.open('', '_blank') : null;
    setTrabajando(true);
    try {
      const r = tipo === 'reset' ? await alumnoService.resetearPin(alumno.id!) : await alumnoService.darAcceso(alumno.id!);
      setGenerado(r.data);
      if (ventana) {
        ventana.opener = null; // que WhatsApp no tenga acceso a la pestaña del panel
        ventana.location.href = linkWhatsApp(r.data.telefono, r.data.mensaje);
      }
      alCambiar();
    } catch (e: any) {
      ventana?.close();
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
      setGenerado(null);
      alCambiar();
    } catch (e: any) {
      setError(e.response?.data?.error || 'No se pudo quitar el acceso.');
    } finally {
      setTrabajando(false);
    }
  };

  const copiar = async () => {
    if (!generado) return;
    try {
      await navigator.clipboard.writeText(generado.mensaje);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  const botonPrincipal = {
    height: 44, px: 2.25, borderRadius: '10px', fontWeight: 600, fontSize: 14, boxShadow: 'none',
  };

  return (
    <Box sx={{ ...tarjeta, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Typography sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 18 }}>Acceso a la app</Typography>
        <Box component="span" sx={{ fontSize: 12, fontWeight: 600, px: 1.25, py: 0.5, borderRadius: '8px',
          ...(alumno.accesoActivo ? { bgcolor: '#dcfce7', color: '#166534' } : { bgcolor: '#f1f5f9', color: '#475569' }) }}>
          {alumno.accesoActivo ? 'Activo' : 'Sin acceso'}
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
        <Dato etiqueta="Último ingreso" valor={alumno.accesoActivo ? cuando(alumno.ultimoIngresoApp) : '—'} />
        <Dato etiqueta="Ingresa con" valor="DNI + PIN" />
      </Box>

      {!alumno.dni && <Alert severity="warning">Cargale el DNI: lo necesita para entrar.</Alert>}
      {!tieneCelular && (
        <Alert severity="info">
          {alumno.telefono ? `El celular "${alumno.telefono}" no parece válido` : 'No tiene celular cargado'}: no se puede abrir
          WhatsApp directo. Vas a poder copiar el mensaje y mandárselo a mano.
        </Alert>
      )}
      {alumno.estado === 'INACTIVO' && <Alert severity="info">Está inactivo: no puede entrar hasta que vuelva a estar activo.</Alert>}
      {error && <Alert severity="error">{error}</Alert>}

      {generado && (
        <Box role="status" sx={{ bgcolor: '#fef3c7', border: '1px solid #fde68a', borderRadius: '12px', px: 1.75, py: 1.5 }}>
          <Typography sx={{ fontSize: 13, color: '#92400e', fontWeight: 600 }}>PIN generado: {generado.pin}</Typography>
          <Typography sx={{ fontSize: 12, color: '#92400e' }}>
            Se muestra solo ahora.{tieneCelular ? ' Si WhatsApp no se abrió, usá el botón de abajo.' : ' Copiá el mensaje y mandáselo.'}
          </Typography>
        </Box>
      )}

      <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
        {!generado ? (
          <>
            <Button variant="contained" startIcon={<WhatsAppIcon />} disabled={trabajando || !alumno.dni} sx={botonPrincipal}
              onClick={() => (alumno.accesoActivo ? setConfirmar('enviar') : generar('enviar'))}>
              {tieneCelular ? 'Enviar acceso por WhatsApp' : 'Generar acceso'}
            </Button>
            {alumno.accesoActivo && (
              <Button variant="outlined" disabled={trabajando} onClick={() => setConfirmar('reset')}
                sx={{ ...botonPrincipal, fontWeight: 500, color: '#0f172a', borderColor: '#e2e8f0' }}>
                Resetear PIN
              </Button>
            )}
          </>
        ) : (
          <>
            {tieneCelular && (
              <Button variant="contained" startIcon={<WhatsAppIcon />} href={linkWhatsApp(generado.telefono, generado.mensaje)}
                target="_blank" rel="noopener noreferrer" sx={botonPrincipal}>
                Abrir WhatsApp
              </Button>
            )}
            <Button variant="outlined" startIcon={copiado ? <CheckIcon /> : <ContentCopyIcon />} onClick={copiar}
              sx={{ ...botonPrincipal, fontWeight: 500 }}>
              {copiado ? 'Copiado' : 'Copiar mensaje'}
            </Button>
            <Button onClick={() => setGenerado(null)} sx={{ ...botonPrincipal, fontWeight: 500, color: '#64748b' }}>Listo</Button>
          </>
        )}
      </Box>

      {generado && (
        <Box sx={{ bgcolor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', p: 1.75 }}>
          <Typography sx={{ fontSize: 12, color: '#64748b', fontWeight: 600, mb: 1 }}>
            {tieneCelular ? 'Mensaje (se abre WhatsApp con este texto)' : 'Mensaje para mandarle'}
          </Typography>
          <Typography sx={{ fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-line' }}>{generado.mensaje}</Typography>
        </Box>
      )}

      {alumno.accesoActivo && !generado && (
        <Box component="button" type="button" onClick={() => setConfirmar('quitar')} disabled={trabajando}
          sx={{ alignSelf: 'flex-start', border: 'none', bgcolor: 'transparent', color: '#b91c1c', fontSize: 13, cursor: 'pointer', p: 0 }}>
          Quitar acceso a la app
        </Box>
      )}

      <ConfirmDialog
        open={confirmar === 'enviar' || confirmar === 'reset'}
        titulo={confirmar === 'reset' ? '¿Resetear el PIN?' : '¿Mandar el acceso de nuevo?'}
        mensaje="Se genera un PIN nuevo: el anterior deja de funcionar y se cierra la sesión en sus celulares."
        textoConfirmar={confirmar === 'reset' ? 'Resetear PIN' : 'Generar y enviar'}
        colorConfirmar="primary"
        onConfirm={() => generar(confirmar === 'reset' ? 'reset' : 'enviar')}
        onClose={() => setConfirmar('')}
      />
      <ConfirmDialog
        open={confirmar === 'quitar'}
        titulo="¿Quitar el acceso a la app?"
        mensaje="No va a poder entrar hasta que le des acceso de nuevo. Lo que registró no se borra."
        textoConfirmar="Quitar acceso"
        onConfirm={quitar}
        onClose={() => setConfirmar('')}
      />
    </Box>
  );
};

// ---- Planes en la app ----

/** "dd/mm al dd/mm" con lo que haya cargado. */
function vigencia(p: Planificacion): string {
  const ini = p.fechaInicio ? formatearFecha(p.fechaInicio).slice(0, 5) : '—';
  const fin = p.fechaFin ? formatearFecha(p.fechaFin).slice(0, 5) : '—';
  return `${ini} al ${fin}`;
}

function hoyIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Qué planes ve el alumno en su app, con un interruptor por plan para mostrarlo u ocultarlo
 * sin mandar mail. La app muestra el vigente más reciente de los que están visibles.
 */
const PlanesEnApp: React.FC<{ alumno: Alumno; alCambiar: () => void }> = ({ alumno, alCambiar }) => {
  const [planes, setPlanes] = useState<Planificacion[] | null>(null);
  const [trabajando, setTrabajando] = useState<number | null>(null);
  const [error, setError] = useState('');

  const cargar = useCallback(() => {
    planificacionService.getByAlumno(alumno.id!)
      .then((r) => setPlanes(
        r.data
          .filter((p) => p.estado !== 'ARCHIVADA')
          .sort((a, b) => (b.fechaInicio || '').localeCompare(a.fechaInicio || '')),
      ))
      .catch(() => setPlanes([]));
  }, [alumno.id]);

  useEffect(() => { cargar(); }, [cargar]);

  const cambiar = async (p: Planificacion, visible: boolean) => {
    setTrabajando(p.id!);
    setError('');
    try {
      const r = await planificacionService.cambiarVisibleEnApp(p.id!, visible);
      setPlanes((lista) => (lista || []).map((x) => (x.id === p.id ? { ...x, visibleEnApp: r.data.visibleEnApp } : x)));
      alCambiar();
    } catch (e: any) {
      setError(e.response?.data?.error || 'No se pudo cambiar. Probá de nuevo.');
    } finally {
      setTrabajando(null);
    }
  };

  const hoy = hoyIso();
  const ningunoVisible = !!planes && planes.length > 0 && !planes.some((p) => p.visibleEnApp);

  return (
    <Box sx={{ ...tarjeta, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box>
        <Typography sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 18 }}>Planes en la app</Typography>
        <Typography sx={{ fontSize: 13, color: '#64748b' }}>
          Elegí qué plan ve en su app. No manda ningún mail; el mail se manda aparte desde la planificación.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}
      {planes === null && <CircularProgress size={22} />}
      {planes && planes.length === 0 && (
        <Typography sx={{ fontSize: 14, color: '#64748b' }}>Todavía no tiene planificaciones cargadas.</Typography>
      )}
      {ningunoVisible && alumno.accesoActivo && (
        <Alert severity="warning">Tiene acceso a la app pero no ve ningún plan: activá el que corresponda.</Alert>
      )}

      {planes && planes.map((p) => {
        const empiezaDespues = !!p.fechaInicio && p.fechaInicio > hoy;
        const terminado = !!p.fechaFin && p.fechaFin < hoy;
        const estadoTexto = !p.visibleEnApp
          ? 'No lo ve'
          : empiezaDespues ? `Lo ve (empieza el ${formatearFecha(p.fechaInicio).slice(0, 5)})`
          : terminado ? 'Lo ve (terminado)'
          : 'Lo ve en la app';
        return (
          <Box key={p.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1, borderTop: '1px solid #f1f5f9' }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: 'anywhere' }}>{p.nombre}</Typography>
              <Typography sx={{ fontSize: 13, color: '#64748b' }}>
                {vigencia(p)}{p.enviadoAt ? ' · mandado por mail' : ' · sin mail'}
              </Typography>
            </Box>
            <Typography component="span" sx={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
              color: p.visibleEnApp ? '#166534' : '#64748b' }}>
              {estadoTexto}
            </Typography>
            <Switch
              checked={!!p.visibleEnApp}
              disabled={trabajando === p.id}
              onChange={(e) => cambiar(p, e.target.checked)}
              slotProps={{ input: { 'aria-label': `Mostrar "${p.nombre}" en la app` } }}
            />
          </Box>
        );
      })}
    </Box>
  );
};

// ---- Lo que registro ----

function textoIndicado(series: number | null, reps: string | null, rir: string | null): string {
  const p: string[] = [];
  if (series && reps) p.push(`${series} × ${reps}`);
  else if (series) p.push(`${series} series`);
  else if (reps) p.push(reps);
  if (rir) p.push(`RIR ${rir}`);
  return p.join(' · ') || '—';
}

function kg(n: number): string {
  return String(Math.round(Number(n) * 100) / 100).replace('.', ',');
}

const Registros: React.FC<{ plan: PlanConRegistros | null | undefined }> = ({ plan }) => {
  const [dia, setDia] = useState(0);

  const cabecera = (titulo: string, derecha?: React.ReactNode) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 3, py: 2.25, borderBottom: '1px solid #e2e8f0',
      gap: 1.5, flexWrap: 'wrap' }}>
      <Typography sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 18 }}>{titulo}</Typography>
      {derecha}
    </Box>
  );

  if (plan === undefined) {
    return <Box sx={{ ...tarjeta, p: 0 }}>{cabecera('Lo que registró en la app')}<Box sx={{ p: 3 }}><CircularProgress size={24} /></Box></Box>;
  }
  if (plan === null || plan.dias.length === 0) {
    return (
      <Box sx={{ ...tarjeta, p: 0 }}>
        {cabecera('Lo que registró en la app')}
        <Typography sx={{ p: 3, color: '#64748b' }}>
          {plan === null ? 'No tiene un plan enviado: en la app solo ve los planes enviados por mail.' : 'El plan no tiene días cargados.'}
        </Typography>
      </Box>
    );
  }

  const d = plan.dias[Math.min(dia, plan.dias.length - 1)];
  const semanas = Array.from({ length: plan.cantidadSemanas }, (_, i) => i + 1);

  return (
    <Box sx={{ ...tarjeta, p: 0, overflow: 'hidden' }}>
      {cabecera(`Lo que registró en la app · ${d.diaSemana}`,
        <Typography sx={{ fontSize: 13, color: '#475569' }}>{plan.nombre}{plan.vencido ? ' (vencido)' : ''} · Indicado arriba, lo que hizo abajo</Typography>)}

      {plan.dias.length > 1 && (
        <Box sx={{ display: 'flex', gap: 1, px: 3, pt: 2, flexWrap: 'wrap' }}>
          {plan.dias.map((x, i) => {
            const activo = x === d;
            return (
              <Box key={x.id} component="button" type="button" onClick={() => setDia(i)} aria-pressed={activo}
                sx={{ height: 40, px: 2, borderRadius: '10px', fontSize: 14, cursor: 'pointer', fontFamily: 'Inter, sans-serif',
                  ...(activo ? { border: 'none', bgcolor: '#0f172a', color: '#fff', fontWeight: 600 }
                    : { border: '1px solid #e2e8f0', bgcolor: '#fff', color: '#334155', fontWeight: 500 }) }}>
                {x.diaSemana}
              </Box>
            );
          })}
        </Box>
      )}

      <Box sx={{ overflowX: 'auto', mt: 1 }}>
        <Box component="table" sx={{ width: '100%', minWidth: 260 + plan.cantidadSemanas * 130, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <colgroup><col style={{ width: 260 }} />{semanas.map((s) => <col key={s} />)}</colgroup>
          <thead>
            <Box component="tr" sx={{ bgcolor: '#f8fafc' }}>
              <Box component="th" sx={{ textAlign: 'left', fontSize: 12, color: '#475569', fontWeight: 600, py: 1.5, pl: 3, pr: 2 }}>EJERCICIO</Box>
              {semanas.map((s) => (
                <Box component="th" key={s} sx={{ textAlign: 'left', fontSize: 12, color: '#475569', fontWeight: 600, py: 1.5, px: 1.25 }}>
                  SEMANA {s}{!plan.vencido && s === plan.semanaActual ? ' · HOY' : ''}
                </Box>
              ))}
            </Box>
          </thead>
          <tbody>
            {d.ejercicios.map((e) => (
              <Box component="tr" key={e.id} sx={{ borderTop: '1px solid #f1f5f9' }}>
                <Box component="td" sx={{ py: 1.5, pl: 3, pr: 2, fontSize: 14, fontWeight: 600, verticalAlign: 'top' }}>
                  {e.nombre}
                  {e.circuito && <Box component="span" sx={{ display: 'block', fontSize: 12, color: '#64748b', fontWeight: 500 }}>{e.circuito}</Box>}
                </Box>
                {semanas.map((s) => {
                  const sem = e.semanas.find((x) => x.numeroSemana === s);
                  const r = sem?.registro;
                  const hizo = r ? [r.kgUsados != null ? `${kg(r.kgUsados)} kg` : '', r.hecho ? (r.kgUsados != null ? '✓' : 'Hecho ✓') : '']
                    .filter(Boolean).join(' ') : '';
                  return (
                    <Box component="td" key={s} sx={{ p: 1.25, verticalAlign: 'top' }}>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.375 }}>
                        <Box component="span" sx={{ fontSize: 12, color: '#64748b' }}>
                          {sem ? textoIndicado(sem.series, sem.reps, sem.rir) : '—'}
                        </Box>
                        <Box component="span" sx={{ fontSize: 14, fontWeight: 600, color: hizo ? '#15803d' : '#94a3b8' }}>
                          {hizo || 'Sin registrar'}
                        </Box>
                        {r?.comentario && (
                          <Box component="span" sx={{ fontSize: 12, color: '#475569', fontStyle: 'italic' }}>“{r.comentario}”</Box>
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            ))}
          </tbody>
        </Box>
      </Box>
    </Box>
  );
};

export default FichaAlumno;
