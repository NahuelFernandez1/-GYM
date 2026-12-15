import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Box } from '@mui/material';
import { haySesionAlumno } from './apiAlumno';
import Ingreso from './Ingreso';
import Rutina from './Rutina';
import Cuota from './Cuota';
import Perfil, { PasosInstalar } from './Perfil';
import { PlanProvider } from './planAlumno';
import { BotonCerrar, C, HojaInferior, IconoCuota, IconoPerfil, IconoRutina, TITULO } from './comun';
import { esIPhone, estaInstalada, usarManifestDelAlumno } from './pwa';

/**
 * App del alumno (mobile first, mismo React que el panel pero con sesion aparte).
 * /alumno: ingreso. /alumno/rutina, /alumno/cuota, /alumno/perfil: con sesion, barra abajo.
 */
const AppAlumno: React.FC = () => {
  const [conSesion, setConSesion] = useState(haySesionAlumno());
  const navigate = useNavigate();

  useEffect(() => {
    usarManifestDelAlumno();
  }, []);

  const alIngresar = () => {
    setConSesion(true);
    navigate('/alumno/rutina', { replace: true });
  };
  const alSalir = () => {
    setConSesion(false);
    navigate('/alumno', { replace: true });
  };

  return (
    <Routes>
      <Route index element={conSesion ? <Navigate to="/alumno/rutina" replace /> : <Ingreso alIngresar={alIngresar} />} />
      <Route path="*" element={conSesion ? <Principal alSalir={alSalir} /> : <Navigate to="/alumno" replace />} />
    </Routes>
  );
};

const PESTANAS = [
  { ruta: '/alumno/rutina', texto: 'Rutina', icono: <IconoRutina /> },
  { ruta: '/alumno/cuota', texto: 'Cuota', icono: <IconoCuota /> },
  { ruta: '/alumno/perfil', texto: 'Perfil', icono: <IconoPerfil /> },
];

const AVISO_IPHONE_KEY = 'masgym_alumno_aviso_iphone';

const Principal: React.FC<{ alSalir: () => void }> = ({ alSalir }) => {
  const location = useLocation();
  const navigate = useNavigate();
  // iPhone: en el primer ingreso, los pasos para agregarla a inicio (una sola vez).
  const [avisoIphone, setAvisoIphone] = useState(
    () => esIPhone() && !estaInstalada() && !localStorage.getItem(AVISO_IPHONE_KEY));
  const cerrarAviso = () => {
    localStorage.setItem(AVISO_IPHONE_KEY, '1');
    setAvisoIphone(false);
  };

  return (
    <PlanProvider>
      <Box sx={{ minHeight: '100dvh', bgcolor: C.fondo, color: C.texto, fontFamily: 'Inter, sans-serif',
        pt: 'env(safe-area-inset-top)', pb: 'calc(76px + env(safe-area-inset-bottom))' }}>
        <Box sx={{ maxWidth: 560, mx: 'auto' }}>
          <Routes>
            <Route path="rutina" element={<Rutina />} />
            <Route path="cuota" element={<Cuota />} />
            <Route path="perfil" element={<Perfil alSalir={alSalir} />} />
            <Route path="*" element={<Navigate to="/alumno/rutina" replace />} />
          </Routes>
        </Box>

        <Box component="nav" aria-label="Secciones"
          sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, bgcolor: '#fff', borderTop: `1px solid ${C.borde}`,
            pb: 'env(safe-area-inset-bottom)' }}>
          <Box sx={{ maxWidth: 560, mx: 'auto', display: 'flex', height: 76, boxSizing: 'border-box', px: 1.5, pt: 1, pb: 2 }}>
            {PESTANAS.map((p) => {
              const activa = location.pathname.startsWith(p.ruta);
              return (
                <Box key={p.ruta} component="button" type="button" onClick={() => navigate(p.ruta)} aria-current={activa ? 'page' : undefined}
                  sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5,
                    border: 'none', bgcolor: 'transparent', cursor: 'pointer', fontFamily: 'Inter, sans-serif', fontSize: 12,
                    color: activa ? C.verde : C.gris, fontWeight: activa ? 600 : 500 }}>
                  {p.icono}
                  {p.texto}
                </Box>
              );
            })}
          </Box>
        </Box>

        <HojaInferior abierta={avisoIphone} onClose={cerrarAviso} titulo="Agregá +GYM a tu inicio">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5 }}>
              <Box component="h2" sx={{ m: 0, fontFamily: TITULO, fontWeight: 700, fontSize: 18 }}>Tenela a mano en tu celular</Box>
              <BotonCerrar onClick={cerrarAviso} />
            </Box>
            <Box sx={{ bgcolor: C.oscuro, borderRadius: '16px', p: 2 }}><PasosInstalar /></Box>
            <Box component="span" sx={{ fontSize: 13, color: C.gris }}>Lo podés ver de nuevo desde Perfil.</Box>
          </Box>
        </HojaInferior>
      </Box>
    </PlanProvider>
  );
};

export default AppAlumno;
