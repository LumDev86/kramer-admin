'use client';

import { useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info } from '@phosphor-icons/react';
import { products, stock, Product, StockMovimientoTipo } from '@/lib/api';
import Modal from '@/components/ui/Modal';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import CantidadStock from './CantidadStock';
import { cantidadVacia, estadoStock, leerCantidad, type Cantidad } from './cantidad';

interface Props {
  productId: string;
  title: string;
  // 'activar' = se está volviendo a activar un producto: la cantidad es opcional
  modo: 'contar' | 'activar';
  onClose: () => void;
  onSaved?: (product: Product) => void;
}

const MOVIMIENTO: Record<StockMovimientoTipo, string> = {
  CONTEO: 'Conteo',
  INICIO_FACTURA: 'Entró por factura (inicio)',
  COMPRA: 'Entró por factura',
  CORRECCION_FACTURA: 'Corrección de factura',
  VENTA: 'Venta',
  CONSUMO: 'Consumo interno',
  DEVOLUCION: 'Devuelto (ticket cancelado o corregido)',
};

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });

// Se abre también desde adentro de otras ventanas y del formulario de producto: por eso va en un
// portal y no es un <form> (Enter se maneja a mano y no llega al formulario de atrás)
export default function StockModal({ productId, title, modo, onClose, onSaved }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const activar = modo === 'activar';
  // null = todavía no se tocó: se arma con las unidades por bulto guardadas del producto
  const [editada, setEditada] = useState<Cantidad | null>(null);

  const { data: product } = useQuery({
    queryKey: ['product', productId],
    queryFn: () => products.getById(productId),
    staleTime: 0,
  });
  const { data: movimientos } = useQuery({
    queryKey: ['stock', 'movimientos', productId],
    queryFn: () => stock.movimientos(productId),
    enabled: !activar,
    staleTime: 0,
  });

  const cantidad = editada ?? cantidadVacia(product?.unidadesPorBulto);
  const { total } = leerCantidad(cantidad);

  const mutation = useMutation({
    mutationFn: (conCantidad: boolean) => {
      if (conCantidad && total !== null) {
        return stock.contar(productId, {
          cantidad: total,
          ...(cantidad.modo === 'bultos' && Number(cantidad.porBulto) > 0 && { unidadesPorBulto: Number(cantidad.porBulto) }),
          activar,
        });
      }
      const form = new FormData();
      form.append('isActive', 'true');
      return products.update(productId, form);
    },
    onSuccess: (guardado, conCantidad) => {
      for (const key of ['stock', 'products', 'product', 'pedido', 'distribuidor', 'faltantes']) {
        qc.invalidateQueries({ queryKey: [key] });
      }
      const n = guardado.stock.toLocaleString('es-AR');
      toast.show(activar ? `${title}: activado${conCantidad ? ` con ${n} en stock` : ' en la tienda'}` : `${title}: ${n} en stock`);
      onSaved?.(guardado);
      onClose();
    },
    onError: (err: Error) => toast.show(err.message ?? 'No se pudo guardar el stock', 'error'),
  });

  const listo = total !== null && !mutation.isPending;
  const alTeclear = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    if (listo) mutation.mutate(true);
  };

  return createPortal(
    <Modal
      size="sm"
      title={activar ? 'Activar producto' : 'Contar stock'}
      subtitle={title}
      onClose={onClose}
      footer={
        <>
          {activar && (
            <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate(false)} className={buttonClasses('secondary', 'md', 'flex-1')}>
              Activar sin cantidad
            </button>
          )}
          <button type="button" disabled={!listo} onClick={() => mutation.mutate(true)} className={buttonClasses('primary', 'md', 'flex-1')}>
            {mutation.isPending ? 'Guardando…' : activar ? 'Activar con stock' : 'Guardar stock'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5" onKeyDown={alTeclear}>
        <p className="text-sm font-bold text-kr-navy">
          {activar ? '¿Cuántos hay ahora en el local?' : 'Contá todos los que hay, en la góndola y en el depósito.'}
        </p>
        {product?.stockDesde && (
          <p className="text-sm font-bold text-kr-muted">
            Según el sistema hay <b className="text-kr-navy">{product.stock.toLocaleString('es-AR')}</b>
            {estadoStock(product) === 'por_verificar' && '. Arrancó con una factura: puede faltar lo que ya había de antes'}.
          </p>
        )}
        <CantidadStock value={cantidad} onChange={setEditada} autoFocus />
        {activar && (
          <p className="flex gap-2 rounded-xl bg-kr-blue-soft px-3 py-2.5 text-[13px] font-bold text-kr-navy">
            <Info size={18} weight="bold" className="mt-px flex-shrink-0 text-kr-blue" />
            Si la mercadería nueva la vas a cargar con una factura, activalo sin cantidad: la factura la suma sola.
          </p>
        )}
      </div>

      {!activar && !!movimientos?.length && (
        <section aria-labelledby="h-mov" className="mt-5 border-t border-kr-line pt-3.5">
          <h3 id="h-mov" className="text-[13px] font-extrabold text-kr-muted">Últimos movimientos</h3>
          <ul className="mt-1">
            {movimientos.map((m) => (
              <li key={m.id} className="flex items-baseline gap-3 border-b border-dashed border-kr-line py-2 text-sm font-bold last:border-b-0">
                <span className="min-w-0 flex-1 text-kr-navy">
                  {MOVIMIENTO[m.tipo]}
                  <span className="block text-xs text-kr-muted">{fechaHora(m.createdAt)}</span>
                </span>
                <span className={`tabular-nums ${m.cantidad < 0 ? 'text-kr-orange-dark' : 'text-kr-green-dark'}`}>
                  {m.cantidad > 0 ? '+' : ''}{m.cantidad.toLocaleString('es-AR')}
                </span>
                <span className="min-w-20 text-right tabular-nums text-kr-muted">quedan {m.stockResultante.toLocaleString('es-AR')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>,
    document.body
  );
}
