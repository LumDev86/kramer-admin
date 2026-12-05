'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, Truck } from '@phosphor-icons/react';
import { Factura, pedidosDistribuidor } from '@/lib/api';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { diasEntre, fechaDePedido, fechaLargaDia, pedidoHref, resumenPedido } from './calendarioUtils';

const MAX_OPCIONES = 3;

// en la factura: si llegó con un pedido cargado, lo muestra; si no, ofrece los pedidos pendientes
// de esa distribuidora para marcar el que corresponde como recibido con esta factura
export default function PedidoDeLaFactura({ distribuidorId, factura }: { distribuidorId: string; factura: Factura }) {
  const qc = useQueryClient();
  const toast = useToast();
  const vinculado = factura.pedidoDistribuidor;

  const { data } = useQuery({
    queryKey: ['pedidos-distribuidor', { distribuidorId, estado: 'PENDIENTE', limit: 20 }],
    queryFn: () => pedidosDistribuidor.getAll({ distribuidorId, estado: 'PENDIENTE', limit: 20 }),
    enabled: !vinculado && factura.status !== 'CANCELLED',
  });

  const recibirMutation = useMutation({
    mutationFn: (pedidoId: string) => pedidosDistribuidor.recibir(pedidoId, factura.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
      qc.invalidateQueries({ queryKey: ['distribuidor', distribuidorId] });
      toast.show('Pedido marcado como recibido con esta factura');
    },
    onError: (err: any) => toast.show(err.message ?? 'No se pudo marcar el pedido como recibido', 'error'),
  });

  if (vinculado) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-kr-green-soft px-4 py-3">
        <Truck size={22} weight="bold" className="flex-shrink-0 text-kr-green-dark" />
        <span className="min-w-[180px] flex-1 text-sm font-bold">Llegó con el pedido para el {fechaLargaDia(vinculado.fechaEntrega.slice(0, 10))}.</span>
        <Link href={pedidoHref(distribuidorId, vinculado.id)} className={buttonClasses('secondary', 'md')}>
          Ver pedido
        </Link>
      </div>
    );
  }

  const fechaFactura = factura.createdAt.slice(0, 10);
  // los más cercanos al día en que se cargó la factura primero
  const opciones = [...(data?.data ?? [])]
    .sort((a, b) => Math.abs(diasEntre(fechaFactura, fechaDePedido(a))) - Math.abs(diasEntre(fechaFactura, fechaDePedido(b))))
    .slice(0, MAX_OPCIONES);
  if (factura.status === 'CANCELLED' || opciones.length === 0) return null;

  return (
    <section aria-label="Pedido de esta factura" className="flex flex-col gap-2.5 rounded-2xl border-[1.5px] border-kr-blue/40 bg-kr-blue-soft px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-extrabold">
        <Truck size={20} weight="bold" className="flex-shrink-0 text-kr-blue" />
        ¿Esta factura es de un pedido que cargaste? Marcalo como recibido.
      </p>
      <ul className="flex flex-col gap-2">
        {opciones.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white px-3 py-2">
            <span className="min-w-[160px] flex-1">
              <Link href={pedidoHref(distribuidorId, p.id)} className="block font-extrabold hover:underline">
                Pedido para el {fechaLargaDia(fechaDePedido(p))}
              </Link>
              <span className="block truncate text-[13px] font-bold text-kr-muted">{resumenPedido(p)}</span>
            </span>
            <button
              type="button"
              onClick={() => recibirMutation.mutate(p.id)}
              disabled={recibirMutation.isPending}
              className={buttonClasses('secondary', 'sm')}
            >
              <CalendarCheck size={16} weight="bold" />
              Es este, llegó
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
