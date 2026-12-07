'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CaretRight, ListChecks, Truck, Warning } from '@phosphor-icons/react';
import { faltantes, Faltante } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import SearchInput from '@/components/ui/SearchInput';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import FaltanteFila, { coincide } from '@/components/faltantes/FaltanteFila';
import { volverA } from '@/lib/volver';

const AQUI = '/distribuidoras/faltantes';

// Resumen de faltantes: cada distribuidora tiene SU lista (pestaña Faltantes de su ficha, con
// "Armar pedido"); acá se ve cuántos tiene cada una, se asignan los que no tienen distribuidora
// y se busca un producto entre todos.
export default function FaltantesPage() {
  return (
    <Suspense>
      <Faltantes />
    </Suspense>
  );
}

function Faltantes() {
  const qc = useQueryClient();
  const toast = useToast();
  const volver = useSearchParams().get('volver');
  const [busqueda, setBusqueda] = useState('');

  const { data, isLoading, isError } = useQuery({ queryKey: ['faltantes'], queryFn: () => faltantes.getAll() });

  const cargar = useMutation({
    mutationFn: faltantes.cargarDesactivados,
    onSuccess: ({ creados }) => {
      qc.invalidateQueries({ queryKey: ['faltantes'] });
      toast.show(creados === 0 ? 'No había productos desactivados para agregar' : `Se agregaron ${creados} productos desactivados`);
    },
    onError: (err: Error) => toast.show(err.message ?? 'No se pudieron cargar', 'error'),
  });

  const lista = data ?? [];
  const sinDistribuidora = lista.filter((f) => !f.distribuidorId);

  // una fila por distribuidora: cuántos falta pedir y cuántos ya están pedidos
  const resumen = new Map<string, { id: string; nombre: string; porPedir: number; pedidos: number }>();
  for (const f of lista) {
    if (!f.distribuidorId || !f.distribuidor) continue;
    const r = resumen.get(f.distribuidorId) ?? { id: f.distribuidorId, nombre: f.distribuidor.nombre, porPedir: 0, pedidos: 0 };
    if (f.estado === 'PEDIDO') r.pedidos++;
    else r.porPedir++;
    resumen.set(f.distribuidorId, r);
  }
  const distribuidoras = [...resumen.values()].sort((a, b) => b.porPedir - a.porPedir || a.nombre.localeCompare(b.nombre));

  const buscando = busqueda.trim() !== '';
  const encontrados = buscando ? lista.filter((f) => coincide(f, busqueda)) : [];

  const filas = (items: Faltante[]) => <ul>{items.map((f) => <FaltanteFila key={f.id} f={f} aqui={AQUI} />)}</ul>;

  return (
    <>
      <PageHeader
        back={volverA(volver, { href: '/distribuidoras', label: 'Distribuidoras' })}
        title="Faltantes"
        subtitle="Lo que se terminó y hay que volver a pedir. Cada distribuidora tiene su lista: entrá a una para ver sus faltantes y armarle el pedido."
      />

      {isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-white" />)}
        </div>
      ) : isError ? (
        <p className="rounded-2xl border border-kr-line bg-white px-4 py-10 text-center text-sm font-bold text-kr-muted">No se pudieron cargar los faltantes.</p>
      ) : lista.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-kr-line bg-white px-4 py-10 text-center">
          <ListChecks size={32} weight="bold" className="text-kr-muted" />
          <p className="max-w-md text-sm font-bold text-kr-muted">
            No hay faltantes. Cuando desactives un producto porque se terminó (desde Ventas, Productos o un pedido), aparece en la lista de su distribuidora.
          </p>
          <button type="button" onClick={() => cargar.mutate()} disabled={cargar.isPending} className={buttonClasses('secondary', 'md')}>
            {cargar.isPending ? 'Cargando…' : 'Agregar los productos que ya están desactivados'}
          </button>
        </div>
      ) : (
        <>
          <SearchInput
            label="Buscar faltante"
            placeholder="Buscar un producto entre todos los faltantes"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="flex-none basis-auto md:max-w-md"
          />

          {buscando ? (
            <section aria-label="Resultados" className="rounded-2xl border border-kr-line bg-white">
              {encontrados.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm font-bold text-kr-muted">No hay faltantes que coincidan con &quot;{busqueda.trim()}&quot;.</p>
              ) : (
                filas(encontrados)
              )}
            </section>
          ) : (
            <>
              {sinDistribuidora.length > 0 && (
                <section aria-label="Sin distribuidora" className="rounded-2xl border border-kr-orange-dark/40 bg-white">
                  <header className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-t-2xl border-b border-kr-line bg-kr-yellow-soft px-3 py-2.5 md:px-4">
                    <Warning size={20} weight="bold" className="text-kr-orange-dark" />
                    <h2 className="font-extrabold">Sin distribuidora</h2>
                    <span className="text-sm font-bold text-kr-muted">{sinDistribuidora.length}</span>
                    <span className="text-[13px] font-bold text-kr-muted">Nunca entraron por factura: elegí a quién se los pedís y pasan a su lista.</span>
                  </header>
                  {filas(sinDistribuidora)}
                </section>
              )}

              {distribuidoras.length > 0 && (
                <section aria-label="Por distribuidora" className="overflow-hidden rounded-2xl border border-kr-line bg-white">
                  <ul>
                    {distribuidoras.map((d) => (
                      <li key={d.id} className="border-b border-dashed border-kr-line last:border-b-0">
                        <Link
                          href={`/distribuidoras/${d.id}?tab=faltantes`}
                          className="flex items-center gap-3 px-3 py-3 hover:bg-kr-paper md:px-4"
                        >
                          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-kr-line bg-kr-sand text-kr-blue">
                            <Truck size={22} weight="bold" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-extrabold leading-snug">{d.nombre}</span>
                            <span className="block text-[13px] font-bold text-kr-muted">
                              {d.porPedir > 0 ? `${d.porPedir} para pedir` : 'Nada para pedir'}
                              {d.pedidos > 0 && ` · ${d.pedidos} ya ${d.pedidos === 1 ? 'pedido' : 'pedidos'}`}
                            </span>
                          </span>
                          {d.porPedir > 0 && (
                            <span className="rounded-full bg-kr-yellow px-2.5 py-0.5 text-sm font-extrabold tabular-nums">{d.porPedir}</span>
                          )}
                          <CaretRight size={18} weight="bold" className="text-kr-muted" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
