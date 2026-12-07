'use client';

import { Suspense, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { conVolver, volverA, volverValido } from '@/lib/volver';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowCounterClockwise, CalendarCheck, PencilSimple, Receipt, Trash, XCircle } from '@phosphor-icons/react';
import { pedidosDistribuidor, PedidoDistribuidorDetalle } from '@/lib/api';
import { money } from '@/lib/format';
import PageHeader from '@/components/ui/PageHeader';
import Card, { CardTitle } from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import RecibirPedidoModal from '@/components/distribuidoras/RecibirPedidoModal';
import EnviarWhatsapp from '@/components/distribuidoras/EnviarWhatsapp';
import { mensajeDePedido } from '@/components/distribuidoras/mensajeWhatsapp';
import { FACTURA_STATUS_LABEL, FACTURA_STATUS_TONE, facturaHref, fechaCorta } from '@/components/distribuidoras/facturaUtils';
import {
  PEDIDO_DISTRIBUIDOR_LABEL,
  PEDIDO_DISTRIBUIDOR_TONE,
  diaQueSePidio,
  diasEntre,
  fechaDePedido,
  fechaLargaDia,
  hoyISO,
} from '@/components/distribuidoras/calendarioUtils';

type Accion = 'cancelar' | 'eliminar' | null;

export default function PedidoDistribuidorPage() {
  return (
    <Suspense>
      <PedidoDistribuidor />
    </Suspense>
  );
}

function PedidoDistribuidor() {
  const { id, pedidoId } = useParams() as { id: string; pedidoId: string };
  // si se abrió desde Ventas o el calendario, "volver" (y eliminar) regresan ahí
  const volver = useSearchParams().get('volver');
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const [recibiendo, setRecibiendo] = useState(false);
  const [accion, setAccion] = useState<Accion>(null);
  const [errorAccion, setErrorAccion] = useState('');

  const { data: pedido, isLoading, error } = useQuery({
    queryKey: ['pedidos-distribuidor', pedidoId],
    queryFn: () => pedidosDistribuidor.getById(pedidoId),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
    qc.invalidateQueries({ queryKey: ['distribuidor', id] });
  };

  const cancelarMutation = useMutation({
    mutationFn: () => pedidosDistribuidor.cancelar(pedidoId),
    onSuccess: () => { invalidate(); setAccion(null); toast.show('Pedido cancelado'); },
    onError: (err: any) => setErrorAccion(err.message ?? 'No se pudo cancelar el pedido'),
  });

  const eliminarMutation = useMutation({
    mutationFn: () => pedidosDistribuidor.delete(pedidoId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
      toast.show('Pedido eliminado');
      router.push(volverValido(volver) ?? `/distribuidoras/${id}`);
    },
    onError: (err: any) => setErrorAccion(err.message ?? 'No se pudo eliminar el pedido'),
  });

  const reabrirMutation = useMutation({
    mutationFn: () => pedidosDistribuidor.reabrir(pedidoId),
    onSuccess: () => { invalidate(); toast.show('El pedido volvió a pendiente'); },
    onError: (err: any) => toast.show(err.message ?? 'No se pudo volver a pendiente', 'error'),
  });

  if (isLoading) {
    return (
      <>
        <div className="h-16 w-72 animate-pulse rounded-2xl bg-white" />
        <div className="h-72 w-full max-w-3xl animate-pulse rounded-2xl bg-white" />
      </>
    );
  }

  if (!pedido) {
    return (
      <p className="rounded-2xl border border-kr-line bg-white px-4 py-10 text-center text-sm font-bold text-kr-muted">
        No se pudo cargar el pedido{error ? `: ${(error as Error).message}` : '.'}{' '}
        <Link href={volverValido(volver) ?? `/distribuidoras/${id}`} className="text-kr-blue underline">Volver</Link>
      </p>
    );
  }

  const fecha = fechaDePedido(pedido);
  const hoy = hoyISO();
  const faltan = diasEntre(hoy, fecha);
  const pendiente = pedido.estado === 'PENDIENTE';
  const pedidoEl = diaQueSePidio(pedido);
  const cuando =
    `Pedido ${pedidoEl === hoy ? 'hoy' : `el ${fechaLargaDia(pedidoEl)}`} · ` +
    (pedido.estado === 'RECIBIDO' && pedido.recibidoAt
      ? `Llegó el ${fechaCorta(pedido.recibidoAt)} · era para el ${fechaLargaDia(fecha)}`
      : `${pendiente && faltan < 0 ? 'Tenía que llegar' : 'Llega'} el ${fechaLargaDia(fecha)}${
          pendiente ? (faltan === 0 ? ' (hoy)' : faltan === 1 ? ' (mañana)' : faltan > 1 ? ` (en ${faltan} días)` : ' · atrasado') : ''
        }`);

  return (
    <>
      <PageHeader
        back={volverA(volver, { href: `/distribuidoras/${id}`, label: pedido.distribuidor.nombre })}
        title={`Pedido a ${pedido.distribuidor.nombre}`}
        badges={<Chip tone={PEDIDO_DISTRIBUIDOR_TONE[pedido.estado]}>{PEDIDO_DISTRIBUIDOR_LABEL[pedido.estado]}</Chip>}
        subtitle={cuando}
        actions={
          pendiente ? (
            <>
              {(pedido.items.length > 0 || pedido.nota) && (
                <EnviarWhatsapp
                  distribuidorId={id}
                  telefono={pedido.distribuidor.telefono}
                  mensaje={mensajeDePedido({
                    distribuidora: pedido.distribuidor.nombre,
                    lineas: pedido.items.map((i) => ({ nombre: i.product?.title ?? i.nombre, cantidad: i.cantidad })),
                    fechaEntrega: fecha,
                    nota: pedido.nota,
                  })}
                />
              )}
              <Link href={conVolver(`/distribuidoras/${id}/pedidos/${pedidoId}/editar`, volver)} className={buttonClasses('secondary', 'md')}>
                <PencilSimple size={18} weight="bold" />
                Editar
              </Link>
              <button type="button" onClick={() => setRecibiendo(true)} className={buttonClasses('primary', 'md')}>
                <CalendarCheck size={18} weight="bold" />
                Llegó
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => reabrirMutation.mutate()}
              disabled={reabrirMutation.isPending}
              className={buttonClasses('secondary', 'md')}
            >
              <ArrowCounterClockwise size={18} weight="bold" />
              Volver a pendiente
            </button>
          )
        }
      />

      {pendiente && faltan < 0 && (
        <p className="rounded-2xl border-2 border-kr-navy bg-kr-yellow-soft px-4 py-3 text-sm font-extrabold">
          Ya pasó el día de entrega. Si llegó, marcalo como recibido; si no va a venir, cancelalo o cambiale el día.
        </p>
      )}

      <div className="grid w-full max-w-4xl items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col gap-4">
          <ItemsDelPedido pedido={pedido} />
          {pedido.nota && (
            <Card>
              <CardTitle>Nota</CardTitle>
              <p className="whitespace-pre-wrap font-bold [overflow-wrap:anywhere]">{pedido.nota}</p>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardTitle>Factura</CardTitle>
            {pedido.factura ? (
              <Link
                href={facturaHref(id, pedido.factura.id)}
                className="flex items-center gap-3 rounded-xl border-[1.5px] border-kr-line px-3 py-2.5 hover:border-kr-navy/40"
              >
                <Receipt size={22} weight="bold" className="flex-shrink-0 text-kr-blue" />
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold">Factura del {fechaCorta(pedido.factura.confirmedAt ?? pedido.factura.createdAt)}</span>
                  <span className="block text-sm font-bold tabular-nums text-kr-muted">{money(pedido.factura.total)}</span>
                </span>
                <Chip tone={FACTURA_STATUS_TONE[pedido.factura.status]}>{FACTURA_STATUS_LABEL[pedido.factura.status]}</Chip>
              </Link>
            ) : (
              <p className="text-sm font-bold text-kr-muted">
                {pedido.estado === 'RECIBIDO'
                  ? 'Se marcó como recibido sin factura.'
                  : 'Cuando llegue, marcalo como recibido y elegí la factura con la que vino para comparar lo pedido con lo que llegó.'}
              </p>
            )}
          </Card>

          {pedido.estado !== 'RECIBIDO' && (
            <div className="flex flex-wrap gap-2">
              {pendiente && (
                <button type="button" onClick={() => { setErrorAccion(''); setAccion('cancelar'); }} className={buttonClasses('danger', 'md')}>
                  <XCircle size={18} weight="bold" />
                  Cancelar pedido
                </button>
              )}
              <button type="button" onClick={() => { setErrorAccion(''); setAccion('eliminar'); }} className={buttonClasses('danger', 'md')}>
                <Trash size={18} weight="bold" />
                Eliminar
              </button>
            </div>
          )}
        </div>
      </div>

      {recibiendo && <RecibirPedidoModal pedido={pedido} onClose={() => setRecibiendo(false)} />}

      {accion === 'cancelar' && (
        <ConfirmModal
          message="¿Cancelar este pedido? Deja de aparecer en el calendario."
          confirmLabel="Cancelar pedido"
          loading={cancelarMutation.isPending}
          error={errorAccion}
          onConfirm={() => cancelarMutation.mutate()}
          onCancel={() => setAccion(null)}
        />
      )}
      {accion === 'eliminar' && (
        <ConfirmModal
          message="¿Eliminar este pedido? Se borra del historial y no se puede deshacer."
          loading={eliminarMutation.isPending}
          error={errorAccion}
          onConfirm={() => eliminarMutation.mutate()}
          onCancel={() => setAccion(null)}
        />
      )}
    </>
  );
}

// lo pedido y, si ya llegó con factura, lo que vino en ella (por producto)
function ItemsDelPedido({ pedido }: { pedido: PedidoDistribuidorDetalle }) {
  const factura = pedido.factura;
  const llego = new Map<string, number>();
  for (const i of factura?.items ?? []) {
    if (i.productId) llego.set(i.productId, (llego.get(i.productId) ?? 0) + i.cantidad);
  }
  const pedidos = new Set(pedido.items.map((i) => i.productId));
  // vino en la factura pero no estaba en el pedido
  const extras = (factura?.items ?? []).filter((i) => !i.productId || !pedidos.has(i.productId));

  return (
    <Card flush>
      <div className="flex items-center gap-3 border-b border-kr-line px-4 py-3 sm:px-5">
        <CardTitle className="mr-auto">Productos</CardTitle>
        {factura && <span className="text-xs font-extrabold uppercase tracking-wide text-kr-muted">Pedido · Llegó</span>}
      </div>
      {pedido.items.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm font-bold text-kr-muted">Este pedido no tiene productos cargados (solo la nota).</p>
      ) : (
        <ul>
          {pedido.items.map((i) => {
            const vino = i.productId ? llego.get(i.productId) ?? 0 : null;
            const distinto = factura && vino !== null && vino !== i.cantidad;
            return (
              <li key={i.id} className="flex items-center gap-3 border-b border-dashed border-kr-line px-4 py-2.5 last:border-b-0 sm:px-5">
                <span className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-lg border border-kr-line bg-kr-paper">
                  {i.product?.imageUrl && <Image src={i.product.imageUrl} alt="" fill sizes="40px" className="object-contain p-0.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold leading-snug">{i.product?.title ?? i.nombre}</span>
                  {!i.product && <span className="block text-xs font-bold text-kr-muted">Ya no está en el catálogo</span>}
                </span>
                <span className="w-12 text-right font-extrabold tabular-nums">{i.cantidad}</span>
                {factura && (
                  <span
                    className={`w-12 text-right font-extrabold tabular-nums ${distinto ? 'text-kr-orange-dark' : 'text-kr-green-dark'}`}
                    title={distinto ? 'No coincide con lo pedido' : 'Llegó lo que pediste'}
                  >
                    {vino ?? '—'}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {extras.length > 0 && (
        <div className="border-t border-kr-line bg-kr-paper px-4 py-3 sm:px-5">
          <p className="text-xs font-extrabold uppercase tracking-wide text-kr-muted">Vino en la factura y no estaba en el pedido</p>
          <ul className="mt-1.5 flex flex-col gap-0.5 text-sm font-bold">
            {extras.map((i, n) => (
              <li key={n} className="flex gap-2">
                <span className="w-10 flex-shrink-0 text-right tabular-nums text-kr-muted">{i.cantidad} ×</span>
                <span className="min-w-0 break-words">{i.nombreDetectado}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
