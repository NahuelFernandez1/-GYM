import React, { useRef, useState } from 'react';
import { Box } from '@mui/material';
import { alumnoApi, DNI_ALUMNO_KEY, mensajeDeError } from './apiAlumno';
import { botonVerde, C, Logo, TITULO } from './comun';

/** Ingreso: DNI (recordado en el celular) y PIN en 4 casilleros. */
const Ingreso: React.FC<{ alIngresar: () => void }> = ({ alIngresar }) => {
  const recordado = localStorage.getItem(DNI_ALUMNO_KEY) || '';
  const [dni, setDni] = useState(recordado);
  const [dniFijo, setDniFijo] = useState(!!recordado);
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const casilleros = useRef<(HTMLInputElement | null)[]>([]);
  const dniRef = useRef<HTMLInputElement | null>(null);

  const cambiarDigito = (i: number, valor: string) => {
    const nums = valor.replace(/\D/g, '');
    if (nums.length > 1) {
      // Pegaron el PIN entero (o el teclado autocompleto): repartirlo.
      const nuevo = [...pin];
      nums.slice(0, 4 - i).split('').forEach((d, j) => { nuevo[i + j] = d; });
      setPin(nuevo);
      casilleros.current[Math.min(i + nums.length, 3)]?.focus();
      return;
    }
    const nuevo = [...pin];
    nuevo[i] = nums;
    setPin(nuevo);
    if (nums && i < 3) casilleros.current[i + 1]?.focus();
  };

  const teclaEnCasillero = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pin[i] && i > 0) {
      const nuevo = [...pin];
      nuevo[i - 1] = '';
      setPin(nuevo);
      casilleros.current[i - 1]?.focus();
    }
  };

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const pinTexto = pin.join('');
    if (!dni.trim() || pinTexto.length !== 4) {
      setError('Poné tu DNI y los 4 números de tu PIN.');
      return;
    }
    setEnviando(true);
    try {
      await alumnoApi.ingresar(dni.replace(/\D/g, ''), pinTexto);
      alIngresar();
    } catch (err) {
      setError(mensajeDeError(err, 'DNI o PIN incorrecto.'));
      setPin(['', '', '', '']);
      casilleros.current[0]?.focus();
    } finally {
      setEnviando(false);
    }
  };

  const campoPin = (lleno: boolean) => ({
    height: 60, width: '100%', boxSizing: 'border-box', borderRadius: '14px', bgcolor: '#fff', textAlign: 'center',
    fontSize: 24, fontFamily: 'Inter, sans-serif', color: C.texto, outline: 'none',
    border: lleno ? `2px solid ${C.verde}` : '1px solid #cbd5e1',
    '&:focus': { border: `2px solid ${C.verde}` },
  });

  return (
    <Box component="form" onSubmit={entrar} noValidate
      sx={{ minHeight: '100dvh', bgcolor: C.fondo, color: C.texto, fontFamily: 'Inter, sans-serif', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ bgcolor: C.oscuro, px: 3.5, pt: 'calc(56px + env(safe-area-inset-top))', pb: 5, borderRadius: '0 0 28px 28px',
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}>
        <Logo alto={34} />
        <Box>
          <Box component="h1" sx={{ m: 0, fontFamily: TITULO, fontWeight: 700, fontSize: 28, lineHeight: 1.2, color: '#fff' }}>
            Tu rutina,<br />en tu celu
          </Box>
          <Box component="p" sx={{ m: 0, mt: 1, fontSize: 15, lineHeight: 1.5, color: '#cbd5e1' }}>
            Mirá tu plan del día y el estado de tu cuota.
          </Box>
        </Box>
      </Box>

      <Box sx={{ px: 3.5, pt: 4, display: 'flex', flexDirection: 'column', gap: 2.75, maxWidth: 480, width: '100%', mx: 'auto', boxSizing: 'border-box' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="label" htmlFor="dni" sx={{ fontSize: 14, fontWeight: 600 }}>DNI</Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 52, border: `1px solid ${C.borde}`, borderRadius: '14px',
            bgcolor: '#fff', pl: 2, pr: 0.75 }}>
            <Box component="input" id="dni" ref={dniRef} inputMode="numeric" autoComplete="username" value={dni}
              readOnly={dniFijo}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDni(e.target.value.replace(/[^0-9.]/g, '').slice(0, 12))}
              sx={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', fontFamily: 'Inter, sans-serif', fontSize: 17,
                color: C.texto, bgcolor: 'transparent' }} />
            {dniFijo && (
              <Box component="button" type="button"
                onClick={() => { setDniFijo(false); setDni(''); localStorage.removeItem(DNI_ALUMNO_KEY); setTimeout(() => dniRef.current?.focus(), 0); }}
                sx={{ height: 40, px: 1.5, border: 'none', borderRadius: '10px', bgcolor: C.bordeSuave, color: '#334155',
                  fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
                Cambiar
              </Box>
            )}
          </Box>
          {dniFijo && <Box component="span" sx={{ fontSize: 12, color: C.verdeOscuro }}>✓ Recordado en este celular</Box>}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="span" id="pin-label" sx={{ fontSize: 14, fontWeight: 600 }}>PIN</Box>
          <Box role="group" aria-labelledby="pin-label" sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1.5 }}>
            {pin.map((d, i) => (
              <Box key={i} component="input" type="password" inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
                aria-label={`Dígito ${i + 1} del PIN`} value={d}
                ref={(el: HTMLInputElement | null) => { casilleros.current[i] = el; }}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => cambiarDigito(i, e.target.value)}
                onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => teclaEnCasillero(i, e)}
                onFocus={(e: React.FocusEvent<HTMLInputElement>) => e.target.select()}
                sx={campoPin(!!d)} />
            ))}
          </Box>
        </Box>

        {error && (
          <Box role="alert" sx={{ bgcolor: '#fee2e2', color: '#991b1b', borderRadius: '12px', px: 2, py: 1.25, fontSize: 14 }}>{error}</Box>
        )}

        <Box component="button" type="submit" disabled={enviando} sx={{ ...botonVerde, mt: 0.75 }}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </Box>
      </Box>

      <Box sx={{ flex: 1 }} />
      <Box component="p" sx={{ m: 0, px: 3.5, pt: 3, pb: 'calc(36px + env(safe-area-inset-bottom))', textAlign: 'center', fontSize: 13,
        lineHeight: 1.5, color: C.gris }}>
        ¿Te olvidaste el PIN? Pedile uno nuevo a tu profe y te llega por WhatsApp.
      </Box>
    </Box>
  );
};

export default Ingreso;
