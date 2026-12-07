'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarDots, CheckCircle, Plus, Truck, Warning } from '@phosphor-icons/react';
import { pedidosDistribuidor, PedidoDistribuidor } from '@/lib/api';
import Modal from '@/components/ui/Modal';
import { buttonClasses } from '@/components/ui/Button';
import { conVolver } from '@/lib/volver';
import EntregasDelDia from '@/components/distribuidoras/EntregasDelDia';
import RecibirPedidoModal from '@/components/distribuidoras/RecibirPedidoModal';
import CargarPedidoModal from '@/components/distribuidoras/CargarPedidoModal';
import AvisoDelDia from '@/components/distribuidoras/AvisoDelDia';
import NotaDelDiaModal, { NotaAEditar } from '@/components/distribuidoras/NotaDelDiaModal';
import MoverPedidoModal from '@/components/distribuidoras/MoverPedidoModal';
import { useDiasEspeciales } from '@/components/distribuidoras/useDiasEspeciales';
import { etiquetaDia, fechaLargaDia, hoyISO, sumarDias } from '@/components/distribuidoras/calendarioUtils';

const DIAS = 7;
const MAX_NOMBRES = 3;

const MARCA: Record<string, string> = { llega: '● ', recibido: '● ', habitual: '○ ', hecho: '↗ ', nota: '✎ ' };
const TITULO: Record<string, string> = {
  llega: 'Llega este día',
  recibido: 'Ya llegó',
  habitual: 'Entrega habitual, sin pedido cargado',
  hecho: 'Pedido hecho este día (llega otro día)',
  nota: 'Nota del día',
};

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
  const [cargando, setCargando] = useState(false);
  const [aNotar, setANotar] = useState<NotaAEditar | null>(null);
  const [aMover, setAMover] = useState<PedidoDistribuidor | null>(null);
  // un modal por vez: mientras se recibe, anota o mueve, el día/atrasados quedan cerrados debajo
  const accion = !!aRecibir || !!aNotar || !!aMover;

  const abierto = !!diaAbierto || verAtrasados || accion || cargando;
  useEffect(() => onModalChange(abierto), [abierto, onModalChange]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['pedidos-distribuidor', 'calendario', hoy, hasta],
    queryFn: () => pedidosDistribuidor.getCalendario(hoy, hasta),
    // si alguien carga o recibe un pedido desde otra PC, que aparezca solo
    refetchInterval: 5 * 60_000,
  });

  const almanaque = useDiasEspeciales(hoy, hasta);

  const atrasados = data?.atrasados ?? [];
  const dia = data?.dias.find((d) => d.fecha === diaAbierto);
  // lo que tiene que llegar hoy y todavía no llegó: botón "Llegó" a mano, sin abrir el día
  const porLlegarHoy = (data?.dias.find((d) => d.fecha === hoy)?.pedidos ?? []).filter((p) => p.estado === 'PENDIENTE');

  return (
    <section aria-label="Entregas de distribuidoras" className="flex flex-col gap-2 rounded-2xl border border-kr-line bg-white px-3 py-2.5 sm:px-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Truck size={18} weight="bold" className="flex-shrink-0 text-kr-blue" />
        <h2 className="font-extrabold">Entregas de distribuidoras</h2>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setCargando(true)}
          className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-extrabold text-kr-blue hover:underline"
        >
          <Plus size={16} weight="bold" />
          Cargar pedido
        </button>
        <Link href={conVolver('/distribuidoras/calendario', '/ventas')} className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-extrabold text-kr-blue hover:underline">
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
            const notaDe = new Map((d?.notas ?? []).map((n) => [n.distribuidorId, n.texto]));
            const nombres: { key: string; nombre: string; tipo: string; nota?: string }[] = [
              ...(d?.pedidos ?? []).map((p) => ({ key: p.id, nombre: p.distribuidor.nombre, tipo: p.estado === 'RECIBIDO' ? 'recibido' : 'llega', nota: notaDe.get(p.distribuidorId) })),
              ...(d?.habituales ?? []).map((h) => ({ key: h.id, nombre: h.nombre, tipo: 'habitual', nota: notaDe.get(h.id) })),
              // notas de distribuidoras que ese día no llegan (ej. el pedido se pasó a otro día)
              ...(d?.notas ?? [])
                .filter((n) => !d?.pedidos.some((p) => p.distribuidorId === n.distribuidorId) && !d?.habituales.some((h) => h.id === n.distribuidorId))
                .map((n) => ({ key: `nota-${n.id}`, nombre: n.distribuidor.nombre, tipo: 'nota', nota: n.texto })),
              // los pedidos que se hicieron ese día van al final: lo importante es qué llega
              ...(d?.hechos ?? []).map((p) => ({ key: `hecho-${p.id}`, nombre: p.distribuidor.nombre, tipo: 'hecho' })),
            ];
            const esHoy = fecha === hoy;
            const { feriado, especiales } = almanaque(fecha);
            const queEs = feriado ?? especiales[0];
            return (
              <li key={fecha} className="w-[128px] flex-shrink-0 snap-start lg:w-auto">
                <button
                  type="button"
                  onClick={() => setDiaAbierto(fecha)}
                  title={[feriado?.nombre, ...especiales.map((e) => e.nombre)].filter(Boolean).join(' · ') || undefined}
                  aria-label={`${etiquetaDia(fecha, hoy)}${queEs ? ` (${queEs.nombre})` : ''}: ${nombres.length === 0 ? 'no llega nadie' : nombres.map((n) => n.nombre).join(', ')}`}
                  className={`flex h-full min-h-[76px] w-full flex-col gap-1 rounded-xl border-[1.5px] px-2.5 py-2 text-left transition-colors ${
                    esHoy ? 'border-kr-navy bg-kr-yellow-soft' : 'border-kr-line bg-kr-paper hover:border-kr-navy/40'
                  }`}
                >
                  <span className={`text-[11px] font-extrabold uppercase tracking-wide ${feriado ? 'text-kr-orange-dark' : esHoy ? 'text-kr-navy' : 'text-kr-muted'}`}>
                    {etiquetaDia(fecha, hoy)}
                    {feriado && ` · ${feriado.tipo === 'feriado' ? 'Feriado' : 'No lab.'}`}
                  </span>
                  {queEs && (
                    <span className={`-mt-0.5 truncate text-[11px] font-bold leading-tight ${feriado ? 'text-kr-orange-dark' : 'text-kr-blue'}`}>
                      {queEs.nombre}
                    </span>
                  )}
                  {isLoading ? (
                    <span className="h-4 w-16 animate-pulse rounded bg-kr-sand" />
                  ) : nombres.length === 0 ? (
                    <span className="text-sm font-bold text-kr-muted/60">—</span>
                  ) : (
                    <>
                      {nombres.slice(0, MAX_NOMBRES).map((n) => (
                        <span
                          key={n.key}
                          title={n.nota ? `${TITULO[n.tipo]} · Nota: ${n.nota}` : TITULO[n.tipo]}
                          className={`truncate text-[13px] font-extrabold leading-tight ${
                            n.tipo === 'recibido'
                              ? 'text-kr-green-dark line-through decoration-2'
                              : n.tipo === 'habitual'
                                ? 'text-kr-muted'
                                : n.tipo === 'hecho'
                                  ? 'text-[12px] text-kr-blue'
                                  : n.tipo === 'nota'
                                    ? 'text-[12px] text-kr-muted'
                                    : 'text-kr-navy'
                          }`}
                        >
                          {MARCA[n.tipo]}
                          {/* el ✎ va adelante: al final lo corta el truncado */}
                          {n.nota && n.tipo !== 'nota' && '✎ '}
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

      {porLlegarHoy.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-0.5">
          <span className="text-[13px] font-extrabold text-kr-muted">Hoy llega:</span>
          {porLlegarHoy.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setARecibir(p)}
              title={`Marcar que llegó el pedido a ${p.distribuidor.nombre}`}
              className={buttonClasses('success', 'sm')}
            >
              <CheckCircle size={16} weight="bold" />
              Llegó {p.distribuidor.nombre}
            </button>
          ))}
        </div>
      )}

      {diaAbierto && !accion && (
        <Modal
          title={etiquetaDia(diaAbierto, hoy) === 'Hoy' ? 'Hoy' : fechaLargaDia(diaAbierto)}
          subtitle={etiquetaDia(diaAbierto, hoy) === 'Hoy' ? fechaLargaDia(diaAbierto) : undefined}
          onClose={() => setDiaAbierto(null)}
        >
          <div className="flex flex-col gap-3">
            <AvisoDelDia
              dia={almanaque(diaAbierto)}
              hayEntregas={(dia?.pedidos.length ?? 0) > 0 || (dia?.habituales.length ?? 0) > 0}
            />
            <EntregasDelDia
              pedidos={dia?.pedidos ?? []}
              hechos={dia?.hechos}
              habituales={dia?.habituales}
              fecha={diaAbierto}
              hoy={hoy}
              onRecibir={setARecibir}
              notas={dia?.notas}
              onNota={(distribuidor, texto) => setANotar({ distribuidor, fecha: diaAbierto, texto })}
              onMover={setAMover}
            />
          </div>
        </Modal>
      )}

      {verAtrasados && !accion && (
        <Modal
          title="Pedidos sin marcar como recibidos"
          subtitle="Tenían que llegar antes de hoy. Si ya llegaron, marcalos; si no van a venir, cancelalos desde el pedido."
          onClose={() => setVerAtrasados(false)}
        >
          <EntregasDelDia pedidos={atrasados} hoy={hoy} onRecibir={setARecibir} onMover={setAMover} mostrarFecha vacio="No hay pedidos atrasados." />
        </Modal>
      )}

      {aRecibir && <RecibirPedidoModal pedido={aRecibir} onClose={() => setARecibir(null)} />}
      {aNotar && <NotaDelDiaModal {...aNotar} onClose={() => setANotar(null)} />}
      {aMover && <MoverPedidoModal pedido={aMover} onClose={() => setAMover(null)} />}
      {cargando && <CargarPedidoModal onClose={() => setCargando(false)} />}
    </section>
  );
}
