'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { pedidosDistribuidor } from '@/lib/api';
import Modal from '@/components/ui/Modal';
import Field, { inputClasses } from '@/components/ui/Field';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { fechaLargaDia } from './calendarioUtils';

export interface NotaAEditar {
  distribuidor: { id: string; nombre: string };
  fecha: string; // YYYY-MM-DD
  // la nota que ya tiene ese día, si tiene
  texto?: string;
}

interface Props extends NotaAEditar {
  onClose: () => void;
}

const MAX = 300;
const RAPIDAS = ['Confirmó que viene', 'No viene este día'];

// La nota de una distribuidora en un día del calendario (ej. cae feriado: "no viene, pasa el
// martes"). Sirve para un pedido cargado y para una entrega habitual. Vacía = se borra.
export default function NotaDelDiaModal({ distribuidor, fecha, texto: inicial = '', onClose }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const [texto, setTexto] = useState(inicial);

  const guardar = useMutation({
    mutationFn: (valor: string) => pedidosDistribuidor.setNotaDelDia({ distribuidorId: distribuidor.id, fecha, texto: valor }),
    onSuccess: ({ nota }) => {
      qc.invalidateQueries({ queryKey: ['pedidos-distribuidor'] });
      toast.show(nota ? `Nota guardada para ${distribuidor.nombre}` : 'Nota borrada');
      onClose();
    },
    onError: (err: Error) => toast.show(err.message ?? 'No se pudo guardar la nota', 'error'),
  });

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    guardar.mutate(texto.trim());
  };

  return (
    <Modal
      title={`Nota · ${distribuidor.nombre}`}
      subtitle={`Para el ${fechaLargaDia(fecha)}`}
      onClose={onClose}
      footer={
        <>
          {inicial && (
            <button type="button" onClick={() => guardar.mutate('')} disabled={guardar.isPending} className={buttonClasses('ghost', 'md')}>
              Borrar nota
            </button>
          )}
          <span className="flex-1" />
          <button type="button" onClick={onClose} className={buttonClasses('secondary', 'md')}>
            Volver
          </button>
          <button type="submit" form="nota-del-dia" disabled={guardar.isPending} className={buttonClasses('primary', 'md')}>
            {guardar.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="nota-del-dia" onSubmit={enviar} className="flex flex-col gap-3">
        <Field label="Nota" htmlFor="nota-del-dia-texto" hint="Ej.: no viene por el feriado, pasa el martes.">
          <textarea
            id="nota-del-dia-texto"
            autoFocus
            rows={3}
            maxLength={MAX}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className={inputClasses('resize-y')}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          {RAPIDAS.map((r) => (
            <button key={r} type="button" onClick={() => setTexto(r)} className={buttonClasses('secondary', 'sm')}>
              {r}
            </button>
          ))}
        </div>
      </form>
    </Modal>
  );
}
