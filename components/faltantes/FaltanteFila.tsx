'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, X } from '@phosphor-icons/react';
import { distribuidores, faltantes, Faltante } from '@/lib/api';
import Chip from '@/components/ui/Chip';
import { inputClasses } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import CeldaNumero from '@/components/productos/CeldaNumero';
import { etiquetaDia, hoyISO, pedidoHref } from '@/components/distribuidoras/calendarioUtils';
import { conVolver } from '@/lib/volver';

const FILA =
  "grid items-center gap-x-3 gap-y-2 px-3 py-2.5 grid-cols-[minmax(0,1fr)_auto_44px] [grid-template-areas:'p_p_x'_'c_d_d'] " +
  "md:px-4 md:grid-cols-[minmax(0,1fr)_110px_200px_44px] md:[grid-template-areas:'p_c_d_x']";

interface Props {
  f: Faltante;
  // dirección de la pantalla, para que el link al pedido vuelva acá
  aqui: string;
}

// un faltante: producto, si ya está pedido (y cuándo llega), cantidad a pedir, distribuidora
// (cambiarla lo pasa a la lista de otra) y quitarlo. Lo usan la pestaña Faltantes de cada
// distribuidora y la pantalla general (búsqueda y "Sin distribuidora").
export default function FaltanteFila({ f, aqui }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: todas } = useQuery({ queryKey: ['distribuidores'], queryFn: distribuidores.getAll });

  // ['faltantes'] cubre también ['faltantes', distribuidorId]
  const refrescar = () => qc.invalidateQueries({ queryKey: ['faltantes'] });

  const actualizar = useMutation({
    mutationFn: (data: { distribuidorId?: string | null; cantidad?: number | null }) => faltantes.update(f.id, data),
    onSuccess: (_r, data) => {
      refrescar();
      if (data.distribuidorId !== undefined) {
        const nombre = todas?.find((d) => d.id === data.distribuidorId)?.nombre;
        toast.show(nombre ? `"${f.product.title}" pasó a los faltantes de ${nombre}` : `"${f.product.title}" quedó sin distribuidora`);
      }
    },
    onError: (err: Error) => toast.show(`No se pudo guardar "${f.product.title}": ${err.message}`, 'error'),
  });

  const quitar = useMutation({
    mutationFn: () => faltantes.delete(f.id),
    onSuccess: () => { refrescar(); toast.show(`"${f.product.title}" salió de faltantes`); },
    onError: (err: Error) => toast.show(err.message ?? 'No se pudo quitar', 'error'),
  });

  const ocupado = actualizar.isPending || quitar.isPending;

  return (
    <li className={`${FILA} border-b border-dashed border-kr-line last:border-b-0 ${ocupado ? 'opacity-60' : ''}`}>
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
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-kr-muted">
            <span>{f.product.barcode ?? 'Sin código'}</span>
            {f.estado === 'PEDIDO' &&
              (f.pedido ? (
                <Link href={conVolver(pedidoHref(f.pedido.distribuidorId, f.pedido.id), aqui)} className="hover:underline">
                  <Chip tone="info">Pedido · llega {etiquetaDia(f.pedido.fechaEntrega, hoyISO()).toLowerCase()}</Chip>
                </Link>
              ) : (
                <Chip tone="info">Pedido</Chip>
              ))}
            {f.product.isActive && <span className="text-kr-green-dark">ya está activo</span>}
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
            actualizar.mutate({ cantidad: n });
          }}
          className="text-kr-navy"
        />
      </label>

      <select
        aria-label={`Distribuidora de ${f.product.title}`}
        value={f.distribuidorId ?? ''}
        disabled={ocupado}
        onChange={(e) => actualizar.mutate({ distribuidorId: e.target.value || null })}
        className={inputClasses(`!min-h-9 !py-1 text-sm [grid-area:d] ${f.distribuidorId ? 'bg-white' : 'bg-kr-yellow-soft'}`)}
      >
        <option value="">Elegí distribuidora…</option>
        {todas?.map((d) => (
          <option key={d.id} value={d.id}>{d.nombre}</option>
        ))}
      </select>

      <button
        type="button"
        onClick={() => quitar.mutate()}
        disabled={ocupado}
        aria-label={`Quitar ${f.product.title} de faltantes`}
        title="Quitar de faltantes (el producto sigue desactivado)"
        className="flex h-11 w-11 items-center justify-center justify-self-end rounded-xl text-kr-muted [grid-area:x] hover:bg-kr-sand hover:text-kr-orange-dark"
      >
        <X size={20} weight="bold" />
      </button>
    </li>
  );
}

// sin tildes ni mayúsculas, para que "cafe" encuentre "Café"
export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const coincide = (f: Faltante, busqueda: string) => {
  const q = normalizar(busqueda.trim());
  return !q || normalizar(f.product.title).includes(q) || (f.product.barcode ?? '').includes(q);
};
