import { createFilterOptions } from '@mui/material/Autocomplete';
import type { FilterOptionsState } from '@mui/material/useAutocomplete';

/** Para comparar textos sin importar tildes ni mayúsculas. */
export const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Texto que muestran los buscadores mientras no se escribió nada. */
export const TEXTO_ESCRIBI = 'Escribí para buscar...';

/**
 * Filtro para buscadores "solo búsqueda": no muestra nada hasta que se escribe y después
 * busca sin importar tildes ni mayúsculas en el texto que arma {@code texto}.
 */
export function filtroDeBusqueda<T>(texto: (opcion: T) => string) {
  const base = createFilterOptions<T>({ stringify: (o) => sinTildes(texto(o)) });
  return (opciones: T[], estado: FilterOptionsState<T>): T[] => {
    if (!estado.inputValue.trim()) return [];
    return base(opciones, { ...estado, inputValue: sinTildes(estado.inputValue.trim()) });
  };
}

/** "Escribí para buscar..." si no hay texto, si no el mensaje de sin resultados. */
export const textoSinOpciones = (input: string, sinResultados: string) =>
  input.trim() ? sinResultados : TEXTO_ESCRIBI;
