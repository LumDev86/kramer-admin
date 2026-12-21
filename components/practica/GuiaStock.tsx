'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { comentariosGuia } from '@/lib/api';
import { guardarPractica, leerPractica } from '@/lib/practica/api';
import { enPractica, noAvisarMas, practicaVencida, salirDePractica } from '@/lib/practica/estado';
import { hayVentana, linkA, PARTES, parteDe, PASOS } from './pasosStock';

const SECCIONES: Record<string, string> = {
  '/stock': 'Stock', '/ventas': 'Ventas', '/distribuidoras': 'Distribuidoras', '/distribuidoras/': 'Distribuidoras', '/productos': 'Productos',
};

type Lugar = 'abajo-der' | 'abajo-izq' | 'arriba-der' | 'arriba-izq';
const LUGARES: Record<Lugar, string> = {
  'abajo-der': 'bottom-[72px] md:bottom-5 right-2 md:right-5',
  'abajo-izq': 'bottom-[72px] md:bottom-5 right-2 md:right-auto md:left-20 lg:left-5',
  'arriba-der': 'top-2 md:top-5 right-2 md:right-5',
  'arriba-izq': 'top-2 md:top-5 right-2 md:right-auto md:left-20 lg:left-5',
};

interface Vista {
  paso: number;
  // la persona está en otra sección: href al que tiene que volver
  perdido: string | null;
  marca: { x: number; y: number; w: number; h: number } | null;
  lugar: Lugar;
}

// el cartel no puede tapar lo que hay que tocar: se corre a la primera esquina libre
const elegirLugar = (actual: Lugar, objetivo: DOMRect | null, cartel: DOMRect | undefined): Lugar => {
  if (!objetivo || !cartel) return actual;
  const { innerWidth: W, innerHeight: H } = window;
  const chico = W < 768;
  const margen = 12;
  const libre = (l: Lugar) => {
    const x = chico || l.endsWith('der') ? W - cartel.width - 20 : 20;
    const y = l.startsWith('arriba') ? (chico ? 8 : 20) : H - cartel.height - (chico ? 72 : 20);
    return (
      x > objetivo.right + margen || x + cartel.width < objetivo.left - margen ||
      y > objetivo.bottom + margen || y + cartel.height < objetivo.top - margen
    );
  };
  return ([actual, 'abajo-der', 'abajo-izq', 'arriba-der', 'arriba-izq'] as Lugar[]).find(libre) ?? actual;
};

// Recorrido guiado del control de stock sobre el modo práctica: mira la pantalla y los datos de
// ejemplo, y avanza solo cuando el paso está hecho (ver pasosStock.tsx)
export default function GuiaStock() {
  const cartelRef = useRef<HTMLElement>(null);
  const [vista, setVista] = useState<Vista>(() => ({ paso: leerPractica().paso, perdido: null, marca: null, lugar: 'abajo-der' }));
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');

  const n = vista.paso;
  const paso = PASOS[n];
  const fin = n === PASOS.length - 1;
  const parte = parteDe(n);

  const irAlPaso = (nuevo: number) => {
    guardarPractica({ ...leerPractica(), paso: nuevo });
    setVista((v) => ({ ...v, paso: nuevo, marca: null }));
  };

  useEffect(() => {
    let enfocado: Element | null = null;
    const mirar = () => {
      if (!enPractica()) return; // ya está saliendo
      const p = leerPractica();
      if (practicaVencida(p.desde)) return salirDePractica();
      const actual = PASOS[p.paso];

      let siguiente = p.paso;
      if (actual.hecho?.(p)) siguiente = p.paso + 1;
      else if (actual.volverA && !hayVentana()) siguiente = PASOS.findIndex((x) => x.id === actual.volverA);
      if (siguiente !== p.paso) guardarPractica({ ...p, paso: siguiente });

      const mostrado = PASOS[siguiente];
      const perdido = mostrado.en && !window.location.pathname.startsWith(mostrado.en) ? mostrado.en : null;
      const objetivo = (perdido ? linkA(perdido.replace(/\/$/, '')) : mostrado.marcar?.()) ?? null;
      const r = objetivo?.getBoundingClientRect() ?? null;
      // si quedó fuera de la vista se lo trae una vez; después la persona puede moverse tranquila
      if (objetivo && objetivo !== enfocado) {
        enfocado = objetivo;
        if (r!.top < 0 || r!.bottom > window.innerHeight) objetivo.scrollIntoView({ block: 'center' });
      }
      const marca = r && r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;

      setVista((v) => {
        const nueva: Vista = { paso: siguiente, perdido, marca, lugar: elegirLugar(v.lugar, r, cartelRef.current?.getBoundingClientRect()) };
        return JSON.stringify(nueva) === JSON.stringify(v) ? v : nueva;
      });
    };
    const t = setInterval(mirar, 250);
    return () => clearInterval(t);
  }, []);

  // terminó: no hace falta seguir ofreciéndole el recorrido
  useEffect(() => { if (fin) noAvisarMas(); }, [fin]);

  const enviar = useMutation({
    mutationFn: () => comentariosGuia.create({ guia: 'stock', paso: `${n + 1} · ${parte.titulo}`, texto: texto.trim() }),
    onSuccess: () => { setTexto(''); setAbierto(false); },
  });

  const conCaja = abierto || (fin && !enviar.isSuccess);
  const boton = 'min-h-10 rounded-xl px-3.5 text-sm font-extrabold';

  return (
    <>
      {vista.marca && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[85] animate-pulse rounded-2xl border-4 border-kr-orange shadow-[0_0_0_5px_#F26B1D55] print:hidden"
          style={{ left: vista.marca.x - 7, top: vista.marca.y - 7, width: vista.marca.w + 14, height: vista.marca.h + 14 }}
        />
      )}
      <aside
        ref={cartelRef}
        aria-label="Recorrido guiado"
        // que lo que se escribe acá no dispare las teclas rápidas ni el lector de Ventas
        onKeyDown={(e) => e.stopPropagation()}
        className={`fixed z-[90] w-[calc(100vw-16px)] max-w-[350px] rounded-2xl border-[3px] border-kr-yellow bg-kr-navy p-3.5 text-white shadow-[0_10px_30px_#0006] md:p-4 print:hidden ${LUGARES[vista.lugar]}`}
      >
        <p className="text-xs font-extrabold text-kr-yellow">
          {fin ? parte.titulo : `Parte ${parte.numero} de ${PARTES} · ${parte.titulo}`}
        </p>
        <div aria-live="polite" className="mt-1 text-base font-bold leading-snug md:text-[17px] [&_b]:text-kr-yellow">
          {vista.perdido ? <>Para seguir, volvé a <b>{SECCIONES[vista.perdido]}</b>.</> : (
            <>
              <span className={paso.textoCelular ? 'hidden md:inline' : ''}>{paso.texto}</span>
              {paso.textoCelular && <span className="md:hidden">{paso.textoCelular}</span>}
            </>
          )}
        </div>

        {conCaja && (
          <div className="mt-3 flex flex-col gap-2">
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              autoFocus={abierto}
              rows={3}
              maxLength={2000}
              aria-label="Tu pregunta o comentario"
              placeholder="Escribí tu pregunta o lo que cambiarías…"
              className="w-full rounded-xl bg-white px-3 py-2 text-base font-semibold text-kr-navy outline-none focus:ring-2 focus:ring-kr-yellow"
            />
            {enviar.isError && <p role="alert" className="text-sm font-bold text-kr-yellow">No se pudo enviar: {enviar.error.message}</p>}
          </div>
        )}
        {enviar.isSuccess && !conCaja && <p role="status" className="mt-2 text-sm font-extrabold text-kr-green">¡Gracias! Tu comentario quedó guardado.</p>}

        <div className="mt-3 flex flex-wrap gap-2">
          {conCaja && (
            <button
              type="button"
              disabled={!texto.trim() || enviar.isPending}
              onClick={() => enviar.mutate()}
              className={`${boton} bg-kr-yellow text-kr-navy disabled:opacity-50`}
            >
              {enviar.isPending ? 'Enviando…' : 'Enviar comentario'}
            </button>
          )}
          {fin ? (
            <button type="button" onClick={() => salirDePractica()} className={`${boton} ${conCaja ? 'border border-white/40' : 'bg-kr-yellow text-kr-navy'}`}>
              Terminar
            </button>
          ) : (
            <>
              {!conCaja && (
                <button
                  type="button"
                  onClick={() => irAlPaso(n + 1)}
                  className={`${boton} ${paso.hecho ? 'text-kr-side-text hover:bg-white/10' : 'bg-kr-yellow text-kr-navy'}`}
                >
                  {paso.hecho ? 'Saltar paso' : 'Siguiente'}
                </button>
              )}
              <button
                type="button"
                onClick={() => { enviar.reset(); setAbierto((a) => !a); }}
                className={`${boton} border border-white/40 hover:bg-white/10`}
              >
                {abierto ? 'Cancelar' : 'Tengo una pregunta'}
              </button>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
