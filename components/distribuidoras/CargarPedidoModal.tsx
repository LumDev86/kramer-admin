'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { conVolver } from '@/lib/volver';
import { distribuidores, pedidosDistribuidor } from '@/lib/api';
import Modal from '@/components/ui/Modal';
import Field, { inputClasses } from '@/components/ui/Field';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import FechasDelPedido from './FechasDelPedido';
import { fechaLargaDia, hoyISO, nuevoPedidoHref, proximasFechasDeEntrega } from './calendarioUtils';

interface Props {
  // el día que se tocó en el calendario, si se abrió desde ahí
  fechaEntregaInicial?: string;
  // a dónde vuelve "Con productos…" (por defecto, la ruta actual)
  origen?: string;
  onClose: () => void;
}

// Carga rápida de un pedido a una distribuidora sin salir de Ventas ni del calendario: solo la
// distribuidora y las dos fechas (los productos son opcionales y se suman desde el formulario completo).
export default function CargarPedidoModal({ fechaEntregaInicial, origen, onClose }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const hoy = hoyISO();
  // "Con productos…" lleva de dónde se abrió (Ventas o el calendario), para volver ahí
  const ruta = usePathname();
  const aqui = origen ?? ruta;

  const { data: todas, isLoading } = useQuery({ queryKey: ['distribuidores'], queryFn: distribuidores.getAll });

  const [distribuidorId, setDistribuidorId] = useState('');
  const [fechaPedido, setFechaPedido] = useState(hoy);
  const [fechaEntrega, setFechaEntrega] = useState(fechaEntregaInicial && fechaEntregaInicial >= hoy ? fechaEntregaInicial : '');
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');

  const elegida = todas?.find((d) => d.id === distribuidorId) ?? null;

  const elegir = (id: string) => {
    setDistribuidorId(id);
    // sin día de llegada elegido: sugerir el próximo día fijo de esa distribuidora
    const d = todas?.find((x) => x.id === id);
    if (!fechaEntrega && d) setFechaEntrega(proximasFechasDeEntrega(d.diasEntrega, fechaPedido || hoy, 1)[0] ?? '');
  };

  const crear = useMutation({
    mutationFn: () =>
      pedidosDistribuidor.create({ distribuidorId, fechaPedido, fechaEntrega, nota: nota.trim(), items: [] }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
      toast.show(`Pedido a ${elegida?.nombre ?? 'la distribuidora'} cargado: llega el ${fechaLargaDia(fechaEntrega)}`);
      onClose();
    },
    onError: (err: any) => setError(err.message ?? 'No se pudo cargar el pedido'),
  });

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!distribuidorId) return setError('Elegí la distribuidora.');
    if (!fechaPedido) return setError('Elegí el día que hiciste el pedido.');
    if (!fechaEntrega) return setError('Elegí el día que llega.');
    if (fechaEntrega < fechaPedido) return setError('El día que llega no puede ser anterior al día que hiciste el pedido.');
    crear.mutate();
  };

  return (
    <Modal
      title="Cargar pedido a una distribuidora"
      subtitle="Alcanza con la distribuidora y las fechas."
      onClose={onClose}
      footer={
        <>
          {distribuidorId ? (
            <Link href={conVolver(nuevoPedidoHref(distribuidorId, fechaEntrega || undefined), aqui)} className={buttonClasses('ghost', 'md')}>
              Con productos…
            </Link>
          ) : (
            <span />
          )}
          <span className="flex-1" />
          <button type="button" onClick={onClose} className={buttonClasses('secondary', 'md')}>
            Volver
          </button>
          <button type="submit" form="cargar-pedido" disabled={crear.isPending} className={buttonClasses('primary', 'md')}>
            {crear.isPending ? 'Guardando…' : 'Cargar pedido'}
          </button>
        </>
      }
    >
      <form id="cargar-pedido" onSubmit={enviar} className="flex flex-col gap-4">
        <Field label="Distribuidora" htmlFor="cp-distribuidora">
          <select
            id="cp-distribuidora"
            required
            autoFocus
            value={distribuidorId}
            onChange={(e) => elegir(e.target.value)}
            disabled={isLoading}
            className={inputClasses()}
          >
            <option value="">{isLoading ? 'Cargando…' : 'Elegí la distribuidora…'}</option>
            {todas?.map((d) => (
              <option key={d.id} value={d.id}>{d.nombre}</option>
            ))}
          </select>
        </Field>

        <FechasDelPedido
          idBase="cp"
          fechaPedido={fechaPedido}
          fechaEntrega={fechaEntrega}
          onFechaPedido={setFechaPedido}
          onFechaEntrega={setFechaEntrega}
          distribuidor={elegida}
        />

        <Field label="Nota (opcional)" htmlFor="cp-nota">
          <input
            id="cp-nota"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Ej.: gaseosas y aguas"
            className={inputClasses()}
          />
        </Field>

        {error && <p role="alert" className="rounded-lg bg-[#FFE7D6] px-3 py-2 text-sm font-bold text-kr-orange-dark">{error}</p>}
      </form>
    </Modal>
  );
}
