'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { distribuidores, faltantes } from '@/lib/api';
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
  // "Armar pedido" desde los faltantes de la distribuidora: arranca con los que falta pedir
  const desdeFaltantes = params.get('faltantes') === '1';
  const { data, isLoading } = useQuery({ queryKey: ['distribuidor', id], queryFn: () => distribuidores.getById(id) });
  const { data: susFaltantes, isLoading: cargandoFaltantes } = useQuery({
    queryKey: ['faltantes', id],
    queryFn: () => faltantes.getAll(id),
    enabled: desdeFaltantes,
  });

  const lineasIniciales = desdeFaltantes
    ? susFaltantes
        ?.filter((f) => f.estado === 'PENDIENTE')
        .map((f) => ({
          productId: f.product.id,
          title: f.product.title,
          imageUrl: f.product.imageUrl,
          // sin cantidad propuesta (nunca entró por factura): 1, se cambia en el formulario
          cantidad: String(f.cantidad ?? 1),
        }))
    : undefined;

  return (
    <>
      <PageHeader
        back={volverA(volver, { href: `/distribuidoras/${id}`, label: data?.nombre ?? 'Distribuidora' })}
        title="Nuevo pedido"
        subtitle={desdeFaltantes && data ? `${data.nombre} · con los faltantes para pedir` : data?.nombre}
      />
      {isLoading || (desdeFaltantes && cargandoFaltantes) ? (
        <div className="h-72 w-full max-w-2xl animate-pulse rounded-2xl bg-white" />
      ) : data ? (
        <PedidoDistribuidorForm
          distribuidor={data}
          fechaInicial={fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : undefined}
          volver={volver}
          lineasIniciales={lineasIniciales}
        />
      ) : (
        <p className="text-sm font-bold text-kr-muted">No se encontró la distribuidora.</p>
      )}
    </>
  );
}
