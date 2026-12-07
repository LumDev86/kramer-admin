'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { Minus, Plus, Trash } from '@phosphor-icons/react';
import { Distribuidor, PedidoDistribuidor, Product, pedidosDistribuidor } from '@/lib/api';
import Card, { CardTitle } from '@/components/ui/Card';
import Field, { inputClasses } from '@/components/ui/Field';
import ProductSearchModal from '@/components/ui/ProductSearchModal';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import FechasDelPedido from '@/components/distribuidoras/FechasDelPedido';
import { conVolver } from '@/lib/volver';
import {
  diaQueSePidio,
  fechaDePedido,
  fechaLargaDia,
  hoyISO,
  pedidoHref,
  proximasFechasDeEntrega,
} from '@/components/distribuidoras/calendarioUtils';

interface Props {
  distribuidor: Pick<Distribuidor, 'id' | 'nombre' | 'diasEntrega'>;
  pedido?: PedidoDistribuidor;
  // ?fecha= del calendario: el día que se tocó
  fechaInicial?: string;
  // ?volver= de donde empezó el flujo (Ventas, el calendario): el pedido guardado lo conserva
  volver?: string | null;
  // "Armar pedido" desde los faltantes: arranca con esos productos y cantidades
  lineasIniciales?: Linea[];
}

export interface Linea {
  productId: string;
  title: string;
  imageUrl: string;
  cantidad: string;
}

// un solo formulario para cargar y editar un pedido a una distribuidora: qué día se hizo y qué
// día llega (lo obligatorio) y, si se quiere, qué productos (del catálogo) y una nota libre
export default function PedidoDistribuidorForm({ distribuidor, pedido, fechaInicial, volver, lineasIniciales }: Props) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const isEdit = !!pedido;
  const hoy = hoyISO();
  const sugeridas = proximasFechasDeEntrega(distribuidor.diasEntrega, hoy);

  const [fechaPedido, setFechaPedido] = useState(pedido ? diaQueSePidio(pedido) : hoy);
  const [fecha, setFecha] = useState(pedido ? fechaDePedido(pedido) : fechaInicial ?? sugeridas[0] ?? '');
  const [lineas, setLineas] = useState<Linea[]>(
    pedido?.items.map((i) => ({
      // un producto que se borró del catálogo no se puede volver a guardar: queda fuera al editar
      productId: i.productId ?? '',
      title: i.product?.title ?? i.nombre,
      imageUrl: i.product?.imageUrl ?? '',
      cantidad: String(i.cantidad),
    })).filter((l) => l.productId) ?? lineasIniciales ?? []
  );
  const [nota, setNota] = useState(pedido?.nota ?? '');
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const agregar = (p: Product) => {
    setBuscando(false);
    setLineas((prev) => {
      // si ya estaba, suma uno en vez de repetir la línea (el server no acepta repetidos)
      if (prev.some((l) => l.productId === p.id)) {
        return prev.map((l) => (l.productId === p.id ? { ...l, cantidad: String((parseFloat(l.cantidad) || 0) + 1) } : l));
      }
      return [...prev, { productId: p.id, title: p.title, imageUrl: p.imageUrl, cantidad: '1' }];
    });
  };

  const cambiarCantidad = (productId: string, valor: string) =>
    setLineas((prev) => prev.map((l) => (l.productId === productId ? { ...l, cantidad: valor } : l)));

  const sumar = (productId: string, delta: number) =>
    setLineas((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, cantidad: String(Math.max(1, (parseFloat(l.cantidad) || 0) + delta)) } : l))
    );

  const quitar = (productId: string) => setLineas((prev) => prev.filter((l) => l.productId !== productId));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fechaPedido) return setError('Elegí el día que hiciste el pedido.');
    if (!fecha) return setError('Elegí el día que llega.');
    if (fecha < fechaPedido) return setError('El día que llega no puede ser anterior al día que hiciste el pedido.');
    if (lineas.some((l) => !(parseFloat(l.cantidad) > 0))) return setError('Cada producto tiene que tener una cantidad mayor a cero.');

    const data = {
      fechaPedido,
      fechaEntrega: fecha,
      nota: nota.trim(),
      items: lineas.map((l) => ({ productId: l.productId, cantidad: parseFloat(l.cantidad) })),
    };
    setGuardando(true);
    try {
      const guardado = isEdit
        ? await pedidosDistribuidor.update(pedido.id, data)
        : await pedidosDistribuidor.create({ ...data, distribuidorId: distribuidor.id });
      qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
      // los faltantes que entraron (o salieron) del pedido cambian de estado en el server
      qc.invalidateQueries({ queryKey: ['faltantes'] });
      toast.show(isEdit ? 'Cambios guardados' : `Pedido cargado: llega el ${fechaLargaDia(fecha)}`);
      router.push(conVolver(pedidoHref(distribuidor.id, guardado.id), volver));
    } catch (err: any) {
      setError(err.message ?? 'No se pudo guardar el pedido');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex w-full max-w-2xl flex-col gap-4">
        <Card>
          <FechasDelPedido
            idBase="pd"
            fechaPedido={fechaPedido}
            fechaEntrega={fecha}
            onFechaPedido={setFechaPedido}
            onFechaEntrega={setFecha}
            distribuidor={distribuidor}
          />
        </Card>

        <Card flush>
          <div className="flex flex-wrap items-center gap-3 border-b border-kr-line px-4 py-3 sm:px-5">
            <CardTitle className="mr-auto">
              Productos <span className="text-sm font-bold text-kr-muted">(opcional)</span>
            </CardTitle>
            <button type="button" onClick={() => setBuscando(true)} className={buttonClasses('secondary', 'sm')}>
              <Plus size={16} weight="bold" />
              Agregar producto
            </button>
          </div>
          {lineas.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm font-bold text-kr-muted">
              No hace falta cargar productos: alcanza con las fechas. Si querés, agregalos del catálogo o anotalos abajo.
            </p>
          ) : (
            <ul>
              {lineas.map((l) => (
                <li key={l.productId} className="flex flex-wrap items-center gap-3 border-b border-dashed border-kr-line px-4 py-2.5 last:border-b-0 sm:px-5">
                  <span className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-lg border border-kr-line bg-kr-paper">
                    {l.imageUrl && <Image src={l.imageUrl} alt="" fill sizes="40px" className="object-contain p-0.5" />}
                  </span>
                  <span className="min-w-[140px] flex-1 font-extrabold leading-snug">{l.title}</span>
                  <span className="flex items-center gap-1">
                    <button type="button" onClick={() => sumar(l.productId, -1)} aria-label={`Restar uno de ${l.title}`} className={buttonClasses('secondary', 'sm', '!px-2')}>
                      <Minus size={14} weight="bold" />
                    </button>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      aria-label={`Cantidad de ${l.title}`}
                      value={l.cantidad}
                      onChange={(e) => cambiarCantidad(l.productId, e.target.value)}
                      className={inputClasses('no-spin !min-h-9 !w-16 !px-2 text-center tabular-nums')}
                    />
                    <button type="button" onClick={() => sumar(l.productId, 1)} aria-label={`Sumar uno de ${l.title}`} className={buttonClasses('secondary', 'sm', '!px-2')}>
                      <Plus size={14} weight="bold" />
                    </button>
                  </span>
                  <button type="button" onClick={() => quitar(l.productId)} aria-label={`Quitar ${l.title}`} className={buttonClasses('ghost', 'sm', '!px-2 text-kr-orange-dark')}>
                    <Trash size={18} weight="bold" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <Field label="Nota (opcional)" htmlFor="pd-nota">
            <textarea
              id="pd-nota"
              rows={3}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej.: 2 cajas de alfajores surtidos, consultar por el nuevo de dulce de leche"
              className={inputClasses('min-h-20 resize-y')}
            />
          </Field>
        </Card>

        {error && <p role="alert" className="rounded-lg bg-[#FFE7D6] px-3 py-2 text-sm font-bold text-kr-orange-dark">{error}</p>}

        <div className="flex flex-wrap gap-2.5">
          <span className="flex-1" />
          <button type="button" onClick={() => router.back()} className={buttonClasses('secondary', 'md')}>
            Cancelar
          </button>
          <button type="submit" disabled={guardando} className={buttonClasses('primary', 'md', 'min-w-36')}>
            {guardando ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Cargar pedido'}
          </button>
        </div>
      </form>
      {/* fuera del <form>: el Enter del buscador no tiene que mandar el pedido */}
      {buscando && <ProductSearchModal onSelect={agregar} onClose={() => setBuscando(false)} />}
    </>
  );
}
