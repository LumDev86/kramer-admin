'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { distribuidores } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import PedidoDistribuidorForm from '@/components/forms/PedidoDistribuidorForm';

export default function NuevoPedidoDistribuidorPage() {
  return (
    <Suspense>
      <NuevoPedido />
    </Suspense>
  );
}

function NuevoPedido() {
  const { id } = useParams() as { id: string };
  const fecha = useSearchParams().get('fecha') ?? undefined;
  const { data, isLoading } = useQuery({ queryKey: ['distribuidor', id], queryFn: () => distribuidores.getById(id) });

  return (
    <>
      <PageHeader back={{ href: `/distribuidoras/${id}`, label: data?.nombre ?? 'Distribuidora' }} title="Nuevo pedido" subtitle={data?.nombre} />
      {isLoading ? (
        <div className="h-72 w-full max-w-2xl animate-pulse rounded-2xl bg-white" />
      ) : data ? (
        <PedidoDistribuidorForm distribuidor={data} fechaInicial={fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : undefined} />
      ) : (
        <p className="text-sm font-bold text-kr-muted">No se encontró la distribuidora.</p>
      )}
    </>
  );
}
