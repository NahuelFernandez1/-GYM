export type Rol = 'ADMIN' | 'DUENO' | 'PROFESOR';

export interface Usuario {
  id?: number;
  nombre: string;
  email: string;
  password?: string;
  rol: Rol;
  activo: boolean;
  createdAt?: string;
}

export type EstadoAlumno = 'ACTIVO' | 'INACTIVO' | 'SUSPENDIDO';
export type Sexo = 'MASCULINO' | 'FEMENINO' | 'OTRO';

export interface Alumno {
  id?: number;
  nombre: string;
  apellido: string;
  dni?: string;
  email?: string;
  telefono?: string;
  fechaNacimiento?: string;
  sexo?: Sexo;
  contactoEmergenciaNombre?: string;
  contactoEmergenciaTelefono?: string;
  observacionesMedicas?: string;
  objetivos?: string;
  estado: EstadoAlumno;
  fechaIngreso?: string;
  fechaVencimientoCuota?: string;
  accesoActivo?: boolean;
  ultimoIngresoApp?: string | null;
}

export type MetodoPago = 'EFECTIVO' | 'TRANSFERENCIA';
export type EstadoPago = 'PAGADO' | 'PENDIENTE' | 'VENCIDO';

export interface Pago {
  id?: number;
  alumno: Alumno | null;
  monto: number | string;
  fechaPago?: string | null;
  fechaVencimiento: string;
  metodoPago?: MetodoPago | null;
  estado: EstadoPago;
  estadoEfectivo?: EstadoPago;
  notas?: string;
}

export interface ResumenPagos {
  recaudadoHoy: number | string;
  recaudadoMes: number | string;
  oculto?: boolean;
}

export type PatronMovimiento = 'EMPUJE' | 'TRACCION' | 'MOVILIDAD' | 'CADERA' | 'RODILLA' | 'CORE';

export interface Ejercicio {
  id?: number;
  nombre: string;
  patronMovimiento: PatronMovimiento;
  descripcion?: string;
  videoUrl?: string;
}

export type EstadoPlanificacion = 'BORRADOR' | 'ENVIADA' | 'ARCHIVADA';

export interface Planificacion {
  id?: number;
  alumno: Alumno | null;
  nombre: string;
  fechaInicio?: string;
  fechaFin?: string;
  estado: EstadoPlanificacion;
  enviadoAt?: string | null;
  cantidadSemanas?: number;
  /** Si el alumno lo ve en su app (independiente del mail). */
  visibleEnApp?: boolean;
}

// Los dias y ejercicios son del plan y valen para todas sus semanas.
export interface DiaPlan {
  id?: number;
  planificacion?: { id: number };
  diaSemana: string;
  notas?: string | null;
}

// Lo que se pide de un ejercicio en una semana puntual (1..cantidadSemanas).
export interface PrescripcionSemanal {
  id?: number;
  numeroSemana: number;
  series?: number | string | null;
  reps?: string | null;
  rir?: string | null;
  notasPeso?: string | null;
}

export interface EjercicioPlanificado {
  id?: number;
  diaPlan?: { id: number };
  ejercicio?: Ejercicio;
  circuito?: string | null;
  orden?: number;
  prescripciones?: PrescripcionSemanal[];
}

export type TipoBloqueFijo = 'MOVILIDAD' | 'ACTIVACION';

export interface EjercicioFijoPlan {
  id?: number;
  planificacion?: { id: number };
  ejercicio?: Ejercicio;
  tipoBloque: TipoBloqueFijo;
  seriesReps?: string;
  orden?: number;
}

// Lo que manda "Guardar" en el detalle del plan: reemplaza todo el contenido.
export interface ContenidoPlan {
  ejerciciosFijos: { id: number | null; tipoBloque: TipoBloqueFijo; ejercicioId: number; seriesReps: string | null }[];
  dias: {
    id: number | null;
    diaSemana: string;
    notas: string | null;
    ejercicios: {
      id: number | null;
      ejercicioId: number;
      circuito: string | null;
      prescripciones: PrescripcionSemanal[];
    }[];
  }[];
}

export interface DashboardKPIs {
  alumnosActivos: number;
  pagosPendientes: number;
  pagosVencidos: number;
}

export interface AlumnoPorVencer {
  alumnoId: number;
  nombreCompleto: string;
  planificacionId: number;
  nombrePlan: string;
  fechaFin: string;
  diasRestantes: number;
  vencido: boolean;
}

// ---- App del alumno (vista del panel) ----

/** PIN recien generado: se muestra una sola vez, con el mensaje listo para WhatsApp. */
export interface PinGenerado {
  pin: string;
  mensaje: string;
  telefono: string | null;
}

/** Lo que el alumno anoto desde su app, por ejercicio y semana. */
export interface RegistroPanel {
  ejercicioPlanificadoId: number;
  diaSemana: string;
  ejercicio: string;
  numeroSemana: number;
  hecho: boolean;
  kgUsados: number | null;
  comentario: string | null;
  fechaActualizacion: string;
}

/** El plan que ve el alumno en su app, con lo indicado por semana y lo que registro. */
export interface PlanConRegistros {
  id: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  cantidadSemanas: number;
  semanaActual: number;
  vencido: boolean;
  dias: {
    id: number;
    diaSemana: string;
    ejercicios: {
      id: number;
      nombre: string;
      circuito: string | null;
      semanas: {
        numeroSemana: number;
        series: number | null;
        reps: string | null;
        rir: string | null;
        registro: { hecho: boolean; kgUsados: number | null; comentario: string | null; fechaActualizacion: string } | null;
      }[];
    }[];
  }[];
}
