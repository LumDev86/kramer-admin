'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowBendUpRight, CheckCircle, NotePencil, PaperPlaneTilt, Truck } from '@phosphor-icons/react';
import type { NotaDelDia, PedidoDistribuidor } from '@/lib/api';
import Chip from '@/components/ui/Chip';
import { buttonClasses } from '@/components/ui/Button';
import { conVolver } from '@/lib/volver';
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
  // notas del día por distribuidora (ej. un feriado: "pasa el martes")
  notas?: NotaDelDia[];
  // sin estos, no se muestran los botones "Nota" / "Pasar a otro día"
  onNota?: (distribuidor: { id: string; nombre: string }, texto?: string) => void;
  onMover?: (pedido: PedidoDistribuidor) => void;
  // a dónde vuelven las pantallas que se abren desde acá (por defecto, la ruta actual)
  origen?: string;
  // atrasados: muestra para qué día era cada pedido
  mostrarFecha?: boolean;
  vacio?: string;
}

const MAX_ITEMS = 6;

// la nota de una distribuidora ese día: tocarla la edita
function NotaDeLaFila({ texto, onEditar }: { texto: string; onEditar?: () => void }) {
  const contenido = (
    <>
      <NotePencil size={16} weight="bold" className="mt-0.5 flex-shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{texto}</span>
    </>
  );
  const clases = 'flex w-full items-start gap-1.5 rounded-lg bg-kr-yellow-soft px-2.5 py-1.5 text-left text-sm font-extrabold text-kr-navy';
  return onEditar ? (
    <button type="button" onClick={onEditar} title="Editar la nota" className={`${clases} hover:ring-1 hover:ring-kr-navy/30`}>
      {contenido}
    </button>
  ) : (
    <p className={clases}>{contenido}</p>
  );
}

// qué distribuidoras llegan un día: los pedidos cargados (con lo que se pidió, si se cargó, y el
// botón "Llegó"), los pedidos que se hicieron ese día y las que entregan siempre ese día sin pedido
// cargado. Cada distribuidora puede tener una nota del día. Lo usan el calendario y la tira de Ventas.
export default function EntregasDelDia({
  pedidos,
  hechos = [],
  habituales = [],
  fecha,
  hoy,
  onRecibir,
  notas = [],
  onNota,
  onMover,
  origen,
  mostrarFecha,
  vacio,
}: Props) {
  // los links llevan de dónde se viene (Ventas o el calendario), para que "volver" regrese acá
  const ruta = usePathname();
  const aqui = origen ?? ruta;
  const notaDe = new Map(notas.map((n) => [n.distribuidorId, n.texto]));
  const enLaLista = new Set([...pedidos.map((p) => p.distribuidorId), ...habituales.map((h) => h.id)]);
  // notas de distribuidoras que ese día no figuran (ej. el pedido se pasó a otro día)
  const sueltas = notas.filter((n) => !enLaLista.has(n.distribuidorId));

  if (pedidos.length === 0 && hechos.length === 0 && habituales.length === 0 && sueltas.length === 0) {
    return <p className="rounded-xl bg-kr-paper px-4 py-6 text-center text-sm font-bold text-kr-muted">{vacio ?? 'No llega ninguna distribuidora.'}</p>;
  }

  const editarNota = (d: { id: string; nombre: string }) => (onNota ? () => onNota(d, notaDe.get(d.id)) : undefined);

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
          {/* la nota del día solo tiene sentido en el día que se mira (no en la lista de atrasados) */}
          {!mostrarFecha && notaDe.has(p.distribuidorId) && (
            <div className="pl-[30px]">
              <NotaDeLaFila texto={notaDe.get(p.distribuidorId)!} onEditar={editarNota(p.distribuidor)} />
            </div>
          )}
          <div className="flex flex-wrap gap-2 pl-[30px]">
            {p.estado === 'PENDIENTE' && (
              <button type="button" onClick={() => onRecibir(p)} className={buttonClasses('success', 'sm')}>
                <CheckCircle size={18} weight="bold" />
                Llegó
              </button>
            )}
            {p.estado === 'PENDIENTE' && onMover && (
              <button type="button" onClick={() => onMover(p)} className={buttonClasses('secondary', 'sm')}>
                <ArrowBendUpRight size={18} weight="bold" />
                Pasar a otro día
              </button>
            )}
            {onNota && !mostrarFecha && !notaDe.has(p.distribuidorId) && (
              <button type="button" onClick={editarNota(p.distribuidor)} className={buttonClasses('ghost', 'sm')}>
                <NotePencil size={18} weight="bold" />
                Nota
              </button>
            )}
            <Link href={conVolver(pedidoHref(p.distribuidorId, p.id), aqui)} className={buttonClasses('ghost', 'sm')}>
              Ver pedido
            </Link>
          </div>
        </li>
      ))}
      {habituales.map((d) => (
        <li key={d.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-dashed border-kr-line bg-kr-paper px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <Truck size={20} weight="bold" className="flex-shrink-0 text-kr-muted" />
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">{d.nombre}</span>
              <span className="block text-[13px] font-bold text-kr-muted">Entrega habitual · sin pedido cargado</span>
            </span>
          </div>
          {notaDe.has(d.id) && (
            <div className="pl-[30px]">
              <NotaDeLaFila texto={notaDe.get(d.id)!} onEditar={editarNota(d)} />
            </div>
          )}
          {/* los botones abajo: al lado del nombre lo partían en el panel angosto del calendario */}
          {((onNota && !notaDe.has(d.id)) || fecha) && (
            <div className="flex flex-wrap gap-2 pl-[30px]">
              {fecha && (
                <Link href={conVolver(nuevoPedidoHref(d.id, fecha), aqui)} className={buttonClasses('secondary', 'sm')}>
                  Cargar pedido
                </Link>
              )}
              {onNota && !notaDe.has(d.id) && (
                <button type="button" onClick={editarNota(d)} className={buttonClasses('ghost', 'sm')}>
                  <NotePencil size={18} weight="bold" />
                  Nota
                </button>
              )}
            </div>
          )}
        </li>
      ))}
      {sueltas.map((n) => (
        <li key={`nota-${n.id}`} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-kr-line bg-white px-3.5 py-3">
          <span className="flex items-center gap-2.5">
            <NotePencil size={20} weight="bold" className="flex-shrink-0 text-kr-muted" />
            <span className="font-extrabold">{n.distribuidor.nombre}</span>
          </span>
          <div className="pl-[30px]">
            <NotaDeLaFila texto={n.texto} onEditar={editarNota(n.distribuidor)} />
          </div>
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
          <Link href={conVolver(pedidoHref(p.distribuidorId, p.id), aqui)} className={buttonClasses('ghost', 'sm')}>
            Ver pedido
          </Link>
        </li>
      ))}
    </ul>
  );
}
