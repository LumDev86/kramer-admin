'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { Camera, CaretLeft, CaretRight, ChatText, GraduationCap, Package } from '@phosphor-icons/react';
import { categories, comentariosGuia, products, stock, EstadoStock, Product } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import SearchInput from '@/components/ui/SearchInput';
import Segmented from '@/components/ui/Segmented';
import Chip, { type ChipTone } from '@/components/ui/Chip';
import { buttonClasses } from '@/components/ui/Button';
import { inputClasses } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import StockModal from '@/components/stock/StockModal';
import EscanerCamara, { hayEscaner } from '@/components/stock/EscanerCamara';
import { enPractica, entrarEnPractica } from '@/lib/practica/estado';
import { estadoStock, type EstadoProducto } from '@/components/stock/cantidad';

const LIMIT = 30;
const esCodigo = (s: string) => /^\d{6,}$/.test(s);
const sinCambios = () => () => {};

type Filtro = 'todos' | EstadoStock;

const CHIP: Record<EstadoProducto, { tone: ChipTone; label: string }> = {
  sin_contar: { tone: 'off', label: 'Sin contar' },
  por_verificar: { tone: 'warn', label: 'Por verificar' },
  contado: { tone: 'ok', label: 'Contado' },
  agotado: { tone: 'bad', label: 'Agotado' },
};

export default function StockPage() {
  const toast = useToast();
  const buscador = useRef<HTMLInputElement>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [page, setPage] = useState(1);
  const [elegido, setElegido] = useState<Pick<Product, 'id' | 'title'> | null>(null);
  const [camara, setCamara] = useState(false);
  const practica = useSyncExternalStore(sinCambios, enPractica, () => false);
  const conCamara = useSyncExternalStore(sinCambios, hayEscaner, () => false);

  // espera a que se termine de tipear para no pedir una búsqueda por letra
  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: cats } = useQuery({ queryKey: ['categories-all'], queryFn: () => categories.getAll({ limit: 200 }) });
  const padres = (cats?.data ?? []).filter((c) => c.parentId === null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['stock', 'lista', { search, categoryId, filtro, page }],
    queryFn: () => stock.getAll({ search, categoryId, estado: filtro === 'todos' ? undefined : filtro, page, limit: LIMIT }),
    placeholderData: keepPreviousData,
  });

  const { data: comentarios } = useQuery({ queryKey: ['comentarios-guia', 'stock'], queryFn: () => comentariosGuia.getAll('stock') });
  const sinLeer = comentarios?.filter((c) => !c.leido).length ?? 0;

  const r = data?.resumen;
  const controlados = r ? r.todos - r.sin_contar : 0;

  // el lector "tipea" el código y manda Enter: se abre directo el producto para cargar cuántos hay
  const abrirCodigo = async (codigo: string) => {
    const p = await products.getByBarcode(codigo);
    if (!p) {
      toast.show(`No hay ningún producto con el código ${codigo}`, 'error');
      buscador.current?.select();
      return;
    }
    setSearchInput('');
    setElegido(p);
  };

  const cerrar = () => {
    setElegido(null);
    // listo para escanear el siguiente (en celular no, para que no se abra el teclado)
    if (window.matchMedia('(pointer: fine)').matches) buscador.current?.focus();
  };

  return (
    <>
      <PageHeader
        title="Stock"
        subtitle={r ? `${controlados.toLocaleString('es-AR')} de ${r.todos.toLocaleString('es-AR')} productos con stock controlado` : undefined}
        actions={
          !practica && (
            <>
              {!!comentarios?.length && (
                <Link href="/stock/comentarios" className={buttonClasses('secondary', 'md')}>
                  <ChatText size={18} weight="bold" />
                  Comentarios{sinLeer > 0 && ` · ${sinLeer} ${sinLeer === 1 ? 'nuevo' : 'nuevos'}`}
                </Link>
              )}
              <button type="button" onClick={entrarEnPractica} className={buttonClasses('secondary', 'md')}>
                <GraduationCap size={18} weight="bold" />
                Practicar
              </button>
            </>
          )
        }
      />

      <form
        className="flex flex-wrap items-center gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          const texto = searchInput.trim();
          if (esCodigo(texto)) abrirCodigo(texto);
          else if (texto && texto === search && data?.data.length === 1) setElegido(data.data[0]);
        }}
      >
        <SearchInput
          ref={buscador}
          label="Escanear o buscar producto"
          placeholder="Escaneá o buscá por nombre"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          autoFocus
          className="!basis-40 md:!basis-72"
        />
        {conCamara && (
          <button type="button" onClick={() => setCamara(true)} className={buttonClasses('primary', 'md')}>
            <Camera size={20} weight="bold" />
            Escanear
          </button>
        )}
        <select
          aria-label="Categoría"
          value={categoryId}
          onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
          className={inputClasses('basis-full bg-white md:!w-auto md:basis-auto md:min-w-56')}
        >
          <option value="">Todas las categorías</option>
          {padres.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </form>

      <Segmented<Filtro>
        ariaLabel="Estado del stock"
        value={filtro}
        onChange={(v) => { setFiltro(v); setPage(1); }}
        className="self-start"
        options={[
          { value: 'todos', label: 'Todos', count: r?.todos },
          { value: 'sin_contar', label: 'Sin contar', count: r?.sin_contar },
          { value: 'por_verificar', label: 'Por verificar', count: r?.por_verificar },
          { value: 'contados', label: 'Contados', count: r?.contados },
          { value: 'agotados', label: 'Agotados', count: r?.agotados },
        ]}
      />
      {filtro === 'por_verificar' && (
        <p className="-mt-2 text-xs font-bold text-kr-muted">
          Arrancaron con lo que trajo una factura. Contalos una vez para sumar lo que ya había de antes.
        </p>
      )}

      <section aria-label="Productos" className="overflow-hidden rounded-2xl border border-kr-line bg-white">
        {isLoading ? (
          <div className="flex flex-col gap-3 p-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-11 animate-pulse rounded-lg bg-kr-sand" />)}
          </div>
        ) : error ? (
          <p className="px-4 py-12 text-center text-sm font-bold text-kr-orange-dark">No se pudo cargar el stock: {(error as Error).message}</p>
        ) : !data?.data.length ? (
          <p className="px-4 py-12 text-center text-sm font-bold text-kr-muted">No hay productos para mostrar.</p>
        ) : (
          <ul>
            {data.data.map((p) => {
              const chip = CHIP[estadoStock(p)];
              const tono = !p.stockDesde ? 'text-kr-muted' : p.stock <= 0 ? 'text-kr-orange-dark' : 'text-kr-navy';
              return (
                <li key={p.id} className="border-b border-dashed border-kr-line last:border-b-0">
                  <button
                    type="button"
                    onClick={() => setElegido(p)}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-kr-yellow-soft md:px-4"
                  >
                    <span className={`relative h-11 w-11 flex-shrink-0 overflow-hidden rounded-xl border border-kr-line bg-kr-sand ${p.isActive ? '' : 'opacity-50'}`}>
                      {p.imageUrl ? (
                        <Image src={p.imageUrl} alt="" fill sizes="44px" className="object-contain p-1" />
                      ) : (
                        <Package size={20} className="absolute inset-0 m-auto text-kr-muted" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block font-extrabold leading-snug break-words ${p.isActive ? 'text-kr-navy' : 'text-kr-muted'}`}>{p.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Chip tone={chip.tone}>{chip.label}</Chip>
                        {!p.isActive && <Chip tone="off">Desactivado</Chip>}
                        {p.category && <span className="hidden text-xs font-bold text-kr-muted sm:inline">{p.category.name}</span>}
                      </span>
                    </span>
                    <span className="flex-shrink-0 text-right">
                      <span className={`block font-display text-2xl leading-none tabular-nums ${tono}`}>
                        {p.stockDesde ? p.stock.toLocaleString('es-AR') : '—'}
                      </span>
                      <span className="text-xs font-extrabold text-kr-blue">Contar</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {data && data.meta.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2.5 text-sm font-extrabold text-kr-muted">
          <span className="tabular-nums">Página {page} de {data.meta.totalPages}</span>
          <button type="button" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Página anterior" className={buttonClasses('secondary', 'md', 'w-11 !px-0')}>
            <CaretLeft size={18} weight="bold" />
          </button>
          <button type="button" onClick={() => setPage((p) => p + 1)} disabled={page >= data.meta.totalPages} aria-label="Página siguiente" className={buttonClasses('secondary', 'md', 'w-11 !px-0')}>
            <CaretRight size={18} weight="bold" />
          </button>
        </div>
      )}

      {camara && <EscanerCamara onClose={() => setCamara(false)} onCodigo={(c) => { setCamara(false); abrirCodigo(c); }} />}
      {elegido && <StockModal key={elegido.id} productId={elegido.id} title={elegido.title} modo="contar" onClose={cerrar} />}
    </>
  );
}
