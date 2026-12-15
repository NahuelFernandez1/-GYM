import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { alumnoApi, mensajeDeError, PlanAlumno, Registro } from './apiAlumno';

/**
 * El plan del alumno, cargado una vez y compartido por Rutina, Cuota y Perfil.
 * Sin conexion usa el ultimo guardado en el celular (y no deja anotar).
 */
interface EstadoPlan {
  plan: PlanAlumno | null;
  cargando: boolean;
  error: string;
  sinConexion: boolean;
  recargar: () => void;
  /** Pone un registro guardado dentro del plan, sin volver a pedirlo. */
  actualizarRegistro: (ejercicioId: number, semana: number, registro: Registro | null) => void;
}

const Contexto = createContext<EstadoPlan | null>(null);

export const PlanProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [plan, setPlan] = useState<PlanAlumno | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [sinConexion, setSinConexion] = useState(false);

  const recargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setPlan(await alumnoApi.plan());
      setSinConexion(false);
    } catch (e: any) {
      const guardado = alumnoApi.planGuardado();
      if (!e?.response && guardado) {
        setPlan(guardado);
        setSinConexion(true);
      } else if (!e?.response) {
        setError('Sin conexión. Revisá tu internet y probá de nuevo.');
      } else {
        setError(mensajeDeError(e, 'No se pudo cargar tu rutina.'));
      }
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  const actualizarRegistro = useCallback((ejercicioId: number, semana: number, registro: Registro | null) => {
    setPlan((p) => {
      if (!p) return p;
      const nuevo: PlanAlumno = {
        ...p,
        dias: p.dias.map((d) => ({
          ...d,
          ejercicios: d.ejercicios.map((e) => e.id !== ejercicioId ? e : {
            ...e,
            semanas: e.semanas.map((s) => s.numeroSemana !== semana ? s : { ...s, registro }),
          }),
        })),
      };
      alumnoApi.guardarPlanLocal(nuevo);
      return nuevo;
    });
  }, []);

  return (
    <Contexto.Provider value={{ plan, cargando, error, sinConexion, recargar, actualizarRegistro }}>
      {children}
    </Contexto.Provider>
  );
};

export function usePlanAlumno(): EstadoPlan {
  const c = useContext(Contexto);
  if (!c) throw new Error('usePlanAlumno va dentro de PlanProvider');
  return c;
}

/** Ejercicios hechos y total (ejercicios × semanas) en todo el plan. */
export function contarHechos(plan: PlanAlumno): { hechos: number; total: number } {
  let hechos = 0;
  let total = 0;
  plan.dias.forEach((d) => d.ejercicios.forEach((e) => {
    total += plan.cantidadSemanas;
    hechos += e.semanas.filter((s) => s.registro?.hecho).length;
  }));
  return { hechos, total };
}
