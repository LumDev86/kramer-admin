'use client';

import { VentasPorCanal } from '@/lib/api';
import { money } from '@/lib/format';
import ToggleSwitch from '@/components/ui/ToggleSwitch';

interface Props {
  titulo: string;
  ventas: VentasPorCanal;
  conPeya: boolean;
  onConPeya: (v: boolean) => void;
}

// lo vendido por el local, la aplicación y PedidosYa, con la opción de sumar o no PedidosYa al
// total. Es informativo: el efectivo esperado en el cajón se calcula aparte
export default function TotalPorCanal({ titulo, ventas, conPeya, onConPeya }: Props) {
  const total = ventas.local + ventas.app + (conPeya ? ventas.peya : 0);
  return (
    <section aria-label={titulo} className="flex flex-col gap-1.5 rounded-xl bg-kr-paper p-3 text-sm">
      <p className="text-xs font-extrabold uppercase tracking-wide text-kr-muted">{titulo}</p>
      <Fila label="Local" valor={ventas.local} />
      <Fila label="Aplicación" valor={ventas.app} />
      <div className={`flex items-center justify-between gap-3 ${conPeya ? '' : 'opacity-60'}`}>
        <span className="flex items-center gap-2 font-bold text-kr-muted">
          PedidosYa
          <ToggleSwitch checked={conPeya} onChange={() => onConPeya(!conPeya)} label="Sumar PedidosYa al total" />
        </span>
        <span className={`font-extrabold tabular-nums ${conPeya ? '' : 'line-through'}`}>{money(ventas.peya)}</span>
      </div>
      <div className="flex items-baseline justify-between gap-3 border-t border-kr-line pt-1.5">
        <span className="font-extrabold">{conPeya ? 'Total con PedidosYa' : 'Total sin PedidosYa'}</span>
        <span className="font-display text-xl leading-none tabular-nums">{money(total)}</span>
      </div>
    </section>
  );
}

function Fila({ label, valor }: { label: string; valor: number }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="font-bold text-kr-muted">{label}</span>
      <span className="font-extrabold tabular-nums">{money(valor)}</span>
    </div>
  );
}
