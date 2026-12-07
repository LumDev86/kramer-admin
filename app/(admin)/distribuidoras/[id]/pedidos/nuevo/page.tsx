'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { distribuidores } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import PedidoDistribuidorForm from '@/components/forms/PedidoDistribuidorForm';
import { volverA } from '@/lib/volver';

export default function NuevoPedidoDistribuidorPage() {
  return (
    <Suspense>
      <NuevoPedido />
    </Suspense>
  );
}

function NuevoPedido() {
  const { id } = useParams() as { id: string };
  const params = useSearchParams();
  const fecha = params.get('fecha') ?? undefined;
  // desde Ventas o el calendario: volver ahí, no a la distribuidora
  const volver = params.get('volver');
  const { data, isLoading } = useQuery({ queryKey: ['distribuidor', id], queryFn: () => distribuidores.getById(id) });

  return (
    <>
      <PageHeader
        back={volverA(volver, { href: `/distribuidoras/${id}`, label: data?.nombre ?? 'Distribuidora' })}
        title="Nuevo pedido"
        subtitle={data?.nombre}
      />
      {isLoading ? (
        <div className="h-72 w-full max-w-2xl animate-pulse rounded-2xl bg-white" />
      ) : data ? (
        <PedidoDistribuidorForm
          distribuidor={data}
          fechaInicial={fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : undefined}
          volver={volver}
        />
      ) : (
        <p className="text-sm font-bold text-kr-muted">No se encontró la distribuidora.</p>
      )}
    </>
  );
}
