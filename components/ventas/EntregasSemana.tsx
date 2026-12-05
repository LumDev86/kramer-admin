'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarDots, Truck, Warning } from '@phosphor-icons/react';
import { pedidosDistribuidor, PedidoDistribuidor } from '@/lib/api';
import Modal from '@/components/ui/Modal';
import EntregasDelDia from '@/components/distribuidoras/EntregasDelDia';
import RecibirPedidoModal from '@/components/distribuidoras/RecibirPedidoModal';
import { etiquetaDia, fechaLargaDia, hoyISO, sumarDias } from '@/components/distribuidoras/calendarioUtils';

const DIAS = 7;
const MAX_NOMBRES = 3;

interface Props {
  // Ventas necesita saber si hay un modal abierto: mientras tanto, Tab y las teclas del carrito no son suyas
  onModalChange: (abierto: boolean) => void;
}

// Tira de "qué distribuidora llega" en Ventas: hoy y los próximos 6 días. Es la pantalla que el
// dueño tiene abierta todo el día, así que se ve de un vistazo sin entrar a Distribuidoras.
export default function EntregasSemana({ onModalChange }: Props) {
  // "hoy" se recalcula al pasar la medianoche (la pantalla puede quedar abierta días enteros)
  const [hoy, setHoy] = useState(hoyISO);
  useEffect(() => {
    const t = setInterval(() => setHoy(hoyISO()), 60_000);
    return () => clearInterval(t);
  }, []);
  const hasta = sumarDias(hoy, DIAS - 1);

  const [diaAbierto, setDiaAbierto] = useState<string | null>(null);
  const [verAtrasados, setVerAtrasados] = useState(false);
  const [aRecibir, setARecibir] = useState<PedidoDistribuidor | null>(null);

  const abierto = !!diaAbierto || verAtrasados || !!aRecibir;
  useEffect(() => onModalChange(abierto), [abierto, onModalChange]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['pedidos-distribuidor', 'calendario', hoy, hasta],
    queryFn: () => pedidosDistribuidor.getCalendario(hoy, hasta),
    // si alguien carga o recibe un pedido desde otra PC, que aparezca solo
    refetchInterval: 5 * 60_000,
  });

  const atrasados = data?.atrasados ?? [];
  const dia = data?.dias.find((d) => d.fecha === diaAbierto);

  return (
    <section aria-label="Entregas de distribuidoras" className="flex flex-col gap-2 rounded-2xl border border-kr-line bg-white px-3 py-2.5 sm:px-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Truck size={18} weight="bold" className="flex-shrink-0 text-kr-blue" />
        <h2 className="font-extrabold">Entregas de distribuidoras</h2>
        <span className="flex-1" />
        <Link href="/distribuidoras/calendario" className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-extrabold text-kr-blue hover:underline">
          <CalendarDots size={16} weight="bold" />
          Ver calendario
        </Link>
      </div>

      {atrasados.length > 0 && (
        <button
          type="button"
          onClick={() => setVerAtrasados(true)}
          className="flex items-center gap-2 rounded-xl border-[1.5px] border-kr-navy bg-kr-yellow-soft px-3 py-2 text-left text-sm font-extrabold"
        >
          <Warning size={18} weight="fill" className="flex-shrink-0 text-kr-orange-dark" />
          <span className="min-w-0 flex-1">
            {atrasados.length === 1
              ? `No se marcó como recibido el pedido de ${atrasados[0].distribuidor.nombre}`
              : `${atrasados.length} pedidos sin marcar como recibidos`}
          </span>
          <span className="flex-shrink-0 text-kr-blue">Revisar</span>
        </button>
      )}

      {isError ? (
        <p className="px-1 py-2 text-sm font-bold text-kr-muted">No se pudieron cargar las entregas.</p>
      ) : (
        // en pantallas angostas los días se deslizan de costado
        <ol className="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-7 lg:overflow-visible">
          {Array.from({ length: DIAS }, (_, i) => sumarDias(hoy, i)).map((fecha) => {
            const d = data?.dias.find((x) => x.fecha === fecha);
            const nombres = [
              ...(d?.pedidos ?? []).map((p) => ({ key: p.id, nombre: p.distribuidor.nombre, recibido: p.estado === 'RECIBIDO', habitual: false })),
              ...(d?.habituales ?? []).map((h) => ({ key: h.id, nombre: h.nombre, recibido: false, habitual: true })),
            ];
            const esHoy = fecha === hoy;
            return (
              <li key={fecha} className="w-[128px] flex-shrink-0 snap-start lg:w-auto">
                <button
                  type="button"
                  onClick={() => setDiaAbierto(fecha)}
                  aria-label={`${etiquetaDia(fecha, hoy)}: ${nombres.length === 0 ? 'no llega nadie' : nombres.map((n) => n.nombre).join(', ')}`}
                  className={`flex h-full min-h-[76px] w-full flex-col gap-1 rounded-xl border-[1.5px] px-2.5 py-2 text-left transition-colors ${
                    esHoy ? 'border-kr-navy bg-kr-yellow-soft' : 'border-kr-line bg-kr-paper hover:border-kr-navy/40'
                  }`}
                >
                  <span className={`text-[11px] font-extrabold uppercase tracking-wide ${esHoy ? 'text-kr-navy' : 'text-kr-muted'}`}>
                    {etiquetaDia(fecha, hoy)}
                  </span>
                  {isLoading ? (
                    <span className="h-4 w-16 animate-pulse rounded bg-kr-sand" />
                  ) : nombres.length === 0 ? (
                    <span className="text-sm font-bold text-kr-muted/60">—</span>
                  ) : (
                    <>
                      {nombres.slice(0, MAX_NOMBRES).map((n) => (
                        <span
                          key={n.key}
                          title={n.habitual ? 'Entrega habitual, sin pedido cargado' : n.recibido ? 'Ya llegó' : 'Pedido cargado'}
                          className={`truncate text-[13px] font-extrabold leading-tight ${
                            n.recibido ? 'text-kr-green-dark line-through decoration-2' : n.habitual ? 'text-kr-muted' : 'text-kr-navy'
                          }`}
                        >
                          {n.habitual ? '○ ' : '● '}
                          {n.nombre}
                        </span>
                      ))}
                      {nombres.length > MAX_NOMBRES && (
                        <span className="text-xs font-extrabold text-kr-blue">+{nombres.length - MAX_NOMBRES} más</span>
                      )}
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {diaAbierto && !aRecibir && (
        <Modal
          title={etiquetaDia(diaAbierto, hoy) === 'Hoy' ? 'Llega hoy' : `Llega el ${fechaLargaDia(diaAbierto)}`}
          subtitle={etiquetaDia(diaAbierto, hoy) === 'Hoy' ? fechaLargaDia(diaAbierto) : undefined}
          onClose={() => setDiaAbierto(null)}
        >
          <EntregasDelDia
            pedidos={dia?.pedidos ?? []}
            habituales={dia?.habituales}
            fecha={diaAbierto}
            hoy={hoy}
            onRecibir={setARecibir}
          />
        </Modal>
      )}

      {verAtrasados && !aRecibir && (
        <Modal
          title="Pedidos sin marcar como recibidos"
          subtitle="Tenían que llegar antes de hoy. Si ya llegaron, marcalos; si no van a venir, cancelalos desde el pedido."
          onClose={() => setVerAtrasados(false)}
        >
          <EntregasDelDia pedidos={atrasados} hoy={hoy} onRecibir={setARecibir} mostrarFecha vacio="No hay pedidos atrasados." />
        </Modal>
      )}

      {aRecibir && <RecibirPedidoModal pedido={aRecibir} onClose={() => setARecibir(null)} />}
    </section>
  );
}
