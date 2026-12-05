import type { PedidoDistribuidor, PedidoDistribuidorEstado } from '@/lib/api';
import type { ChipTone } from '@/components/ui/Chip';

// Las fechas de entrega son días sin hora: se manejan como texto 'YYYY-MM-DD' y, para calcular
// con ellas, como medianoche UTC. Así el día nunca se corre por la zona horaria. "Hoy" sale del
// reloj de la PC del kiosco.

const pad = (n: number) => String(n).padStart(2, '0');

export const hoyISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const aUTC = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

export const sumarDias = (iso: string, dias: number): string =>
  new Date(aUTC(iso).getTime() + dias * 86_400_000).toISOString().slice(0, 10);

// 0 = domingo ... 6 = sábado, igual que Date.getDay() y que Distribuidor.diasEntrega
export const diaDeLaSemana = (iso: string): number => aUTC(iso).getUTCDay();

export const diasEntre = (desde: string, hasta: string): number =>
  Math.round((aUTC(hasta).getTime() - aUTC(desde).getTime()) / 86_400_000);

// el día que llega el pedido (nombre histórico: es la fecha de entrega)
export const fechaDePedido = (p: Pick<PedidoDistribuidor, 'fechaEntrega'>): string => p.fechaEntrega.slice(0, 10);

// el día que se le hizo el pedido a la distribuidora
export const diaQueSePidio = (p: Pick<PedidoDistribuidor, 'fechaPedido'>): string => p.fechaPedido.slice(0, 10);

// la semana arranca el lunes, como en el almanaque de pared
export const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0];
export const DIA_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const DIA_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const numeroDeDia = (iso: string) => Number(iso.slice(8, 10));

export const nombreDelMes = (iso: string) => {
  const mes = MES_LARGO[Number(iso.slice(5, 7)) - 1];
  return `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${iso.slice(0, 4)}`;
};

// "Mar 9"
export const fechaCortaDia = (iso: string) => `${DIA_CORTO[diaDeLaSemana(iso)]} ${numeroDeDia(iso)}`;

// "martes 9 de diciembre"
export const fechaLargaDia = (iso: string) =>
  `${DIA_LARGO[diaDeLaSemana(iso)]} ${numeroDeDia(iso)} de ${MES_LARGO[Number(iso.slice(5, 7)) - 1]}`;

// "Hoy", "Mañana", "Ayer" o "Mar 9"
export const etiquetaDia = (iso: string, hoy: string) => {
  const d = diasEntre(hoy, iso);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  return fechaCortaDia(iso);
};

// "martes y viernes"
export const textoDiasEntrega = (dias: number[]) => {
  const nombres = ORDEN_SEMANA.filter((d) => dias.includes(d)).map((d) => DIA_LARGO[d]);
  if (nombres.length <= 1) return nombres.join('');
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
};

// las próximas fechas (a partir de mañana) en que la distribuidora entrega siempre
export const proximasFechasDeEntrega = (dias: number[], hoy: string, cantidad = 4): string[] => {
  const fechas: string[] = [];
  if (dias.length === 0) return fechas;
  for (let i = 1; fechas.length < cantidad && i <= 28; i++) {
    const f = sumarDias(hoy, i);
    if (dias.includes(diaDeLaSemana(f))) fechas.push(f);
  }
  return fechas;
};

export const PEDIDO_DISTRIBUIDOR_LABEL: Record<PedidoDistribuidorEstado, string> = {
  PENDIENTE: 'Pendiente',
  RECIBIDO: 'Recibido',
  CANCELADO: 'Cancelado',
};

export const PEDIDO_DISTRIBUIDOR_TONE: Record<PedidoDistribuidorEstado, ChipTone> = {
  PENDIENTE: 'warn',
  RECIBIDO: 'ok',
  CANCELADO: 'off',
};

export const pedidoHref = (distribuidorId: string, pedidoId: string) => `/distribuidoras/${distribuidorId}/pedidos/${pedidoId}`;

export const nuevoPedidoHref = (distribuidorId: string, fecha?: string) =>
  `/distribuidoras/${distribuidorId}/pedidos/nuevo${fecha ? `?fecha=${fecha}` : ''}`;

// "3 productos", "1 producto", o la nota si el pedido solo tiene nota
export const resumenPedido = (p: Pick<PedidoDistribuidor, 'items' | 'nota'>) => {
  if (p.items.length === 0) return p.nota ?? 'Sin detalle de productos';
  return `${p.items.length} ${p.items.length === 1 ? 'producto' : 'productos'}`;
};
