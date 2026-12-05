'use client';

import Link from 'next/link';
import { CheckCircle, PaperPlaneTilt, Truck } from '@phosphor-icons/react';
import type { PedidoDistribuidor } from '@/lib/api';
import Chip from '@/components/ui/Chip';
import { buttonClasses } from '@/components/ui/Button';
import {
  PEDIDO_DISTRIBUIDOR_LABEL,
  PEDIDO_DISTRIBUIDOR_TONE,
  diaQueSePidio,
  etiquetaDia,
  fechaDePedido,
  fechaLargaDia,
  nuevoPedidoHref,
  pedidoHref,
} from './calendarioUtils';

interface Props {
  pedidos: PedidoDistribuidor[];
  // pedidos que se le hicieron a una distribuidora ese día (llegan otro día)
  hechos?: PedidoDistribuidor[];
  habituales?: { id: string; nombre: string }[];
  // fecha del día que se muestra: para "Cargar pedido" de una entrega habitual
  fecha?: string;
  hoy: string;
  onRecibir: (pedido: PedidoDistribuidor) => void;
  // atrasados: muestra para qué día era cada pedido
  mostrarFecha?: boolean;
  vacio?: string;
}

const MAX_ITEMS = 6;

// qué distribuidoras llegan un día: los pedidos cargados (con lo que se pidió, si se cargó, y el
// botón "Llegó"), los pedidos que se hicieron ese día y las que entregan siempre ese día sin pedido
// cargado. Lo usan el calendario y la tira de Ventas.
export default function EntregasDelDia({ pedidos, hechos = [], habituales = [], fecha, hoy, onRecibir, mostrarFecha, vacio }: Props) {
  if (pedidos.length === 0 && hechos.length === 0 && habituales.length === 0) {
    return <p className="rounded-xl bg-kr-paper px-4 py-6 text-center text-sm font-bold text-kr-muted">{vacio ?? 'No llega ninguna distribuidora.'}</p>;
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {pedidos.map((p) => (
        <li key={p.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-kr-line bg-white px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Truck size={20} weight="bold" className="flex-shrink-0 text-kr-blue" />
            <span className="font-extrabold">{p.distribuidor.nombre}</span>
            <Chip tone={PEDIDO_DISTRIBUIDOR_TONE[p.estado]}>{PEDIDO_DISTRIBUIDOR_LABEL[p.estado]}</Chip>
            {mostrarFecha && (
              <span className="text-[13px] font-extrabold text-kr-orange-dark">Era para {etiquetaDia(fechaDePedido(p), hoy).toLowerCase()}</span>
            )}
          </div>
          <p className="pl-[30px] text-[13px] font-bold text-kr-muted">
            Pedido {diaQueSePidio(p) === hoy ? 'hoy' : `el ${fechaLargaDia(diaQueSePidio(p))}`}
            {p.items.length === 0 && !p.nota && ' · sin detalle de productos'}
          </p>
          {p.items.length > 0 && (
            <ul className="flex flex-col gap-0.5 pl-[30px] text-sm font-bold">
              {p.items.slice(0, MAX_ITEMS).map((i) => (
                <li key={i.id} className="flex gap-2">
                  <span className="w-10 flex-shrink-0 text-right tabular-nums text-kr-muted">{i.cantidad} ×</span>
                  <span className="min-w-0 break-words">{i.product?.title ?? i.nombre}</span>
                </li>
              ))}
              {p.items.length > MAX_ITEMS && (
                <li className="pl-12 text-[13px] text-kr-muted">y {p.items.length - MAX_ITEMS} más…</li>
              )}
            </ul>
          )}
          {p.nota && <p className="pl-[30px] text-sm font-bold italic text-kr-muted [overflow-wrap:anywhere]">“{p.nota}”</p>}
          <div className="flex flex-wrap gap-2 pl-[30px]">
            {p.estado === 'PENDIENTE' && (
              <button type="button" onClick={() => onRecibir(p)} className={buttonClasses('success', 'sm')}>
                <CheckCircle size={18} weight="bold" />
                Llegó
              </button>
            )}
            <Link href={pedidoHref(p.distribuidorId, p.id)} className={buttonClasses('ghost', 'sm')}>
              Ver pedido
            </Link>
          </div>
        </li>
      ))}
      {habituales.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-xl border-[1.5px] border-dashed border-kr-line bg-kr-paper px-3.5 py-3">
          <Truck size={20} weight="bold" className="flex-shrink-0 text-kr-muted" />
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">{d.nombre}</span>
            <span className="block text-[13px] font-bold text-kr-muted">Entrega habitual · sin pedido cargado</span>
          </span>
          {fecha && (
            <Link href={nuevoPedidoHref(d.id, fecha)} className={buttonClasses('secondary', 'sm')}>
              Cargar pedido
            </Link>
          )}
        </li>
      ))}
      {hechos.map((p) => (
        <li key={`hecho-${p.id}`} className="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-xl border-[1.5px] border-kr-blue/30 bg-kr-paper px-3.5 py-3">
          <PaperPlaneTilt size={20} weight="bold" className="flex-shrink-0 text-kr-blue" />
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">Pedido a {p.distribuidor.nombre}</span>
            <span className="block text-[13px] font-bold text-kr-muted">
              {p.estado === 'RECIBIDO' ? 'Ya llegó' : `Llega ${etiquetaDia(fechaDePedido(p), hoy) === 'Mañana' ? 'mañana' : `el ${fechaLargaDia(fechaDePedido(p))}`}`}
            </span>
          </span>
          <Link href={pedidoHref(p.distribuidorId, p.id)} className={buttonClasses('ghost', 'sm')}>
            Ver pedido
          </Link>
        </li>
      ))}
    </ul>
  );
}
