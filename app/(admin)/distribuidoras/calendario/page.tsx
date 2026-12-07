'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { conVolver, volverA } from '@/lib/volver';
import { CaretLeft, CaretRight, Plus, Warning } from '@phosphor-icons/react';
import { pedidosDistribuidor, PedidoDistribuidor } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import Card, { CardTitle } from '@/components/ui/Card';
import { buttonClasses } from '@/components/ui/Button';
import EntregasDelDia from '@/components/distribuidoras/EntregasDelDia';
import RecibirPedidoModal from '@/components/distribuidoras/RecibirPedidoModal';
import CargarPedidoModal from '@/components/distribuidoras/CargarPedidoModal';
import AvisoDelDia from '@/components/distribuidoras/AvisoDelDia';
import NotaDelDiaModal, { NotaAEditar } from '@/components/distribuidoras/NotaDelDiaModal';
import MoverPedidoModal from '@/components/distribuidoras/MoverPedidoModal';
import { useDiasEspeciales } from '@/components/distribuidoras/useDiasEspeciales';
import {
  DIA_CORTO,
  ORDEN_SEMANA,
  diaDeLaSemana,
  diasEntre,
  etiquetaDia,
  fechaLargaDia,
  hoyISO,
  nombreDelMes,
  numeroDeDia,
  sumarDias,
} from '@/components/distribuidoras/calendarioUtils';

const primeroDelMes = (iso: string) => `${iso.slice(0, 7)}-01`;

const moverMes = (primero: string, delta: number) => {
  const [y, m] = primero.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 10);
};

// la grilla arranca el lunes anterior al 1 y termina el domingo posterior al último día
const armarGrilla = (primero: string) => {
  const inicio = sumarDias(primero, -((diaDeLaSemana(primero) + 6) % 7));
  const ultimo = sumarDias(moverMes(primero, 1), -1);
  const fin = sumarDias(ultimo, (7 - diaDeLaSemana(ultimo)) % 7);
  return { inicio, fin, dias: Array.from({ length: diasEntre(inicio, fin) + 1 }, (_, i) => sumarDias(inicio, i)) };
};

const MAX_EN_CELDA = 3;

type Tipo = 'pedido' | 'recibido' | 'habitual' | 'hecho' | 'nota';

const PUNTO: Record<string, string> = {
  pedido: 'bg-kr-orange',
  recibido: 'bg-kr-green-dark',
  habitual: 'border-[1.5px] border-kr-muted',
  hecho: 'border-[1.5px] border-kr-blue bg-white',
  nota: 'bg-kr-yellow ring-1 ring-kr-navy/40',
} satisfies Record<Tipo, string>;

const ETIQUETA: Record<string, string> = {
  pedido: 'bg-kr-orange text-white',
  recibido: 'bg-kr-green-soft text-kr-green-dark',
  habitual: 'border border-dashed border-kr-muted/60 text-kr-muted',
  hecho: 'border border-kr-blue/40 bg-white text-kr-blue',
  nota: 'bg-kr-yellow-soft text-kr-navy',
} satisfies Record<Tipo, string>;

// useSearchParams (para ?volver=) necesita Suspense en una página que se prerenderiza
export default function CalendarioDistribuidorasPage() {
  return (
    <Suspense>
      <Calendario />
    </Suspense>
  );
}

function Calendario() {
  const volver = useSearchParams().get('volver');
  // lo que se abre desde acá vuelve al calendario, que a su vez sigue sabiendo a dónde volver
  const origen = conVolver('/distribuidoras/calendario', volver);
  const hoy = hoyISO();
  const [mes, setMes] = useState(primeroDelMes(hoy));
  const [seleccionado, setSeleccionado] = useState(hoy);
  const [aRecibir, setARecibir] = useState<PedidoDistribuidor | null>(null);
  const [cargando, setCargando] = useState(false);
  const [aNotar, setANotar] = useState<NotaAEditar | null>(null);
  const [aMover, setAMover] = useState<PedidoDistribuidor | null>(null);

  const { inicio, fin, dias } = armarGrilla(mes);

  const { data, isLoading } = useQuery({
    queryKey: ['pedidos-distribuidor', 'calendario', inicio, fin],
    queryFn: () => pedidosDistribuidor.getCalendario(inicio, fin),
  });
  // los atrasados se calculan respecto de hoy, no del mes que se está mirando
  const { data: deHoy } = useQuery({
    queryKey: ['pedidos-distribuidor', 'calendario', hoy, hoy],
    queryFn: () => pedidosDistribuidor.getCalendario(hoy, hoy),
  });

  const almanaque = useDiasEspeciales(inicio, fin);

  const porFecha = new Map((data?.dias ?? []).map((d) => [d.fecha, d]));
  const dia = porFecha.get(seleccionado);
  const habitualesDelElegido = seleccionado >= hoy ? dia?.habituales ?? [] : [];
  const atrasados = deHoy?.atrasados ?? [];

  const irAMes = (delta: number) => {
    const nuevo = moverMes(mes, delta);
    setMes(nuevo);
    setSeleccionado(primeroDelMes(hoy) === nuevo ? hoy : nuevo);
  };

  return (
    <>
      <PageHeader
        back={volverA(volver, { href: '/distribuidoras', label: 'Distribuidoras' })}
        title="Calendario de entregas"
        subtitle="Qué día le hiciste el pedido a cada distribuidora, qué día llega, las entregas habituales y los feriados."
      />

      {atrasados.length > 0 && (
        <section aria-label="Pedidos atrasados" className="flex flex-col gap-2.5 rounded-2xl border-2 border-kr-navy bg-kr-yellow-soft p-4">
          <p className="flex items-center gap-2 font-extrabold">
            <Warning size={20} weight="fill" className="text-kr-orange-dark" />
            {atrasados.length === 1 ? 'Un pedido' : `${atrasados.length} pedidos`} sin marcar como recibido
          </p>
          <EntregasDelDia pedidos={atrasados} hoy={hoy} onRecibir={setARecibir} onMover={setAMover} origen={origen} mostrarFecha />
        </section>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card flush>
          <div className="flex flex-wrap items-center gap-2 border-b border-kr-line px-3 py-2.5 sm:px-4">
            <CardTitle className="mr-auto">{nombreDelMes(mes)}</CardTitle>
            <button
              type="button"
              onClick={() => { setMes(primeroDelMes(hoy)); setSeleccionado(hoy); }}
              disabled={mes === primeroDelMes(hoy)}
              className={buttonClasses('secondary', 'sm')}
            >
              Hoy
            </button>
            <button type="button" onClick={() => irAMes(-1)} aria-label="Mes anterior" className={buttonClasses('secondary', 'sm', '!px-2')}>
              <CaretLeft size={16} weight="bold" />
            </button>
            <button type="button" onClick={() => irAMes(1)} aria-label="Mes siguiente" className={buttonClasses('secondary', 'sm', '!px-2')}>
              <CaretRight size={16} weight="bold" />
            </button>
          </div>

          <div className="grid grid-cols-7 border-b border-kr-line bg-kr-paper text-center text-[11px] font-extrabold uppercase tracking-wide text-kr-muted">
            {ORDEN_SEMANA.map((d) => (
              <span key={d} className="py-1.5">{DIA_CORTO[d]}</span>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {dias.map((f) => {
              const d = porFecha.get(f);
              const delMes = f.slice(0, 7) === mes.slice(0, 7);
              const esHoy = f === hoy;
              const elegido = f === seleccionado;
              const { feriado, especiales } = almanaque(f);
              // como en el almanaque de pared: el número en rojo los feriados y no laborables
              const rojo = !!feriado;
              const notaDe = new Map((d?.notas ?? []).map((n) => [n.distribuidorId, n.texto]));
              const habituales = f >= hoy ? d?.habituales ?? [] : [];
              const entradas: { key: string; nombre: string; tipo: Tipo; nota?: string }[] = [
                ...(d?.pedidos ?? []).map((p) => ({ key: p.id, nombre: p.distribuidor.nombre, tipo: (p.estado === 'RECIBIDO' ? 'recibido' : 'pedido') as Tipo, nota: notaDe.get(p.distribuidorId) })),
                ...habituales.map((h) => ({ key: h.id, nombre: h.nombre, tipo: 'habitual' as Tipo, nota: notaDe.get(h.id) })),
                // notas de distribuidoras que ese día no llegan (ej. el pedido se pasó a otro día)
                ...(d?.notas ?? [])
                  .filter((n) => !d?.pedidos.some((p) => p.distribuidorId === n.distribuidorId) && !habituales.some((h) => h.id === n.distribuidorId))
                  .map((n) => ({ key: `nota-${n.id}`, nombre: n.distribuidor.nombre, tipo: 'nota' as Tipo, nota: n.texto })),
                ...(d?.hechos ?? []).map((p) => ({ key: `hecho-${p.id}`, nombre: p.distribuidor.nombre, tipo: 'hecho' as Tipo })),
              ];
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSeleccionado(f)}
                  aria-pressed={elegido}
                  aria-label={`${fechaLargaDia(f)}${feriado ? ` (${feriado.nombre})` : ''}: ${entradas.length === 0 ? 'sin entregas' : entradas.map((e) => e.nombre).join(', ')}`}
                  title={[feriado?.nombre, ...especiales.map((e) => e.nombre)].filter(Boolean).join(' · ') || undefined}
                  className={`flex min-h-[72px] min-w-0 flex-col gap-1 border-b border-r border-kr-line p-1 text-left transition-colors last:border-r-0 sm:min-h-[96px] sm:p-1.5 [&:nth-child(7n)]:border-r-0 ${
                    elegido ? 'bg-kr-yellow-soft shadow-[inset_0_0_0_2px_#0F1A3C]' : delMes ? 'bg-white hover:bg-kr-paper' : 'bg-kr-paper/60 hover:bg-kr-paper'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1">
                    <span
                      className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold tabular-nums ${
                        esHoy
                          ? rojo ? 'bg-kr-orange-dark text-white' : 'bg-kr-navy text-white'
                          : rojo ? delMes ? 'text-kr-orange-dark' : 'text-kr-orange-dark/50' : delMes ? 'text-kr-navy' : 'text-kr-muted/50'
                      }`}
                    >
                      {numeroDeDia(f)}
                    </span>
                    {/* desde sm: qué feriado o fecha es (el feriado manda) */}
                    {(feriado || especiales[0]) && (
                      <span
                        className={`hidden truncate text-[10px] font-extrabold leading-tight sm:block ${
                          feriado ? 'text-kr-orange-dark' : 'text-kr-blue'
                        } ${delMes ? '' : 'opacity-50'}`}
                      >
                        {feriado ? feriado.nombre : especiales[0].nombre}
                      </span>
                    )}
                  </span>
                  {isLoading ? null : (
                    <>
                      {/* celular: solo puntitos; desde sm: los nombres */}
                      <span className="flex flex-wrap gap-0.5 sm:hidden">
                        {entradas.map((e) => (
                          <span
                            key={e.key}
                            className={`h-2 w-2 rounded-full ${PUNTO[e.tipo]}`}
                          />
                        ))}
                      </span>
                      <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                        {entradas.slice(0, MAX_EN_CELDA).map((e) => (
                          <span
                            key={e.key}
                            title={e.nota ? `Nota: ${e.nota}` : undefined}
                            className={`truncate rounded-md px-1.5 py-px text-[11px] font-extrabold leading-tight ${ETIQUETA[e.tipo]}`}
                          >
                            {/* el ✎ va adelante: al final lo corta el truncado */}
                            {e.tipo === 'hecho' ? `↗ ${e.nombre}` : e.nota ? `✎ ${e.nombre}` : e.nombre}
                          </span>
                        ))}
                        {entradas.length > MAX_EN_CELDA && (
                          <span className="px-1 text-[11px] font-extrabold text-kr-blue">+{entradas.length - MAX_EN_CELDA} más</span>
                        )}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-2.5 text-xs font-bold text-kr-muted sm:px-4">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-kr-orange" />Llega un pedido</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-kr-green-dark" />Ya llegó</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-kr-blue bg-white" />↗ Día que se hizo el pedido</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-kr-muted" />Entrega habitual (sin pedido)</span>
            <span className="inline-flex items-center gap-1.5"><span className="font-extrabold text-kr-navy">✎</span>Tiene una nota del día</span>
            <span className="inline-flex items-center gap-1.5"><span className="font-extrabold text-kr-orange-dark">12</span>Feriado o no laborable</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-kr-blue-soft ring-1 ring-kr-blue" />Fecha especial (Día de la Madre, del Niño…)</span>
          </div>
        </Card>

        <Card as="aside" aria-label="Detalle del día" className="xl:sticky xl:top-7">
          <CardTitle>
            {Math.abs(diasEntre(hoy, seleccionado)) <= 1 && `${etiquetaDia(seleccionado, hoy)} · `}
            {fechaLargaDia(seleccionado)}
          </CardTitle>
          <AvisoDelDia
            dia={almanaque(seleccionado)}
            hayEntregas={seleccionado >= hoy && ((dia?.pedidos.length ?? 0) > 0 || habitualesDelElegido.length > 0)}
          />
          {isLoading ? (
            <div className="h-24 animate-pulse rounded-xl bg-kr-sand" />
          ) : (
            <EntregasDelDia
              pedidos={dia?.pedidos ?? []}
              hechos={dia?.hechos}
              // una entrega habitual de un día que ya pasó no dice nada: solo cuentan los pedidos
              habituales={habitualesDelElegido}
              fecha={seleccionado}
              hoy={hoy}
              onRecibir={setARecibir}
              notas={dia?.notas}
              onNota={(distribuidor, texto) => setANotar({ distribuidor, fecha: seleccionado, texto })}
              onMover={setAMover}
              origen={origen}
              vacio="Ese día no llega ninguna distribuidora."
            />
          )}
          <div className="border-t border-dashed border-kr-line pt-3">
            <button type="button" onClick={() => setCargando(true)} className={buttonClasses('secondary', 'md', 'w-full')}>
              <Plus size={18} weight="bold" />
              {seleccionado >= hoy ? 'Cargar un pedido que llega este día' : 'Cargar un pedido'}
            </button>
          </div>
        </Card>
      </div>

      {aRecibir && <RecibirPedidoModal pedido={aRecibir} onClose={() => setARecibir(null)} />}
      {aNotar && <NotaDelDiaModal {...aNotar} onClose={() => setANotar(null)} />}
      {aMover && <MoverPedidoModal pedido={aMover} onClose={() => setAMover(null)} />}
      {cargando && <CargarPedidoModal fechaEntregaInicial={seleccionado} origen={origen} onClose={() => setCargando(false)} />}
    </>
  );
}
