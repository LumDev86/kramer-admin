'use client';

import { useQueries } from '@tanstack/react-query';
import { DiaEspecial, feriados } from '@/lib/api';

export interface DiaDelAlmanaque {
  // feriado nacional o día no laborable (puente turístico, Jueves Santo): el que manda ese día
  feriado: DiaEspecial | null;
  // Día de la Madre, del Niño, Pascua…
  especiales: DiaEspecial[];
}

const VACIO: DiaDelAlmanaque = { feriado: null, especiales: [] };

// Feriados de Argentina y fechas especiales entre dos días ('YYYY-MM-DD'). Se piden por año y
// casi no cambian: quedan en memoria del navegador hasta recargar la página.
export function useDiasEspeciales(desde: string, hasta: string) {
  // mientras se escribe una fecha a mano el año puede ser cualquier cosa (0002…): solo años cercanos
  const actual = new Date().getFullYear();
  const anios: number[] = [];
  const primero = Math.max(Number(desde.slice(0, 4)) || actual, actual - 2);
  const ultimo = Math.min(Number(hasta.slice(0, 4)) || actual, actual + 2);
  for (let a = primero; a <= ultimo; a++) anios.push(a);

  const resultados = useQueries({
    queries: anios.map((anio) => ({
      queryKey: ['feriados', anio],
      queryFn: () => feriados.getAnio(anio),
      staleTime: 12 * 60 * 60_000,
      // sin feriados el calendario igual sirve: no insistir
      retry: 1,
    })),
  });

  const porFecha = new Map<string, DiaDelAlmanaque>();
  for (const r of resultados) {
    for (const d of r.data ?? []) {
      const dia = porFecha.get(d.fecha) ?? { feriado: null, especiales: [] };
      if (d.tipo === 'fecha_especial') dia.especiales.push(d);
      // si un día es feriado y no laborable a la vez, cuenta el feriado
      else if (!dia.feriado || (dia.feriado.tipo === 'no_laborable' && d.tipo === 'feriado')) dia.feriado = d;
      porFecha.set(d.fecha, dia);
    }
  }

  return (fecha: string): DiaDelAlmanaque => porFecha.get(fecha) ?? VACIO;
}

// "Feriado", "No laborable"
export const etiquetaFeriado = (d: DiaEspecial) => (d.tipo === 'feriado' ? 'Feriado' : 'No laborable');
