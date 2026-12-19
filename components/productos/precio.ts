// Costo, precio y ganancia están atados por precio = costo * (1 + ganancia/100). Estas cuentas las
// usan tanto el listado (edición en la fila) como el formulario, para que den siempre lo mismo.

// mismo redondeo que usaba el panel antes (toFixed), para que los precios den al centavo igual que siempre
export const redondear = (n: number) => parseFloat(n.toFixed(2));

// null si no hay costo cargado: sin costo no hay ganancia que mostrar
export function gananciaPct(costo: number | null, precio: number): number | null {
  if (!costo || costo <= 0 || isNaN(precio)) return null;
  return ((precio - costo) / costo) * 100;
}

export const precioConGanancia = (costo: number, pct: number) => redondear(costo * (1 + pct / 100));

// cambia el costo conservando el % de ganancia que ya tenía el producto
export const precioManteniendoMargen = (costoAnterior: number, precioAnterior: number, costoNuevo: number) =>
  redondear(costoNuevo * (1 + (precioAnterior - costoAnterior) / costoAnterior));

// 34 / 34.5 (sin ceros de más) - sirve como texto y como valor de un input numérico
export const pctValor = (pct: number) => String(Number(pct.toFixed(1)));

// en PedidosYa se publica a precio del local + 40%, que es lo que se queda PedidosYa. El server
// usa el mismo número (shared/utils/pedidosYa.ts): si cambia, cambiarlo en los dos
export const PEDIDOSYA_RECARGO = 40;

export const precioPeyaAutomatico = (precio: number) => redondear(precio * (1 + PEDIDOSYA_RECARGO / 100));

// el corregido a mano si tiene; si no, el automático
export const precioPeya = (p: { price: string; pricePeya?: string | null }) =>
  p.pricePeya ? Number(p.pricePeya) : precioPeyaAutomatico(Number(p.price));

// de lo vendido por PedidosYa, la parte que se queda PedidosYa
export const comisionPeya = (total: number) => total - total / (1 + PEDIDOSYA_RECARGO / 100);
