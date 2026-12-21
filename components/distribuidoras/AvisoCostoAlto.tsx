'use client';

import { useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import type { FacturaItem } from '@/lib/api';
import { money } from '@/lib/format';
import { buttonClasses } from '@/components/ui/Button';

interface Props {
  item: FacturaItem;
  onPasarAUnidad: (data: { cantidad: number; precioUnitario: number }) => void;
}

// El costo leído es mayor que el precio de venta: casi siempre es el precio del bulto entero
// (pasó con los cartones de cigarrillos, que la boleta no aclara). Deja pasarlo a unidad ahí mismo.
export default function AvisoCostoAlto({ item, onPasarAUnidad }: Props) {
  const [unidades, setUnidades] = useState('');
  const n = Number(unidades);
  const valido = Number.isInteger(n) && n >= 2;
  const costoUnidad = valido ? Math.round((Number(item.precioUnitario) / n) * 100) / 100 : null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border-2 border-kr-orange-dark bg-[#FFE7D6] px-3 py-2.5 text-sm font-bold text-kr-navy">
      <p className="flex items-start gap-2">
        <Warning size={18} weight="fill" className="mt-0.5 flex-shrink-0 text-kr-orange-dark" />
        <span>
          El costo ({money(item.precioUnitario)}) es mayor que el precio de venta ({money(item.product?.price ?? 0)}). ¿Es el precio del
          cartón o bulto entero?
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2">
          Unidades que trae
          <input
            type="number"
            inputMode="numeric"
            min="2"
            step="1"
            value={unidades}
            onChange={(e) => setUnidades(e.target.value)}
            className="h-10 w-16 rounded-lg border-[1.5px] border-kr-navy bg-white px-2 text-right outline-none focus:border-kr-blue"
          />
        </label>
        <button
          type="button"
          disabled={costoUnidad === null}
          onClick={() => costoUnidad !== null && onPasarAUnidad({ cantidad: item.cantidad * n, precioUnitario: costoUnidad })}
          className={buttonClasses('secondary', 'sm')}
        >
          Pasar a unidad
        </button>
        {costoUnidad !== null && (
          <span className="text-xs text-kr-muted">
            Queda: {item.cantidad * n} un. a {money(costoUnidad)}
          </span>
        )}
      </div>
    </div>
  );
}
