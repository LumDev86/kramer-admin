'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListChecks, Package, Truck, X } from '@phosphor-icons/react';
import { distribuidores, faltantes, Faltante } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import SearchInput from '@/components/ui/SearchInput';
import { buttonClasses } from '@/components/ui/Button';
import { inputClasses } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import CeldaNumero from '@/components/productos/CeldaNumero';
import { volverA } from '@/lib/volver';

const SIN = 'sin';

// sin tildes ni mayúsculas, para que "cafe" encuentre "Café"
const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const FILA =
  "grid items-center gap-x-3 gap-y-2 px-3 py-2.5 grid-cols-[minmax(0,1fr)_auto_44px] [grid-template-areas:'p_p_x'_'c_d_d'] " +
  "md:px-4 md:grid-cols-[minmax(0,1fr)_110px_200px_44px] md:[grid-template-areas:'p_c_d_x']";

// Faltantes: productos que se desactivaron (se terminaron) y hay que volver a pedir, agrupados
// por la distribuidora a la que se le compró por última vez. Se anotan solos al desactivar un
// producto desde cualquier lado y salen al volver a activarlo.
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
  const [filtro, setFiltro] = useState('');

  const { data, isLoading, isError } = useQuery({ queryKey: ['faltantes'], queryFn: faltantes.getAll });
  const { data: todas } = useQuery({ queryKey: ['distribuidores'], queryFn: distribuidores.getAll });

  const refrescar = () => qc.invalidateQueries({ queryKey: ['faltantes'] });

  const actualizar = useMutation({
    mutationFn: ({ f, data }: { f: Faltante; data: { distribuidorId?: string | null; cantidad?: number | null } }) =>
      faltantes.update(f.id, data),
    onSuccess: refrescar,
    onError: (err: Error, { f }) => toast.show(`No se pudo guardar "${f.product.title}": ${err.message}`, 'error'),
  });

  const quitar = useMutation({
    mutationFn: (f: Faltante) => faltantes.delete(f.id),
    onSuccess: (_r, f) => { refrescar(); toast.show(`"${f.product.title}" salió de faltantes`); },
    onError: (err: Error) => toast.show(err.message ?? 'No se pudo quitar', 'error'),
  });

  const cargar = useMutation({
    mutationFn: faltantes.cargarDesactivados,
    onSuccess: ({ creados }) => {
      refrescar();
      toast.show(creados === 0 ? 'No había productos desactivados para agregar' : `Se agregaron ${creados} productos desactivados`);
    },
    onError: (err: Error) => toast.show(err.message ?? 'No se pudieron cargar', 'error'),
  });

  const lista = data ?? [];
  const q = normalizar(busqueda.trim());
  const visibles = lista.filter(
    (f) =>
      (!filtro || (filtro === SIN ? !f.distribuidorId : f.distribuidorId === filtro)) &&
      (!q || normalizar(f.product.title).includes(q) || (f.product.barcode ?? '').includes(q))
  );

  // grupos por distribuidora (por nombre), "Sin distribuidora" al final
  const grupos = new Map<string, { id: string; nombre: string; items: Faltante[] }>();
  for (const f of visibles) {
    const id = f.distribuidorId ?? SIN;
    const g = grupos.get(id) ?? { id, nombre: f.distribuidor?.nombre ?? 'Sin distribuidora', items: [] };
    g.items.push(f);
    grupos.set(id, g);
  }
  const ordenados = [...grupos.values()].sort((a, b) =>
    a.id === SIN ? 1 : b.id === SIN ? -1 : a.nombre.localeCompare(b.nombre)
  );

  // para el filtro: solo las distribuidoras que tienen faltantes, con cuántos
  const cuenta = new Map<string, { nombre: string; n: number }>();
  for (const f of lista) {
    const id = f.distribuidorId ?? SIN;
    const c = cuenta.get(id) ?? { nombre: f.distribuidor?.nombre ?? 'Sin distribuidora', n: 0 };
    c.n++;
    cuenta.set(id, c);
  }
  const opciones = [...cuenta.entries()].sort(([a, x], [b, y]) => (a === SIN ? 1 : b === SIN ? -1 : x.nombre.localeCompare(y.nombre)));

  return (
    <>
      <PageHeader
        back={volverA(volver, { href: '/distribuidoras', label: 'Distribuidoras' })}
        title="Faltantes"
        subtitle="Lo que se terminó y hay que volver a pedir, por distribuidora. Se anota solo al desactivar un producto y sale al volver a activarlo."
      />

      {lista.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            label="Buscar faltante"
            placeholder="Buscar por nombre o código de barras"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="basis-full md:basis-80"
          />
          <select
            aria-label="Distribuidora"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            className={inputClasses('flex-1 !w-auto bg-white md:flex-none md:min-w-56')}
          >
            <option value="">Todas las distribuidoras ({lista.length})</option>
            {opciones.map(([id, c]) => (
              <option key={id} value={id}>{c.nombre} ({c.n})</option>
            ))}
          </select>
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />)}
        </div>
      ) : isError ? (
        <p className="rounded-2xl border border-kr-line bg-white px-4 py-10 text-center text-sm font-bold text-kr-muted">No se pudieron cargar los faltantes.</p>
      ) : lista.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-kr-line bg-white px-4 py-10 text-center">
          <ListChecks size={32} weight="bold" className="text-kr-muted" />
          <p className="max-w-md text-sm font-bold text-kr-muted">
            No hay faltantes. Cuando desactives un producto porque se terminó (desde Ventas, Productos o un pedido), aparece acá en su distribuidora.
          </p>
          <button type="button" onClick={() => cargar.mutate()} disabled={cargar.isPending} className={buttonClasses('secondary', 'md')}>
            {cargar.isPending ? 'Cargando…' : 'Agregar los productos que ya están desactivados'}
          </button>
        </div>
      ) : ordenados.length === 0 ? (
        <p className="rounded-2xl border border-kr-line bg-white px-4 py-10 text-center text-sm font-bold text-kr-muted">
          {q ? `No hay faltantes que coincidan con "${busqueda.trim()}".` : 'No hay faltantes de esa distribuidora.'}
        </p>
      ) : (
        ordenados.map((g) => (
          <section key={g.id} aria-label={g.nombre} className="rounded-2xl border border-kr-line bg-white">
            <header className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-t-2xl border-b border-kr-line bg-kr-paper px-3 py-2.5 md:px-4">
              <Truck size={20} weight="bold" className={g.id === SIN ? 'text-kr-orange-dark' : 'text-kr-blue'} />
              <h2 className="font-extrabold">{g.nombre}</h2>
              <span className="text-sm font-bold text-kr-muted">
                {g.items.length} {g.items.length === 1 ? 'producto' : 'productos'}
              </span>
              <span className="flex-1" />
              {g.id === SIN ? (
                <span className="text-[13px] font-bold text-kr-muted">Nunca entraron por factura: elegí a quién se los pedís.</span>
              ) : (
                <Link href={`/distribuidoras/${g.id}`} className="text-[13px] font-extrabold text-kr-blue hover:underline">
                  Ver distribuidora
                </Link>
              )}
            </header>
            <ul>
              {g.items.map((f) => {
                const ocupado = (actualizar.isPending && actualizar.variables?.f.id === f.id) || (quitar.isPending && quitar.variables?.id === f.id);
                return (
                  <li key={f.id} className={`${FILA} border-b border-dashed border-kr-line last:border-b-0 ${ocupado ? 'opacity-60' : ''}`}>
                    <div className="flex min-w-0 items-center gap-3 [grid-area:p]">
                      <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-xl border border-kr-line bg-kr-sand">
                        {f.product.imageUrl ? (
                          <Image src={f.product.imageUrl} alt="" fill sizes="40px" className="object-contain p-1" />
                        ) : (
                          <Package size={20} className="absolute inset-0 m-auto text-kr-muted" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link href={`/productos/${f.product.id}/editar`} className="font-extrabold leading-snug hover:text-kr-blue">
                          {f.product.title}
                        </Link>
                        <p className="text-xs font-bold text-kr-muted">
                          {f.product.barcode ?? 'Sin código'}
                          {f.product.isActive && <span className="text-kr-green-dark"> · ya está activo</span>}
                        </p>
                      </div>
                    </div>

                    <label className="flex items-center gap-1.5 text-sm text-kr-muted [grid-area:c] md:justify-end">
                      <span className="text-[11px] font-extrabold uppercase">Cant.</span>
                      <CeldaNumero
                        label={`Cantidad a pedir de ${f.product.title}`}
                        value={f.cantidad !== null ? String(f.cantidad) : ''}
                        step="1"
                        disabled={ocupado}
                        onCommit={(raw) => {
                          const n = raw === '' ? null : Number(raw);
                          if (n !== null && !(n > 0)) return false;
                          actualizar.mutate({ f, data: { cantidad: n } });
                        }}
                        className="text-kr-navy"
                      />
                    </label>

                    <select
                      aria-label={`Distribuidora de ${f.product.title}`}
                      value={f.distribuidorId ?? ''}
                      disabled={ocupado}
                      onChange={(e) => actualizar.mutate({ f, data: { distribuidorId: e.target.value || null } })}
                      className={inputClasses(`!min-h-9 !py-1 text-sm [grid-area:d] ${f.distribuidorId ? 'bg-white' : 'bg-kr-yellow-soft'}`)}
                    >
                      <option value="">Elegí distribuidora…</option>
                      {todas?.map((d) => (
                        <option key={d.id} value={d.id}>{d.nombre}</option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => quitar.mutate(f)}
                      disabled={ocupado}
                      aria-label={`Quitar ${f.product.title} de faltantes`}
                      title="Quitar de faltantes (el producto sigue desactivado)"
                      className="flex h-11 w-11 items-center justify-center justify-self-end rounded-xl text-kr-muted [grid-area:x] hover:bg-kr-sand hover:text-kr-orange-dark"
                    >
                      <X size={20} weight="bold" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </>
  );
}
