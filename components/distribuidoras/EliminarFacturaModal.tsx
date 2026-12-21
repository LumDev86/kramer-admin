'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { useToast } from '@/components/ui/Toast';
import { facturas, type Factura } from '@/lib/api';
import { money } from '@/lib/format';
import { fechaCorta, fechaGasto } from './facturaUtils';

interface Props {
  factura: Factura;
  onClose: () => void;
  onEliminada?: () => void;
}

export default function EliminarFacturaModal({ factura, onClose, onEliminada }: Props) {
  const qc = useQueryClient();
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: () => facturas.delete(factura.id),
    onSuccess: () => {
      toast.show('Factura eliminada');
      onClose();
      onEliminada?.();
      for (const key of ['distribuidor', 'distribuidores', 'products', 'stock', 'pedidos-distribuidor', 'reportes']) {
        qc.invalidateQueries({ queryKey: [key] });
      }
    },
  });

  const efecto =
    factura.status === 'CONFIRMED'
      ? ' Se descuenta el stock que sumó y los costos vuelven a los de la compra anterior. Los precios de venta no cambian.'
      : '';

  return (
    <ConfirmModal
      message={`¿Eliminar la factura del ${fechaCorta(fechaGasto(factura))} por ${money(factura.total)}?${efecto} No se puede deshacer.`}
      confirmLabel="Eliminar factura"
      loading={mutation.isPending}
      error={mutation.isError ? ((mutation.error as Error).message ?? 'No se pudo eliminar la factura') : undefined}
      onConfirm={() => mutation.mutate()}
      onCancel={onClose}
    />
  );
}
