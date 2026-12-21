'use client';

import Field, { inputClasses } from '@/components/ui/Field';
import Segmented from '@/components/ui/Segmented';
import { leerCantidad, type Cantidad } from './cantidad';

interface Props {
  value: Cantidad;
  onChange: (value: Cantidad) => void;
  autoFocus?: boolean;
}

// cuántos hay, en unidades sueltas o por bulto/caja/pack (siempre se guarda en unidades)
export default function CantidadStock({ value, onChange, autoFocus = false }: Props) {
  const { total, error } = leerCantidad(value);

  const campo = (clave: 'unidades' | 'bultos' | 'porBulto' | 'sueltas', label: string, foco = false) => (
    <Field label={label} htmlFor={`st-${clave}`}>
      <input
        id={`st-${clave}`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        autoFocus={foco}
        value={value[clave]}
        onChange={(e) => onChange({ ...value, [clave]: e.target.value })}
        className={inputClasses('text-lg tabular-nums')}
      />
    </Field>
  );

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        full
        ariaLabel="Cómo cargar la cantidad"
        options={[{ value: 'unidades', label: 'Por unidad' }, { value: 'bultos', label: 'Por bulto o caja' }]}
        value={value.modo}
        onChange={(modo) => onChange({ ...value, modo })}
      />
      {value.modo === 'unidades' ? (
        campo('unidades', 'Unidades que hay', autoFocus)
      ) : (
        <div className="grid grid-cols-3 items-end gap-2.5">
          {campo('bultos', 'Bultos', true)}
          {campo('porBulto', 'Unidades por bulto')}
          {campo('sueltas', 'Sueltas')}
        </div>
      )}
      {error ? (
        <p role="alert" className="text-sm font-bold text-kr-orange-dark">{error}</p>
      ) : (
        value.modo === 'bultos' && total !== null && (
          <p className="text-sm font-extrabold text-kr-navy">Total: {total.toLocaleString('es-AR')} unidades</p>
        )
      )}
    </div>
  );
}
