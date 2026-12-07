import { fechaLargaDia } from './calendarioUtils';

const COMERCIO = 'Kiosco Kramer';

export interface LineaMensaje {
  nombre: string;
  cantidad: number | null;
}

// "24", "2,5"; sin cantidad no se pone número (la distribuidora sugiere)
const cantidadTexto = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });

// el mensaje que se le manda a la distribuidora por WhatsApp: saludo, para qué día (si hay),
// un renglón por producto y la nota. Lo arman el pedido y la lista de faltantes.
export const mensajeDePedido = ({
  distribuidora,
  lineas,
  fechaEntrega,
  nota,
}: {
  distribuidora: string;
  lineas: LineaMensaje[];
  fechaEntrega?: string;
  nota?: string | null;
}) => {
  const partes = [
    `Hola ${distribuidora}! Te paso el pedido de ${COMERCIO}${fechaEntrega ? ` para el ${fechaLargaDia(fechaEntrega)}` : ''}:`,
    '',
    ...lineas.map((l) => `• ${l.cantidad ? `${cantidadTexto(l.cantidad)} x ` : ''}${l.nombre}`),
  ];
  if (nota?.trim()) partes.push('', nota.trim());
  partes.push('', '¡Gracias!');
  return partes.join('\n');
};
