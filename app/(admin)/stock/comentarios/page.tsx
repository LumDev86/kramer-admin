'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { comentariosGuia } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import Chip from '@/components/ui/Chip';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

const KEY = ['comentarios-guia', 'stock'];

// preguntas y sugerencias de quienes hicieron el recorrido de Stock
export default function ComentariosStockPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading, error } = useQuery({ queryKey: KEY, queryFn: () => comentariosGuia.getAll('stock') });

  const leer = useMutation({
    mutationFn: ({ id, leido }: { id: string; leido: boolean }) => comentariosGuia.marcarLeido(id, leido),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: (err: Error) => toast.show(err.message, 'error'),
  });

  return (
    <>
      <PageHeader title="Comentarios" subtitle="Preguntas y sugerencias del recorrido de Stock" back={{ href: '/stock', label: 'Stock' }} />
      {isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white" />
      ) : error ? (
        <p className="rounded-2xl border border-kr-line bg-white px-4 py-10 text-center text-sm font-bold text-kr-orange-dark">
          No se pudieron cargar los comentarios: {(error as Error).message}
        </p>
      ) : !data?.length ? (
        <p className="rounded-2xl border border-kr-line bg-white px-4 py-10 text-center text-sm font-bold text-kr-muted">Todavía no hay comentarios.</p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-kr-line bg-white">
          {data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start gap-3 border-b border-dashed border-kr-line px-4 py-3.5 last:border-b-0">
              <div className="min-w-0 flex-1 basis-64">
                <p className="whitespace-pre-wrap break-words font-bold text-kr-navy">{c.texto}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold text-kr-muted">
                  {!c.leido && <Chip tone="warn">Nuevo</Chip>}
                  {new Date(c.createdAt).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })}
                  {c.paso && ` · paso ${c.paso}`}
                </p>
              </div>
              <button type="button" disabled={leer.isPending} onClick={() => leer.mutate({ id: c.id, leido: !c.leido })} className={buttonClasses('secondary', 'sm')}>
                {c.leido ? 'Marcar como nuevo' : 'Marcar como leído'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
