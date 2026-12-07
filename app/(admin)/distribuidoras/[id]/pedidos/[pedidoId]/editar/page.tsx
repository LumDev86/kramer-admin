'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { distribuidores, pedidosDistribuidor } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import PedidoDistribuidorForm from '@/components/forms/PedidoDistribuidorForm';
import { pedidoHref } from '@/components/distribuidoras/calendarioUtils';
import { conVolver } from '@/lib/volver';

export default function EditarPedidoDistribuidorPage() {
  return (
    <Suspense>
      <EditarPedido />
    </Suspense>
  );
}

function EditarPedido() {
  const { id, pedidoId } = useParams() as { id: string; pedidoId: string };
  // vuelve al pedido, que sigue sabiendo a dónde volver (Ventas, el calendario…)
  const volver = useSearchParams().get('volver');
  const alPedido = conVolver(pedidoHref(id, pedidoId), volver);
  const { data: distribuidor } = useQuery({ queryKey: ['distribuidor', id], queryFn: () => distribuidores.getById(id) });
  const { data: pedido, isLoading } = useQuery({
    queryKey: ['pedidos-distribuidor', pedidoId],
    queryFn: () => pedidosDistribuidor.getById(pedidoId),
  });

  return (
    <>
      <PageHeader back={{ href: alPedido, label: 'Pedido' }} title="Editar pedido" subtitle={distribuidor?.nombre} />
      {isLoading || !distribuidor ? (
        <div className="h-72 w-full max-w-2xl animate-pulse rounded-2xl bg-white" />
      ) : !pedido ? (
        <p className="text-sm font-bold text-kr-muted">No se encontró el pedido.</p>
      ) : pedido.estado !== 'PENDIENTE' ? (
        <p className="rounded-2xl bg-kr-sand px-4 py-3 text-sm font-bold text-kr-muted">
          Este pedido ya no está pendiente: no se puede editar.{' '}
          <Link href={alPedido} className="text-kr-blue underline">Volver al pedido</Link>
        </p>
      ) : (
        // key: si llega un pedido nuevo de la query, el formulario arranca de cero con esos datos
        <PedidoDistribuidorForm key={pedido.id} distribuidor={distribuidor} pedido={{ ...pedido, factura: null }} volver={volver} />
      )}
    </>
  );
}
