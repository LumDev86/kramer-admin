'use client';

import Field, { inputClasses } from '@/components/ui/Field';
import { diasEntre, fechaCortaDia, fechaLargaDia, hoyISO, proximasFechasDeEntrega, sumarDias, textoDiasEntrega } from './calendarioUtils';
import { etiquetaFeriado, useDiasEspeciales } from './useDiasEspeciales';

interface Props {
  // para los ids de los inputs: hay más de un formulario con fechas en pantalla a la vez
  idBase: string;
  fechaPedido: string;
  fechaEntrega: string;
  onFechaPedido: (f: string) => void;
  onFechaEntrega: (f: string) => void;
  // de la distribuidora elegida (si hay): sugiere sus días fijos de entrega
  distribuidor?: { nombre: string; diasEntrega: number[] } | null;
}

const chipClasses = (activo: boolean) =>
  `min-h-10 rounded-xl border-[1.5px] px-3 text-sm font-extrabold transition-colors ${
    activo ? 'border-kr-navy bg-kr-navy text-white' : 'border-kr-line bg-kr-paper text-kr-navy hover:border-kr-navy/40'
  }`;

// Lo importante de un pedido a una distribuidora: qué día se hizo y qué día llega. Lo usan el
// formulario completo (con productos) y la carga rápida de Ventas y el calendario.
export default function FechasDelPedido({ idBase, fechaPedido, fechaEntrega, onFechaPedido, onFechaEntrega, distribuidor }: Props) {
  const hoy = hoyISO();
  const ayer = sumarDias(hoy, -1);
  // los días fijos de la distribuidora a partir del día del pedido
  const sugeridas = proximasFechasDeEntrega(distribuidor?.diasEntrega ?? [], fechaPedido || hoy);
  const demora = fechaPedido && fechaEntrega ? diasEntre(fechaPedido, fechaEntrega) : null;
  // feriados de todas las fechas que se ven (pedido, sugeridas y la elegida)
  const visibles = [ayer, hoy, fechaPedido, fechaEntrega, ...sugeridas].filter(Boolean).sort();
  const almanaque = useDiasEspeciales(visibles[0], visibles[visibles.length - 1]);
  const feriadoEntrega = fechaEntrega ? almanaque(fechaEntrega).feriado : null;

  return (
    <div className="flex flex-col gap-4">
      <Field label="¿Qué día hiciste el pedido?" htmlFor={`${idBase}-pedido`}>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id={`${idBase}-pedido`}
            type="date"
            required
            value={fechaPedido}
            max={fechaEntrega || undefined}
            onChange={(e) => onFechaPedido(e.target.value)}
            className={inputClasses('w-auto sm:w-48')}
          />
          <button type="button" onClick={() => onFechaPedido(hoy)} aria-pressed={fechaPedido === hoy} className={chipClasses(fechaPedido === hoy)}>
            Hoy
          </button>
          <button type="button" onClick={() => onFechaPedido(ayer)} aria-pressed={fechaPedido === ayer} className={chipClasses(fechaPedido === ayer)}>
            Ayer
          </button>
        </div>
      </Field>

      <Field
        label="¿Qué día llega?"
        htmlFor={`${idBase}-entrega`}
        hint={
          distribuidor
            ? distribuidor.diasEntrega.length > 0
              ? `${distribuidor.nombre} entrega los ${textoDiasEntrega(distribuidor.diasEntrega)}.`
              : 'Si esta distribuidora tiene días fijos de entrega, cargalos en "Editar" y te los sugerimos acá.'
            : undefined
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            id={`${idBase}-entrega`}
            type="date"
            required
            value={fechaEntrega}
            min={fechaPedido || undefined}
            onChange={(e) => onFechaEntrega(e.target.value)}
            className={inputClasses('w-auto sm:w-48')}
          />
          {sugeridas.map((f) => {
            const feriado = almanaque(f).feriado;
            return (
              <button
                key={f}
                type="button"
                onClick={() => onFechaEntrega(f)}
                aria-pressed={fechaEntrega === f}
                title={feriado ? `${etiquetaFeriado(feriado)}: ${feriado.nombre}` : undefined}
                className={chipClasses(fechaEntrega === f)}
              >
                {fechaCortaDia(f)}
                {feriado && <span className={fechaEntrega === f ? 'text-white/80' : 'text-kr-orange-dark'}> · {etiquetaFeriado(feriado).toLowerCase()}</span>}
              </button>
            );
          })}
        </div>
        {fechaEntrega && (
          <p className="text-sm font-extrabold text-kr-blue">
            Llega el {fechaLargaDia(fechaEntrega)}
            {fechaEntrega < hoy ? ' (ya pasó)' : ''}
            {demora !== null && demora > 0 && ` · ${demora} ${demora === 1 ? 'día' : 'días'} después del pedido`}
          </p>
        )}
        {feriadoEntrega && (
          <p className="text-sm font-extrabold text-kr-orange-dark">
            Ese día es {feriadoEntrega.tipo === 'feriado' ? 'feriado' : 'no laborable'} ({feriadoEntrega.nombre}): confirmá que la distribuidora entrega.
          </p>
        )}
        {demora !== null && demora < 0 && (
          <p role="alert" className="text-sm font-extrabold text-kr-orange-dark">No puede llegar antes del día que hiciste el pedido.</p>
        )}
      </Field>
    </div>
  );
}
