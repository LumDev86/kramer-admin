'use client';

import { CalendarStar, Confetti } from '@phosphor-icons/react';
import { DiaDelAlmanaque, etiquetaFeriado } from './useDiasEspeciales';

interface Props {
  dia: DiaDelAlmanaque;
  // si ese día llega o suele llegar alguna distribuidora: en un feriado conviene confirmarlo
  hayEntregas?: boolean;
}

// Arriba del detalle de un día: si es feriado o no laborable, y las fechas especiales
// (Día de la Madre, del Niño…). Lo usan el calendario y la tira de Ventas.
export default function AvisoDelDia({ dia, hayEntregas }: Props) {
  if (!dia.feriado && dia.especiales.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {dia.feriado && (
        <p className="flex items-start gap-2 rounded-xl bg-[#FFE7D6] px-3 py-2.5 text-sm font-bold text-kr-orange-dark">
          <CalendarStar size={20} weight="fill" className="mt-px flex-shrink-0" />
          <span>
            <span className="font-extrabold">{etiquetaFeriado(dia.feriado)}:</span> {dia.feriado.nombre}
            {hayEntregas && (
              <span className="block text-[13px] text-kr-navy/80">
                {dia.feriado.tipo === 'feriado'
                  ? 'Muchas distribuidoras no entregan los feriados: confirmá que vienen. Si no, dejá una nota o pasá el pedido a otro día.'
                  : 'Algunas distribuidoras no trabajan los días no laborables: confirmá que vienen. Si no, dejá una nota o pasá el pedido a otro día.'}
</span>
            )}
          </span>
        </p>
      )}
      {dia.especiales.map((e) => (
        <p key={e.nombre} className="flex items-center gap-2 rounded-xl bg-kr-blue-soft px-3 py-2 text-sm font-extrabold text-kr-blue">
          <Confetti size={18} weight="fill" className="flex-shrink-0" />
          {e.nombre}
        </p>
      ))}
    </div>
  );
}
