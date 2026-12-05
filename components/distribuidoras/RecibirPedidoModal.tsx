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
// que no están canceladas ni vinculadas a otro pedido) o se marca sin factura
export default function RecibirPedidoModal({ pedido, onClose, onRecibido }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const [elegida, setElegida] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['distribuidor', pedido.distribuidorId],
    queryFn: () => distribuidores.getById(pedido.distribuidorId),
  });

  const fecha = fechaDePedido(pedido);
  const libres = (data?.facturas ?? [])
    .filter((f) => f.status !== 'CANCELLED' && !f.pedidoDistribuidor)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);
  // si hay una factura cargada cerca del día de entrega, es casi seguro la de este pedido
  const sugerida = libres.find((f) => Math.abs(diasEntre(fecha, f.createdAt.slice(0, 10))) <= 3)?.id ?? SIN_FACTURA;
  const seleccion = elegida ?? sugerida;

  const recibirMutation = useMutation({
    mutationFn: () => pedidosDistribuidor.recibir(pedido.id, seleccion || undefined),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
      qc.invalidateQueries({ queryKey: ['distribuidor', pedido.distribuidorId] });
      toast.show(`Pedido de ${pedido.distribuidor.nombre} marcado como recibido`);
      onRecibido?.();
      onClose();
    },
    onError: (err: any) => toast.show(err.message ?? 'No se pudo marcar como recibido', 'error'),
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
            disabled={isLoading || recibirMutation.isPending}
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
      </div>
    </Modal>
  );
}
