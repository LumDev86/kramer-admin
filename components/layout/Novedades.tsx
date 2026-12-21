'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Bell } from '@phosphor-icons/react';
import Modal from '@/components/ui/Modal';
import Chip from '@/components/ui/Chip';
import { buttonClasses } from '@/components/ui/Button';
import { NOVEDADES } from '@/lib/novedades';

// `clara`: sobre el fondo de la página (computadora y tablet); si no, sobre la barra azul del celular
export function Campanita({ sinLeer, onClick, clara }: { sinLeer: number; onClick: () => void; clara?: boolean }) {
  const texto = sinLeer > 0 ? `Novedades: ${sinLeer} sin leer` : 'Novedades';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={texto}
      title={texto}
      className={`relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-colors ${
        clara
          ? `border-[1.5px] text-kr-navy ${sinLeer > 0 ? 'border-kr-navy bg-kr-yellow' : 'border-kr-line bg-white hover:bg-kr-sand'}`
          : `hover:bg-white/[0.07] ${sinLeer > 0 ? 'text-kr-yellow' : 'text-kr-side-text hover:text-white'}`
      }`}
    >
      <Bell size={clara ? 22 : 24} weight={sinLeer > 0 ? 'fill' : 'regular'} />
      {sinLeer > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-kr-orange px-1 text-[11px] font-extrabold text-kr-navy">
          {sinLeer}
        </span>
      )}
    </button>
  );
}

// `nuevas`: las que no estaban leídas al abrir (al abrir ya se marcan, pero se siguen destacando)
export function NovedadesModal({ nuevas, onClose }: { nuevas: string[]; onClose: () => void }) {
  // se abre desde cualquier pantalla: las teclas no tienen que llegar a lo de abajo (en Ventas, F2 cobra)
  useEffect(() => {
    const frenar = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') onClose();
      else if (/^F\d+$/.test(e.key ?? '')) e.preventDefault();
    };
    window.addEventListener('keydown', frenar, true);
    return () => window.removeEventListener('keydown', frenar, true);
  }, [onClose]);

  return (
    <Modal
      title="Novedades del panel"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className={buttonClasses('primary', 'md', 'ml-auto')}>
          Entendido
        </button>
      }
    >
      <ul className="flex flex-col gap-5">
        {NOVEDADES.map((n) => (
          <li key={n.id} className="flex flex-col gap-2 border-b border-dashed border-kr-line pb-5 last:border-b-0 last:pb-0">
            <div className="flex items-center gap-2 text-xs font-extrabold text-kr-muted">
              {n.fecha.split('-').reverse().join('/')}
              {nuevas.includes(n.id) && <Chip tone="warn">Nuevo</Chip>}
            </div>
            <h3 className="font-extrabold leading-snug text-kr-navy">{n.titulo}</h3>
            <p className="text-sm font-bold text-kr-muted">{n.texto}</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm font-semibold text-kr-navy">
              {n.pasos.map((p) => <li key={p}>{p}</li>)}
            </ul>
            <Link href={n.link.href} onClick={onClose} className="self-start text-sm font-extrabold text-kr-blue hover:underline">
              {n.link.label}
            </Link>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
