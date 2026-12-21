'use client';

import { useState } from 'react';
import { GraduationCap, X } from '@phosphor-icons/react';
import { buttonClasses } from '@/components/ui/Button';
import { entrarEnPractica, hayQueAvisar, noAvisarMas, posponerAviso, salirDePractica } from '@/lib/practica/estado';

// franja fija mientras se practica: que nadie cobre una venta de verdad creyendo que quedó
export function BarraPractica() {
  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[80] border-4 border-kr-orange print:hidden" />
      <div className="sticky top-[64px] z-30 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-2 border-kr-navy bg-kr-orange px-3.5 py-2 text-kr-navy md:top-2 print:hidden">
        <p className="min-w-0 flex-1 text-sm font-extrabold">
          MODO PRÁCTICA <span className="hidden sm:inline">· Las ventas, facturas y productos son de ejemplo: nada se guarda.</span>
        </p>
        <button type="button" onClick={() => salirDePractica()} className={buttonClasses('secondary', 'sm')}>
          <span>Salir<span className="hidden sm:inline"> de la práctica</span></span>
        </button>
      </div>
    </>
  );
}

// "probá lo nuevo": va en la página y no como ventana, para no cortar una venta en curso
export function AvisoNovedadStock() {
  const [mostrar, setMostrar] = useState(hayQueAvisar);
  if (!mostrar) return null;

  return (
    <section
      aria-label="Novedad: control de stock"
      className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-2xl border-2 border-kr-navy bg-kr-yellow-soft px-4 py-3 shadow-pop print:hidden"
    >
      <GraduationCap size={30} weight="fill" className="hidden flex-shrink-0 text-kr-orange-dark sm:block" />
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-extrabold text-kr-navy">Nuevo: control de stock</p>
        <p className="text-sm font-bold text-kr-muted">Aprendé a usarlo en unos 6 minutos, con datos de ejemplo. No toca tus ventas ni tus productos.</p>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={entrarEnPractica} className={buttonClasses('primary', 'md')}>Probar ahora</button>
        <button type="button" onClick={() => { posponerAviso(); setMostrar(false); }} className={buttonClasses('ghost', 'md')}>Más tarde</button>
        <button
          type="button"
          onClick={() => { noAvisarMas(); setMostrar(false); }}
          aria-label="No mostrar más este aviso"
          title="No mostrar más"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-kr-navy hover:bg-white/60"
        >
          <X size={18} weight="bold" />
        </button>
      </div>
    </section>
  );
}
