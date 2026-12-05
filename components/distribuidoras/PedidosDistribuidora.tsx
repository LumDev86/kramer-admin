'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CaretRight, Receipt } from '@phosphor-icons/react';
import { pedidosDistribuidor, PedidoDistribuidor } from '@/lib/api';
import Chip from '@/components/ui/Chip';
import { buttonClasses } from '@/components/ui/Button';
import {
  PEDIDO_DISTRIBUIDOR_LABEL,
  PEDIDO_DISTRIBUIDOR_TONE,
  etiquetaDia,
  fechaDePedido,
  hoyISO,
  nuevoPedidoHref,
  pedidoHref,
  resumenPedido,
} from './calendarioUtils';

const LIMIT_HISTORIAL = 20;
// los pendientes son pocos (lo que está por llegar): se muestran todos juntos
const LIMIT_PENDIENTES = 100;

const FILA = 'grid items-center gap-x-3 gap-y-1 px-3 py-3 grid-cols-[minmax(0,1fr)_auto_20px] md:px-4 md:grid-cols-[120px_minmax(0,1fr)_110px_20px]';

// pedidos a esta distribuidora: arriba los que están por llegar (el más próximo primero), abajo
// el historial (recibidos y cancelados, el más reciente primero)
export default function PedidosDistribuidora({ distribuidorId }: { distribuidorId: string }) {
  const [page, setPage] = useState(1);
  const hoy = hoyISO();

  const { data: pendientes, isLoading: cargandoPendientes } = useQuery({
    queryKey: ['pedidos-distribuidor', { distribuidorId, estado: 'PENDIENTE', limit: LIMIT_PENDIENTES }],
    queryFn: () => pedidosDistribuidor.getAll({ distribuidorId, estado: 'PENDIENTE', limit: LIMIT_PENDIENTES }),
  });
  const { data: historial, isLoading: cargandoHistorial } = useQuery({
    queryKey: ['pedidos-distribuidor', { distribuidorId, historial: true, page }],
    queryFn: () => pedidosDistribuidor.getAll({ distribuidorId, historial: true, page, limit: LIMIT_HISTORIAL }),
  });

  if (cargandoPendientes || cargandoHistorial) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-kr-line bg-white p-4">
        {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-kr-sand" />)}
      </div>
    );
  }

  if (!pendientes?.data.length && !historial?.data.length) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-kr-line bg-white px-4 py-10 text-center">
        <p className="text-sm font-bold text-kr-muted">Todavía no cargaste pedidos a esta distribuidora.</p>
        <Link href={nuevoPedidoHref(distribuidorId)} className={buttonClasses('secondary', 'md')}>Cargar el primero</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Lista titulo="Por llegar" vacio="No hay pedidos pendientes." pedidos={pendientes?.data ?? []} distribuidorId={distribuidorId} hoy={hoy} />
      {!!historial?.data.length && (
        <Lista titulo="Historial" pedidos={historial.data} distribuidorId={distribuidorId} hoy={hoy}>
          {historial.meta.totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 border-t border-kr-line bg-kr-paper px-4 py-2.5">
              <p className="text-xs font-bold text-kr-muted">Página {historial.meta.page} de {historial.meta.totalPages}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPage((n) => n - 1)} disabled={page === 1} className={buttonClasses('secondary', 'sm')}>Anterior</button>
                <button type="button" onClick={() => setPage((n) => n + 1)} disabled={page === historial.meta.totalPages} className={buttonClasses('secondary', 'sm')}>Siguiente</button>
              </div>
            </div>
          )}
        </Lista>
      )}
    </div>
  );
}

function Lista({
  titulo,
  vacio,
  pedidos,
  distribuidorId,
  hoy,
  children,
}: {
  titulo: string;
  vacio?: string;
  pedidos: PedidoDistribuidor[];
  distribuidorId: string;
  hoy: string;
  children?: React.ReactNode;
}) {
  return (
    <section aria-label={titulo} className="overflow-hidden rounded-2xl border border-kr-line bg-white">
      <div className={`${FILA} border-b border-kr-line bg-kr-paper text-xs font-extrabold uppercase tracking-wide text-kr-muted`}>
        <span className="text-kr-navy">{titulo}</span>
        <span className="hidden md:block">Pedido</span>
        <span className="hidden md:block">Estado</span>
        <span />
      </div>
      {pedidos.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm font-bold text-kr-muted">{vacio}</p>
      ) : (
        <ul>
          {pedidos.map((p) => {
            const fecha = fechaDePedido(p);
            const atrasado = p.estado === 'PENDIENTE' && fecha < hoy;
            return (
              <li key={p.id} className="border-b border-dashed border-kr-line last:border-b-0">
                <Link href={pedidoHref(distribuidorId, p.id)} className={`${FILA} hover:bg-kr-paper`}>
                  <span className="flex min-w-0 flex-col md:contents">
                    <span className={`font-extrabold tabular-nums ${atrasado ? 'text-kr-orange-dark' : ''}`}>
                      {etiquetaDia(fecha, hoy)}
                      {atrasado && <span className="block text-xs">atrasado</span>}
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-bold text-kr-muted md:text-sm">
                      {p.factura && <Receipt size={16} weight="bold" className="flex-shrink-0" aria-label="Con factura" />}
                      <span className="truncate">{resumenPedido(p)}</span>
                    </span>
                  </span>
                  <span><Chip tone={PEDIDO_DISTRIBUIDOR_TONE[p.estado]}>{PEDIDO_DISTRIBUIDOR_LABEL[p.estado]}</Chip></span>
                  <CaretRight size={18} weight="bold" className="text-kr-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {children}
    </section>
  );
}
