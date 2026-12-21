import type { Product } from '@/lib/api';

export type EstadoProducto = 'sin_contar' | 'por_verificar' | 'contado' | 'agotado';

type ConStock = Pick<Product, 'stock' | 'stockDesde' | 'stockContadoAt'>;

// el número de stock solo vale desde que el producto se contó o entró por una factura
export const estadoStock = (p: ConStock): EstadoProducto =>
  !p.stockDesde ? 'sin_contar' : p.stock <= 0 ? 'agotado' : p.stockContadoAt ? 'contado' : 'por_verificar';

export const textoStock = (p: ConStock) => (p.stockDesde ? `Stock: ${p.stock.toLocaleString('es-AR')}` : 'Stock sin contar');

export interface Cantidad {
  modo: 'unidades' | 'bultos';
  unidades: string;
  bultos: string;
  porBulto: string;
  sueltas: string;
}

export const cantidadVacia = (porBulto?: number | null): Cantidad => ({
  modo: 'unidades',
  unidades: '',
  bultos: '',
  porBulto: porBulto ? String(porBulto) : '',
  sueltas: '',
});

const MAXIMO = 100000;
const entero = (s: string) => (/^\d+$/.test(s.trim()) ? parseInt(s, 10) : null);

// total en unidades; error = qué falta corregir (null con total null = todavía no se cargó nada)
export const leerCantidad = (c: Cantidad): { total: number | null; error: string | null } => {
  const mal = (error: string | null) => ({ total: null, error });
  let total: number;
  if (c.modo === 'unidades') {
    if (!c.unidades.trim()) return mal(null);
    const n = entero(c.unidades);
    if (n === null) return mal('Poné un número entero, sin comas ni puntos.');
    total = n;
  } else {
    if (!c.bultos.trim() && !c.sueltas.trim()) return mal(null);
    const bultos = c.bultos.trim() ? entero(c.bultos) : 0;
    const sueltas = c.sueltas.trim() ? entero(c.sueltas) : 0;
    if (bultos === null || sueltas === null) return mal('Poné números enteros, sin comas ni puntos.');
    const porBulto = entero(c.porBulto);
    if (bultos > 0 && !porBulto) return mal('Falta cuántas unidades trae cada bulto.');
    total = bultos * (porBulto ?? 0) + sueltas;
  }
  // el lector "tipea" en el campo que tenga el foco: un código de barras no es una cantidad
  if (total > MAXIMO) return mal('Es un número demasiado grande. ¿Se escaneó un código de barras en la cantidad?');
  return { total, error: null };
};
