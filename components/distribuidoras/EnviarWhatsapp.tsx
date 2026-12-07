'use client';

import Link from 'next/link';
import { WhatsappLogo } from '@phosphor-icons/react';
import { waLink } from '@/lib/format';
import { buttonClasses } from '@/components/ui/Button';

interface Props {
  distribuidorId: string;
  telefono: string | null;
  mensaje: string;
  label?: string;
  size?: 'sm' | 'md';
}

// abre WhatsApp (web o la app) con el mensaje ya escrito para la distribuidora; se revisa y se
// manda desde ahí. Sin teléfono cargado, lleva a editar la distribuidora para agregarlo.
export default function EnviarWhatsapp({ distribuidorId, telefono, mensaje, label = 'Enviar por WhatsApp', size = 'md' }: Props) {
  if (!telefono?.trim()) {
    return (
      <Link
        href={`/distribuidoras/${distribuidorId}/editar`}
        title="Cargale el teléfono a la distribuidora para mandarle el pedido por WhatsApp"
        className={buttonClasses('secondary', size)}
      >
        <WhatsappLogo size={size === 'sm' ? 16 : 18} weight="bold" />
        Falta el teléfono
      </Link>
    );
  }
  return (
    <a href={waLink(telefono, mensaje)} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary', size)}>
      <WhatsappLogo size={size === 'sm' ? 16 : 18} weight="bold" className="text-[#1DA851]" />
      {label}
    </a>
  );
}
