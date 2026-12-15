import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { alumnoApi, cerrarSesionAlumno, mensajeDeError, PerfilAlumno } from './apiAlumno';
import { contarHechos, usePlanAlumno } from './planAlumno';
import { botonVerde, C, iniciales, TITULO, tarjeta } from './comun';
import { alCambiarInstalacion, enNavegadorDeApp, esIPhone, estaInstalada, instalar, puedeInstalar } from './pwa';
import { formatearFecha } from '../utils/fechas';

const Perfil: React.FC<{ alSalir: () => void }> = ({ alSalir }) => {
  const { plan } = usePlanAlumno();
  const [perfil, setPerfil] = useState<PerfilAlumno | null>(null);
  const [verPin, setVerPin] = useState(false);

  useEffect(() => {
    alumnoApi.perfil().then(setPerfil).catch(() => {});
  }, []);

  const salir = () => {
    cerrarSesionAlumno();
    alSalir();
  };

  const conteo = plan ? contarHechos(plan) : null;
  const fila = { display: 'flex', justifyContent: 'space-between', gap: 2, px: 2, py: 1.75, fontSize: 14 };

  return (
    <Box sx={{ px: 2.5, pt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="h1" sx={{ m: 0, fontFamily: TITULO, fontWeight: 700, fontSize: 24 }}>Tu perfil</Box>

      <Box sx={{ ...tarjeta, p: 2.5, display: 'flex', alignItems: 'center', gap: 1.75 }}>
        <Box sx={{ width: 56, height: 56, borderRadius: 999, bgcolor: C.verdeClaro, color: C.verdeOscuro, display: 'flex',
          alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 18, flexShrink: 0 }}>
          {iniciales(perfil?.nombre, perfil?.apellido)}
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, minWidth: 0 }}>
          <Box component="span" sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 18 }}>
            {perfil ? `${perfil.nombre} ${perfil.apellido}` : ' '}
          </Box>
          <Box component="span" sx={{ fontSize: 13, color: C.grisOscuro }}>
            {perfil && `DNI ${perfil.dniEnmascarado}${perfil.fechaAlta ? ` · En +GYM desde ${formatearFecha(perfil.fechaAlta).slice(3)}` : ''}`}
          </Box>
        </Box>
      </Box>

      {plan && (
        <Box sx={{ ...tarjeta, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ ...fila, borderBottom: `1px solid ${C.bordeSuave}` }}>
            <Box component="span" sx={{ color: C.grisOscuro }}>Plan actual</Box><Box component="span" sx={{ fontWeight: 600, textAlign: 'right' }}>{plan.nombre}</Box>
          </Box>
          <Box sx={{ ...fila, borderBottom: `1px solid ${C.bordeSuave}` }}>
            <Box component="span" sx={{ color: C.grisOscuro }}>Vigencia</Box>
            <Box component="span" sx={{ fontWeight: 600 }}>{formatearFecha(plan.fechaInicio).slice(0, 5)} al {formatearFecha(plan.fechaFin).slice(0, 5)}</Box>
          </Box>
          <Box sx={fila}>
            <Box component="span" sx={{ color: C.grisOscuro }}>Ejercicios hechos este plan</Box>
            <Box component="span" sx={{ fontWeight: 600 }}>{conteo?.hechos} de {conteo?.total}</Box>
          </Box>
        </Box>
      )}

      <Instalar />

      <Box sx={{ ...tarjeta, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Box component="button" type="button" onClick={() => setVerPin((v) => !v)} aria-expanded={verPin}
          sx={{ height: 56, border: 'none', borderBottom: `1px solid ${C.bordeSuave}`, bgcolor: '#fff', textAlign: 'left', px: 2,
            fontFamily: 'Inter, sans-serif', fontSize: 15, color: C.texto, display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
          Cambiar mi PIN
          <Box component="span" sx={{ color: C.gris, transform: verPin ? 'rotate(90deg)' : 'none', transition: 'transform .2s' }}>›</Box>
        </Box>
        {verPin && <CambiarPin alTerminar={() => setVerPin(false)} />}
        <Box component="button" type="button" onClick={salir}
          sx={{ height: 56, border: 'none', bgcolor: '#fff', textAlign: 'left', px: 2, fontFamily: 'Inter, sans-serif', fontSize: 15,
            color: '#b91c1c', fontWeight: 500, cursor: 'pointer' }}>
          Cerrar sesión
        </Box>
      </Box>
      <Box sx={{ height: 16 }} />
    </Box>
  );
};

/** "Agregar a inicio": Android con el aviso del navegador; iPhone con los pasos de Safari. */
const Instalar: React.FC = () => {
  const [, refrescar] = useState(0);
  const [pasos, setPasos] = useState(false);
  useEffect(() => alCambiarInstalacion(() => refrescar((n) => n + 1)), []);
  if (estaInstalada()) return null;

  const agregar = async () => {
    if (puedeInstalar()) await instalar();
    else setPasos(true);
  };

  return (
    <Box sx={{ bgcolor: C.oscuro, color: '#fff', borderRadius: '20px', p: 2.25, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      <Box component="span" sx={{ fontFamily: TITULO, fontWeight: 700, fontSize: 16 }}>Tenela a mano en tu celular</Box>
      <Box component="span" sx={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>
        Agregá +GYM a tu pantalla de inicio y abrila como una app, sin buscar el link.
      </Box>
      {enNavegadorDeApp() ? (
        <Box component="span" sx={{ fontSize: 13, color: '#fde68a', lineHeight: 1.5 }}>
          Estás dentro de WhatsApp: tocá los tres puntos (o el ícono de compartir) y elegí “Abrir en {esIPhone() ? 'Safari' : 'Chrome'}”.
        </Box>
      ) : (
        <>
          <Box component="button" type="button" onClick={agregar} sx={{ ...botonVerde, height: 48, fontSize: 15, borderRadius: '12px' }}>
            Agregar a inicio
          </Box>
          {pasos && <PasosInstalar />}
        </>
      )}
    </Box>
  );
};

export const PasosInstalar: React.FC = () => (
  <Box component="ol" sx={{ m: 0, pl: 2.5, fontSize: 13, color: '#e2e8f0', lineHeight: 1.7 }}>
    {esIPhone() ? (
      <>
        <li>Abrí esta página en <b>Safari</b>.</li>
        <li>Tocá el botón <b>Compartir</b> (el cuadrado con la flecha para arriba).</li>
        <li>Elegí <b>“Agregar a pantalla de inicio”</b> y después <b>Agregar</b>.</li>
      </>
    ) : (
      <>
        <li>Abrí el menú del navegador (los tres puntos).</li>
        <li>Elegí <b>“Agregar a pantalla de inicio”</b> o <b>“Instalar app”</b>.</li>
      </>
    )}
  </Box>
);

const CambiarPin: React.FC<{ alTerminar: () => void }> = ({ alTerminar }) => {
  const [actual, setActual] = useState('');
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const soloNumeros = (v: string) => v.replace(/\D/g, '').slice(0, 4);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (actual.length !== 4 || nuevo.length !== 4) {
      setError('Los PIN son de 4 números.');
      return;
    }
    setEnviando(true);
    try {
      await alumnoApi.cambiarPin(actual, nuevo);
      setOk(true);
      setActual('');
      setNuevo('');
      setTimeout(alTerminar, 1800);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo cambiar el PIN.'));
    } finally {
      setEnviando(false);
    }
  };

  const campo = {
    height: 48, border: '1px solid #cbd5e1', borderRadius: '12px', px: 1.75, fontSize: 18, letterSpacing: '6px', boxSizing: 'border-box',
    outline: 'none', '&:focus': { borderColor: C.verde },
  };

  return (
    <Box component="form" onSubmit={guardar} sx={{ px: 2, py: 1.75, display: 'flex', flexDirection: 'column', gap: 1.25, bgcolor: C.fondo,
      borderBottom: `1px solid ${C.bordeSuave}` }}>
      <Box component="label" htmlFor="pin-actual" sx={{ fontSize: 13, fontWeight: 600 }}>PIN actual</Box>
      <Box component="input" id="pin-actual" type="password" inputMode="numeric" autoComplete="current-password" placeholder="••••" value={actual}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setActual(soloNumeros(e.target.value))} sx={campo} />
      <Box component="label" htmlFor="pin-nuevo" sx={{ fontSize: 13, fontWeight: 600 }}>PIN nuevo (4 números)</Box>
      <Box component="input" id="pin-nuevo" type="password" inputMode="numeric" autoComplete="new-password" placeholder="••••" value={nuevo}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNuevo(soloNumeros(e.target.value))} sx={campo} />
      <Box component="span" sx={{ fontSize: 12, color: C.gris }}>Al cambiarlo se cierra la sesión en tus otros celulares.</Box>
      {error && <Box role="alert" sx={{ fontSize: 13, color: '#b91c1c' }}>{error}</Box>}
      {ok && <Box role="status" sx={{ fontSize: 13, color: C.verdeOscuro, fontWeight: 600 }}>Listo, tu PIN cambió.</Box>}
      <Box component="button" type="submit" disabled={enviando} sx={{ ...botonVerde, height: 48, fontSize: 15, borderRadius: '12px' }}>
        Guardar PIN
      </Box>
    </Box>
  );
};

export default Perfil;
