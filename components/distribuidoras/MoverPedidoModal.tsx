'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { distribuidores, pedidosDistribuidor, PedidoDistribuidor } from '@/lib/api';
import Modal from '@/components/ui/Modal';
import Field, { inputClasses } from '@/components/ui/Field';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { diaQueSePidio, fechaCortaDia, fechaDePedido, fechaLargaDia, proximasFechasDeEntrega, sumarDias } from './calendarioUtils';
import { etiquetaFeriado, useDiasEspeciales } from './useDiasEspeciales';

interface Props {
  pedido: Pick<PedidoDistribuidor, 'id' | 'distribuidorId' | 'distribuidor' | 'fechaPedido' | 'fechaEntrega'>;
  onClose: () => void;
}

const SUGERIDAS = 3;

const chipClasses = (activo: boolean) =>
  `min-h-10 rounded-xl border-[1.5px] px-3 text-sm font-extrabold transition-colors ${
    activo ? 'border-kr-navy bg-kr-navy text-white' : 'border-kr-line bg-kr-paper text-kr-navy hover:border-kr-navy/40'
  }`;

// Cambia solo el día que llega un pedido (ej. cae feriado y la distribuidora pasa otro día).
// Opcionalmente deja anotado en el día de antes a qué día pasó (el server lo suma a la nota que
// ya tuviera ese día).
export default function MoverPedidoModal({ pedido, onClose }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const anterior = fechaDePedido(pedido);
  const pedidoEl = diaQueSePidio(pedido);

  const { data: todas } = useQuery({ queryKey: ['distribuidores'], queryFn: distribuidores.getAll });
  const diasFijos = todas?.find((d) => d.id === pedido.distribuidorId)?.diasEntrega ?? [];
  // los próximos días fijos de la distribuidora; si no tiene, los días siguientes
  const sugeridas = diasFijos.length > 0
    ? proximasFechasDeEntrega(diasFijos, anterior, SUGERIDAS)
    : Array.from({ length: SUGERIDAS }, (_, i) => sumarDias(anterior, i + 1));

  const [nueva, setNueva] = useState('');
  const [anotar, setAnotar] = useState(true);
  const enUnMes = sumarDias(anterior, 31);
  const almanaque = useDiasEspeciales(anterior, nueva > enUnMes ? nueva : enUnMes);
  const feriadoNueva = nueva ? almanaque(nueva).feriado : null;

  const notaFinal = nueva ? `Pasó al ${fechaLargaDia(nueva)}` : '';

  const mover = useMutation({
    mutationFn: () => pedidosDistribuidor.mover(pedido.id, { fechaEntrega: nueva, ...(anotar && { notaEnDiaAnterior: notaFinal }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
      toast.show(`Pedido de ${pedido.distribuidor.nombre}: ahora llega el ${fechaLargaDia(nueva)}`);
      onClose();
    },
    onError: (err: Error) => toast.show(err.message ?? 'No se pudo cambiar el día', 'error'),
  });

  const error = !nueva ? '' : nueva === anterior ? 'Ya llega ese día.' : nueva < pedidoEl ? 'No puede llegar antes del día que hiciste el pedido.' : '';

  return (
    <Modal
      title="Pasar a otro día"
      subtitle={`${pedido.distribuidor.nombre} · llegaba el ${fechaLargaDia(anterior)}`}
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <button type="button" onClick={onClose} className={buttonClasses('secondary', 'md')}>
            Volver
          </button>
          <button
            type="button"
            onClick={() => mover.mutate()}
            disabled={!nueva || !!error || mover.isPending}
            className={buttonClasses('primary', 'md')}
          >
            {mover.isPending ? 'Guardando…' : 'Cambiar día'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="¿Qué día llega ahora?" htmlFor="mover-fecha">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="mover-fecha"
              type="date"
              autoFocus
              value={nueva}
              min={pedidoEl}
              onChange={(e) => setNueva(e.target.value)}
              className={inputClasses('w-auto sm:w-48')}
            />
            {sugeridas.map((f) => {
              const feriado = almanaque(f).feriado;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setNueva(f)}
                  aria-pressed={nueva === f}
                  title={feriado ? `${etiquetaFeriado(feriado)}: ${feriado.nombre}` : undefined}
                  className={chipClasses(nueva === f)}
                >
                  {fechaCortaDia(f)}
                  {feriado && <span className={nueva === f ? 'text-white/80' : 'text-kr-orange-dark'}> · {etiquetaFeriado(feriado).toLowerCase()}</span>}
                </button>
              );
            })}
          </div>
          {nueva && !error && <p className="text-sm font-extrabold text-kr-blue">Llega el {fechaLargaDia(nueva)}</p>}
          {feriadoNueva && (
            <p className="text-sm font-extrabold text-kr-orange-dark">
              Ese día también es {feriadoNueva.tipo === 'feriado' ? 'feriado' : 'no laborable'} ({feriadoNueva.nombre}).
            </p>
          )}
          {error && <p role="alert" className="text-sm font-extrabold text-kr-orange-dark">{error}</p>}
        </Field>

        <label className="flex cursor-pointer items-start gap-2.5 text-sm font-bold">
          <input
            type="checkbox"
            checked={anotar}
            onChange={(e) => setAnotar(e.target.checked)}
            className="mt-0.5 h-4 w-4 flex-shrink-0 accent-kr-navy"
          />
          <span>
            Dejar anotado en el {fechaLargaDia(anterior)} que pasó a otro día
            {nueva && !error && anotar && <span className="block text-[13px] italic text-kr-muted">“{notaFinal}”</span>}
          </span>
        </label>
      </div>
    </Modal>
  );
}
