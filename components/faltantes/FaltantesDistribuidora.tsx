'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ListChecks, ShoppingCartSimple } from '@phosphor-icons/react';
import { distribuidores, faltantes } from '@/lib/api';
import EnviarWhatsapp from '@/components/distribuidoras/EnviarWhatsapp';
import { mensajeDePedido } from '@/components/distribuidoras/mensajeWhatsapp';
import SearchInput from '@/components/ui/SearchInput';
import { buttonClasses } from '@/components/ui/Button';
import { conVolver } from '@/lib/volver';
import FaltanteFila, { coincide } from './FaltanteFila';

interface Props {
  distribuidorId: string;
}

// pestaña "Faltantes" de la ficha de una distribuidora: lo que se terminó y hay que pedirle a
// ELLA. "Armar pedido" abre el pedido nuevo con los que falta pedir y sus cantidades.
export default function FaltantesDistribuidora({ distribuidorId }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['faltantes', distribuidorId],
    queryFn: () => faltantes.getAll(distribuidorId),
  });
  // nombre y teléfono para "Mandar lista" (ya está en caché: lo pide la ficha)
  const { data: distribuidor } = useQuery({
    queryKey: ['distribuidor', distribuidorId],
    queryFn: () => distribuidores.getById(distribuidorId),
  });

  const aqui = `/distribuidoras/${distribuidorId}?tab=faltantes`;
  const lista = data ?? [];
  const porPedir = lista.filter((f) => f.estado === 'PENDIENTE');
  const pedidos = lista.filter((f) => f.estado === 'PEDIDO');
  const visibles = (l: typeof lista) => l.filter((f) => coincide(f, busqueda));

  if (isLoading) return <div className="h-40 animate-pulse rounded-2xl bg-white" />;
  if (isError) {
    return <p className="rounded-2xl border border-kr-line bg-white px-4 py-10 text-center text-sm font-bold text-kr-muted">No se pudieron cargar los faltantes.</p>;
  }
  if (lista.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-kr-line bg-white px-4 py-10 text-center">
        <ListChecks size={32} weight="bold" className="text-kr-muted" />
        <p className="max-w-md text-sm font-bold text-kr-muted">
          No hay faltantes de esta distribuidora. Cuando desactives un producto que le comprás a ella, aparece acá.
        </p>
      </div>
    );
  }

  const grupo = (titulo: string, items: typeof lista, extra?: React.ReactNode) => {
    const vis = visibles(items);
    if (items.length === 0) return null;
    return (
      <section aria-label={titulo} className="rounded-2xl border border-kr-line bg-white">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-t-2xl border-b border-kr-line bg-kr-paper px-3 py-2.5 md:px-4">
          <h2 className="font-extrabold">{titulo}</h2>
          <span className="text-sm font-bold text-kr-muted">{items.length}</span>
          <span className="flex-1" />
          {extra}
        </header>
        {vis.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm font-bold text-kr-muted">Ninguno coincide con &quot;{busqueda.trim()}&quot;.</p>
        ) : (
          <ul>{vis.map((f) => <FaltanteFila key={f.id} f={f} aqui={aqui} />)}</ul>
        )}
      </section>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <SearchInput
        label="Buscar faltante"
        placeholder="Buscar por nombre o código de barras"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        className="flex-none basis-auto md:max-w-md"
      />
      {grupo(
        'Para pedir',
        porPedir,
        porPedir.length > 0 && (
          <span className="flex flex-wrap gap-2">
            {distribuidor && (
              // la lista tal cual, sin cargar el pedido (para consultar precios o stock antes)
              <EnviarWhatsapp
                distribuidorId={distribuidorId}
                telefono={distribuidor.telefono}
                size="sm"
                label="Mandar lista"
                mensaje={mensajeDePedido({
                  distribuidora: distribuidor.nombre,
                  lineas: porPedir.map((f) => ({ nombre: f.product.title, cantidad: f.cantidad })),
                })}
              />
            )}
            <Link
              href={conVolver(`/distribuidoras/${distribuidorId}/pedidos/nuevo?faltantes=1`, aqui)}
              className={buttonClasses('primary', 'sm')}
            >
              <ShoppingCartSimple size={16} weight="bold" />
              Armar pedido ({porPedir.length})
            </Link>
          </span>
        )
      )}
      {grupo('Ya pedidos', pedidos, <span className="text-[13px] font-bold text-kr-muted">Salen solos cuando llegan y se activan.</span>)}
    </div>
  );
}
