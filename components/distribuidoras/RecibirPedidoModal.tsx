'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, NotePencil } from '@phosphor-icons/react';
import { distribuidores, pedidosDistribuidor, PedidoDistribuidor } from '@/lib/api';
import { money } from '@/lib/format';
import Modal from '@/components/ui/Modal';
import Chip from '@/components/ui/Chip';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { FACTURA_STATUS_LABEL, FACTURA_STATUS_TONE, fechaCorta } from './facturaUtils';
import { diasEntre, fechaDePedido, fechaLargaDia } from './calendarioUtils';

interface Props {
  pedido: Pick<PedidoDistribuidor, 'id' | 'distribuidorId' | 'fechaEntrega' | 'distribuidor'>;
  onClose: () => void;
  onRecibido?: () => void;
}

const SIN_FACTURA = '';

// marcar un pedido como recibido: se elige la factura con la que llegó (las de esa distribuidora
// que no están canceladas ni vinculadas a otro pedido) o se marca sin factura. Si el pedido tiene
// productos desactivados (faltantes), se tildan los que vinieron para activarlos en la tienda:
// arrancan todos tildados; el que no vino se destilda y sigue en faltantes.
export default function RecibirPedidoModal({ pedido, onClose, onRecibido }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const [elegida, setElegida] = useState<string | null>(null);
  // los que se destildaron (así todos arrancan tildados sin esperar a que cargue el pedido)
  const [noVinieron, setNoVinieron] = useState<Set<string>>(new Set());

  const { data, isLoading } = useQuery({
    queryKey: ['distribuidor', pedido.distribuidorId],
    queryFn: () => distribuidores.getById(pedido.distribuidorId),
  });
  // el pedido completo, por sus productos (el calendario manda uno resumido)
  const { data: completo, isLoading: cargandoPedido } = useQuery({
    queryKey: ['pedidos-distribuidor', pedido.id],
    queryFn: () => pedidosDistribuidor.getById(pedido.id),
  });

  const desactivados = (completo?.items ?? []).filter((i) => i.product && !i.product.isActive);
  const activar = desactivados.map((i) => i.product!.id).filter((pid) => !noVinieron.has(pid));

  const fecha = fechaDePedido(pedido);
  const libres = (data?.facturas ?? [])
    .filter((f) => f.status !== 'CANCELLED' && !f.pedidoDistribuidor)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);
  // si hay una factura cargada cerca del día de entrega, es casi seguro la de este pedido
  const sugerida = libres.find((f) => Math.abs(diasEntre(fecha, f.createdAt.slice(0, 10))) <= 3)?.id ?? SIN_FACTURA;
  const seleccion = elegida ?? sugerida;

  const recibirMutation = useMutation({
    mutationFn: () => pedidosDistribuidor.recibir(pedido.id, seleccion || undefined, activar),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
      qc.invalidateQueries({ queryKey: ['distribuidor', pedido.distribuidorId] });
      qc.invalidateQueries({ queryKey: ['faltantes'] });
      if (activar.length) qc.invalidateQueries({ queryKey: ['products'] });
      const activados = activar.length ? ` · ${activar.length} ${activar.length === 1 ? 'producto activado' : 'productos activados'}` : '';
      toast.show(`Pedido de ${pedido.distribuidor.nombre} marcado como recibido${activados}`);
      onRecibido?.();
      onClose();
    },
    onError: (err: any) => toast.show(err.message ?? 'No se pudo marcar como recibido', 'error'),
  });

  const alternar = (pid: string) =>
    setNoVinieron((prev) => {
      const s = new Set(prev);
      if (s.has(pid)) s.delete(pid);
      else s.add(pid);
      return s;
    });

  const opcion = (value: string, contenido: React.ReactNode) => (
    <label
      key={value || 'sin-factura'}
      className={`flex cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-3 ${
        seleccion === value ? 'border-kr-navy bg-kr-yellow-soft' : 'border-kr-line bg-white hover:border-kr-navy/40'
      }`}
    >
      <input
        type="radio"
        name="factura-del-pedido"
        value={value}
        checked={seleccion === value}
        onChange={() => setElegida(value)}
        className="h-4 w-4 flex-shrink-0 accent-kr-navy"
      />
      {contenido}
    </label>
  );

  return (
    <Modal
      title="¿Llegó el pedido?"
      subtitle={`${pedido.distribuidor.nombre} · pedido para el ${fechaLargaDia(fecha)}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonClasses('secondary', 'md')}>
            Volver
          </button>
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => recibirMutation.mutate()}
            disabled={isLoading || cargandoPedido || recibirMutation.isPending}
            className={buttonClasses('success', 'md', 'flex-1 sm:flex-none')}
          >
            {recibirMutation.isPending ? 'Guardando…' : 'Sí, llegó'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-2.5">
        {isLoading ? (
          <div className="h-24 animate-pulse rounded-xl bg-kr-sand" />
        ) : libres.length === 0 ? (
          // sin facturas para vincular: es solo confirmar
          <p className="text-base font-bold">
            Se marca como recibido el pedido a <strong>{pedido.distribuidor.nombre}</strong>. Si después cargás la factura, la podés vincular desde ahí.
          </p>
        ) : (
          <>
            <p className="text-sm font-bold text-kr-muted">¿Con qué factura llegó? (opcional) Queda vinculada al pedido para comparar lo que pediste con lo que vino.</p>
            {libres.map((f) =>
              opcion(
                f.id,
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
                  {f.imageUrl ? <Camera size={18} weight="bold" className="text-kr-muted" /> : <NotePencil size={18} weight="bold" className="text-kr-muted" />}
                  <span className="font-extrabold">Factura del {fechaCorta(f.createdAt)}</span>
                  <span className="text-sm font-bold tabular-nums text-kr-muted">
                    {f.items.length} {f.items.length === 1 ? 'producto' : 'productos'} · {money(f.total)}
                  </span>
                  <Chip tone={FACTURA_STATUS_TONE[f.status]}>{FACTURA_STATUS_LABEL[f.status]}</Chip>
                </span>
              )
            )}
            {opcion(
              SIN_FACTURA,
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">Sin factura</span>
                <span className="block text-[13px] font-bold text-kr-muted">La cargás después o no vino con factura.</span>
              </span>
            )}
          </>
        )}

        {desactivados.length > 0 && (
          <fieldset className="mt-2 flex flex-col gap-1.5 rounded-xl border-[1.5px] border-kr-line bg-kr-paper px-3.5 py-3">
            <legend className="px-1 text-sm font-extrabold">Activar en la tienda los que llegaron</legend>
            <p className="text-[13px] font-bold text-kr-muted">
              Estos productos del pedido están desactivados. Destildá el que no vino: sigue desactivado y queda en faltantes para el próximo pedido.
            </p>
            {desactivados.map((i) => {
              const pid = i.product!.id;
              return (
                <label key={i.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-white">
                  <input
                    type="checkbox"
                    checked={!noVinieron.has(pid)}
                    onChange={() => alternar(pid)}
                    className="h-5 w-5 flex-shrink-0 accent-kr-green-dark"
                  />
                  <span className="min-w-0 flex-1 font-extrabold leading-snug">{i.product!.title}</span>
                  <span className="text-sm font-bold tabular-nums text-kr-muted">× {i.cantidad}</span>
                </label>
              );
            })}
          </fieldset>
        )}
      </div>
    </Modal>
  );
}
