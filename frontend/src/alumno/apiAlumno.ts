import axios from 'axios';

/**
 * Cliente de la app del alumno. Va aparte del panel: otro token (otra clave en
 * localStorage) y, si el token deja de valer, vuelve al ingreso del alumno, no al
 * login del panel.
 */
export const TOKEN_ALUMNO_KEY = 'masgym_alumno_token';
export const NOMBRE_ALUMNO_KEY = 'masgym_alumno_nombre';
// El DNI queda recordado en el celular (no es secreto) para no tipearlo cada vez.
export const DNI_ALUMNO_KEY = 'masgym_alumno_dni';
const PLAN_GUARDADO_KEY = 'masgym_alumno_plan';

const apiAlumno = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:8080/api',
  timeout: 15000,
});

apiAlumno.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_ALUMNO_KEY);
  if (token && !config.url?.startsWith('/auth/')) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiAlumno.interceptors.response.use(
  (r) => r,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/')) {
      cerrarSesionAlumno();
      window.location.href = '/alumno';
    }
    return Promise.reject(error);
  }
);

export function cerrarSesionAlumno() {
  localStorage.removeItem(TOKEN_ALUMNO_KEY);
  localStorage.removeItem(NOMBRE_ALUMNO_KEY);
  localStorage.removeItem(PLAN_GUARDADO_KEY);
}

export function haySesionAlumno(): boolean {
  return !!localStorage.getItem(TOKEN_ALUMNO_KEY);
}

/** Mensaje del backend ({error}) o uno generico, para mostrar tal cual. */
export function mensajeDeError(e: any, siNo = 'No se pudo completar. Probá de nuevo.'): string {
  if (!e?.response) return 'Sin conexión. Revisá tu internet y probá de nuevo.';
  return e.response.data?.error || siNo;
}

// ---- Tipos (iguales a AppAlumnoDTO del backend) ----

export interface Registro {
  hecho: boolean;
  kgUsados: number | null;
  comentario: string | null;
  fechaActualizacion: string;
}

export interface Semana {
  numeroSemana: number;
  series: number | null;
  reps: string | null;
  rir: string | null;
  notasPeso: string | null;
  registro: Registro | null;
}

export interface EjercicioAlumno {
  id: number;
  nombre: string;
  descripcion: string | null;
  videoId: string | null;
  videoUrl: string | null;
  circuito: string | null;
  semanas: Semana[];
}

export interface DiaAlumno {
  id: number;
  diaSemana: string;
  notas: string | null;
  ejercicios: EjercicioAlumno[];
}

export interface FijoAlumno {
  tipoBloque: 'MOVILIDAD' | 'ACTIVACION';
  nombre: string;
  descripcion: string | null;
  videoId: string | null;
  videoUrl: string | null;
  seriesReps: string | null;
}

export interface PlanAlumno {
  id: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  cantidadSemanas: number;
  semanaActual: number;
  vencido: boolean;
  /** Todavía no llegó la fecha de inicio: se muestra igual para que lo vaya viendo. */
  porEmpezar?: boolean;
  ejerciciosFijos: FijoAlumno[];
  dias: DiaAlumno[];
}

export interface CuotaAlumno {
  fechaVencimiento: string | null;
  estado: 'AL_DIA' | 'POR_VENCER' | 'VENCIDA' | 'SIN_DATOS';
  diasRestantes: number | null;
  monto: number | null;
  ultimosPagos: { fechaVencimiento: string; fechaPago: string | null; monto: number }[];
}

export interface PerfilAlumno {
  nombre: string;
  apellido: string;
  dniEnmascarado: string;
  fechaAlta: string | null;
}

export interface NuevoRegistro {
  ejercicioPlanificadoId: number;
  numeroSemana: number;
  hecho: boolean;
  kgUsados: number | null;
  comentario: string | null;
}

// ---- Llamadas ----

export const alumnoApi = {
  async ingresar(dni: string, pin: string) {
    const { data } = await apiAlumno.post<{ token: string; alumnoId: number; nombre: string }>(
      '/auth/alumno', { dni, pin });
    localStorage.setItem(TOKEN_ALUMNO_KEY, data.token);
    localStorage.setItem(NOMBRE_ALUMNO_KEY, data.nombre || '');
    localStorage.setItem(DNI_ALUMNO_KEY, dni);
    return data;
  },

  /** El plan (null si no tiene). Lo guarda para poder mostrarlo sin conexion. */
  async plan(): Promise<PlanAlumno | null> {
    const r = await apiAlumno.get<PlanAlumno>('/alumno/me/plan');
    const plan = r.status === 204 || !r.data ? null : r.data;
    if (plan) localStorage.setItem(PLAN_GUARDADO_KEY, JSON.stringify(plan));
    else localStorage.removeItem(PLAN_GUARDADO_KEY);
    return plan;
  },

  planGuardado(): PlanAlumno | null {
    try {
      const raw = localStorage.getItem(PLAN_GUARDADO_KEY);
      return raw ? (JSON.parse(raw) as PlanAlumno) : null;
    } catch {
      return null;
    }
  },

  guardarPlanLocal(plan: PlanAlumno) {
    localStorage.setItem(PLAN_GUARDADO_KEY, JSON.stringify(plan));
  },

  /** Devuelve el registro guardado, o null si quedo vacio (el backend lo borra). */
  async anotar(nuevo: NuevoRegistro): Promise<Registro | null> {
    const r = await apiAlumno.put<Registro>('/alumno/me/registros', nuevo);
    return r.status === 204 ? null : r.data;
  },

  cuota: () => apiAlumno.get<CuotaAlumno>('/alumno/me/cuota').then((r) => r.data),

  perfil: () => apiAlumno.get<PerfilAlumno>('/alumno/me/perfil').then((r) => r.data),

  async cambiarPin(pinActual: string, pinNuevo: string) {
    const { data } = await apiAlumno.put<{ token: string }>('/alumno/me/pin', { pinActual, pinNuevo });
    localStorage.setItem(TOKEN_ALUMNO_KEY, data.token);
  },
};
