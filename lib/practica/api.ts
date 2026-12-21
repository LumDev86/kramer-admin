import type {
  CalendarioEntregas, Category, CurrentCashSession, DistribuidorConFacturas, Factura, FacturaItem,
  PaginatedResponse, PaymentMethod, Product, ProductoDistribuidor, Sale, SaleItem, StockMovimiento, StockMovimientoTipo,
} from '@/lib/api';
import { guardarCrudo, leerCrudo } from './estado';

// Imitación mínima de la API para el modo práctica: lo que usan Stock, Productos, Ventas y las
// facturas a mano, con las mismas reglas de stock que el server (server/src/modules/stock).

export interface Practica {
  desde: number;
  paso: number;
  productos: Product[];
  movimientos: Record<string, StockMovimiento[]>;
  ventas: Sale[];
  facturas: Factura[];
}

export const DISTRIBUIDORA = 'practica-distribuidora';
export const STOUT = 'practica-stout';
export const GOLDEN = 'practica-golden';
export const MICHELOB = 'practica-michelob';

const ahora = () => new Date().toISOString();
let ultimo = 0;
const nuevoId = () => `practica-${Date.now()}-${ultimo++}`;

const CATEGORIA: Category = {
  id: 'practica-cervezas', name: 'CERVEZAS', imageUrl: null, parentId: null, parent: null, children: [], createdAt: '2026-01-01T00:00:00.000Z',
};

const FOTOS = 'https://res.cloudinary.com/dskitx9qa/image/upload';
const producto = (id: string, title: string, price: number, cost: number, barcode: string, foto: string, isActive = true): Product => ({
  id, title, description: title, price: String(price), cost: String(cost), barcode, isActive,
  imageUrl: `${FOTOS}/${foto}`, stock: 0, stockDesde: null, stockContadoAt: null, unidadesPorBulto: null,
  quantity: 473, unit: 'cc', categoryId: CATEGORIA.id, category: CATEGORIA, createdAt: '2026-01-01T00:00:00.000Z',
});

const inicial = (): Practica => ({
  desde: Date.now(),
  paso: 0,
  productos: [
    producto(STOUT, 'QUILMES STOUT 473CC', 2500, 1500, '7792798001316', 'v1792451513/tienda-kramer/hfpkuvkzxfbn4721cgmd.webp'),
    producto(GOLDEN, 'IMPERIAL GOLDEN 473CC', 2800, 1800, '7793147571689', 'v1796853312/tienda-kramer/qtjmd727xfaihwww9yos.jpg'),
    producto(MICHELOB, 'CERVEZA MICHELOB 473CC', 2600, 1600, '7792798014019', 'v1790033372/tienda-kramer/wonvwrhruxmygp2fcodd.jpg', false),
    producto('practica-heineken', 'HEINEKEN 473CC', 4200, 2800, '7793147009199', 'v1790474199/tienda-kramer/ywfnh1ulnimctejeo4ye.jpg'),
    producto('practica-miller', 'MILLER 473CC', 2500, 1500, '7793147573386', 'v1789176608/tienda-kramer/c7j3lifmibiwngjssmdx.jpg'),
    producto('practica-brahma', 'BRAHMA 710', 3600, 2400, '7792798015061', 'v1791226089/tienda-kramer/pzey0uewsxphoqngzliu.jpg'),
  ],
  movimientos: {},
  ventas: [],
  facturas: [],
});

export const leerPractica = (): Practica => {
  const crudo = leerCrudo();
  if (crudo) return JSON.parse(crudo) as Practica;
  const nueva = inicial();
  guardarPractica(nueva);
  return nueva;
};
export const guardarPractica = (p: Practica) => guardarCrudo(JSON.stringify(p));

// ---- stock ----

const mover = (p: Practica, productId: string | null, cantidad: number, tipo: StockMovimientoTipo) => {
  const prod = p.productos.find((x) => x.id === productId);
  if (!prod?.stockDesde || !cantidad) return;
  prod.stock += cantidad;
  anotar(p, prod, cantidad, tipo);
};

const anotar = (p: Practica, prod: Product, cantidad: number, tipo: StockMovimientoTipo) => {
  (p.movimientos[prod.id] ??= []).unshift({ id: nuevoId(), tipo, cantidad, stockResultante: prod.stock, createdAt: ahora() });
};

const comprar = (p: Practica, productId: string | null, cantidad: number) => {
  const prod = p.productos.find((x) => x.id === productId);
  if (!prod) return;
  const inicio = !prod.stockDesde;
  if (inicio) Object.assign(prod, { stock: 0, stockDesde: ahora(), stockContadoAt: null });
  mover(p, prod.id, cantidad, inicio ? 'INICIO_FACTURA' : 'COMPRA');
};

// ---- armado de respuestas ----

const buscar = <T extends { id: string }>(lista: T[], id: string, que: string): T => {
  const x = lista.find((i) => i.id === id);
  if (!x) throw new Error(`${que} no está en los datos de práctica`);
  return x;
};

const paginar = <T,>(lista: T[], q: URLSearchParams): PaginatedResponse<T> => {
  const page = Number(q.get('page')) || 1;
  const limit = Number(q.get('limit')) || 10;
  return {
    data: lista.slice((page - 1) * limit, page * limit),
    meta: { total: lista.length, page, limit, totalPages: Math.ceil(lista.length / limit) },
  };
};

const filtrar = (p: Practica, q: URLSearchParams) => {
  const texto = (q.get('search') ?? '').toLowerCase();
  const activo = q.get('isActive');
  return p.productos.filter(
    (x) => (!texto || x.title.toLowerCase().includes(texto) || x.barcode === texto) && (activo === null || String(x.isActive) === activo)
  );
};

const totalizar = (doc: { total: string; items: { subtotal: string }[] }) => {
  doc.total = String(doc.items.reduce((s, i) => s + Number(i.subtotal), 0));
};

// la línea de la factura muestra el producto como está ahora (precio, activo)
const conProductos = (p: Practica, f: Factura): Factura => ({
  ...f,
  items: f.items.map((i) => ({ ...i, product: p.productos.find((x) => x.id === i.productId) ?? null })),
});

const distribuidora = (p: Practica): DistribuidorConFacturas => ({
  id: DISTRIBUIDORA, nombre: 'Distribuidora de ejemplo', telefono: null, notas: null, ivaDiscriminado: false, diasEntrega: [],
  totalGastado: p.facturas.filter((f) => f.status === 'CONFIRMED').reduce((s, f) => s + Number(f.total), 0),
  createdAt: '2026-01-01T00:00:00.000Z',
  facturas: p.facturas.map((f) => conProductos(p, f)),
});

const caja = (p: Practica): CurrentCashSession => {
  const pagas = p.ventas.filter((v) => v.status === 'PAID');
  const suma = (m?: PaymentMethod) => pagas.filter((v) => !m || v.paymentMethod === m).reduce((s, v) => s + Number(v.total), 0);
  return {
    id: 'practica-caja', status: 'OPEN', openingAmount: '10000', closingAmount: null, expectedAmount: null, difference: null, userId: 'practica',
    openedAt: new Date(p.desde).toISOString(), closedAt: null,
    porCanal: { local: suma() - suma('PEDIDOSYA'), app: 0, peya: suma('PEDIDOSYA') },
    salesTotal: suma(), salesCash: suma('CASH'), salesTransfer: suma('TRANSFER'), salesCredit: suma('CREDIT'), salesCount: pagas.length,
  };
};

const NO_DISPONIBLE = 'Esto no está disponible en el modo práctica';

// lo único que sigue yendo al server: la sesión, los comentarios del recorrido y los avisos del
// menú (un pedido nuevo tiene que sonar aunque alguien esté practicando). Siempre lecturas, salvo
// el comentario.
const esReal = (metodo: string, ruta: string, q: URLSearchParams) =>
  ruta === '/comentarios-guia' ||
  ruta === '/auth/login' ||
  (metodo === 'GET' &&
    (ruta === '/auth/me' || ruta === '/pedidos' || ruta === '/sugerencias' || ruta === '/feriados' || (ruta === '/clientes' && q.has('resetPendiente'))));

// undefined = que lo atienda el server de verdad
export async function responderPractica(path: string, options: RequestInit): Promise<{ data: unknown } | undefined> {
  const [ruta, qs = ''] = path.split('?');
  const q = new URLSearchParams(qs);
  const metodo = options.method ?? 'GET';
  if (esReal(metodo, ruta, q)) return undefined;

  const p = leerPractica();
  const data = atender(p, metodo, ruta, q, options.body);
  if (metodo !== 'GET') guardarPractica(p);
  // un respiro, para que se vea igual que cuando responde el server
  await new Promise((r) => setTimeout(r, 120));
  return { data: structuredClone(data) };
}

function atender(p: Practica, metodo: string, ruta: string, q: URLSearchParams, cuerpo: BodyInit | null | undefined): unknown {
  const partes = ruta.split('/').filter(Boolean);
  const [recurso, id, sub, subId] = partes;
  const form = cuerpo instanceof FormData ? cuerpo : null;
  const json = (typeof cuerpo === 'string' ? JSON.parse(cuerpo) : {}) as Record<string, unknown>;
  const es = (m: string, largo: number, accion?: string) => metodo === m && partes.length === largo && (accion === undefined || sub === accion);

  switch (recurso) {
    case 'categories':
      if (es('GET', 1)) return paginar([CATEGORIA], q);
      break;

    case 'stock': {
      if (es('GET', 1)) {
        const base = filtrar(p, q);
        const grupos = {
          todos: base,
          sin_contar: base.filter((x) => !x.stockDesde),
          por_verificar: base.filter((x) => x.stockDesde && !x.stockContadoAt),
          contados: base.filter((x) => x.stockContadoAt),
          agotados: base.filter((x) => x.stockDesde && x.stock <= 0),
        };
        const lista = grupos[(q.get('estado') ?? 'todos') as keyof typeof grupos] ?? base;
        const resumen = Object.fromEntries(Object.entries(grupos).map(([k, v]) => [k, v.length]));
        const ordenada = [...lista].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.title.localeCompare(b.title));
        return { ...paginar(ordenada, q), resumen };
      }
      if (es('GET', 3, 'movimientos')) return p.movimientos[id] ?? [];
      if (es('POST', 3, 'contar')) {
        const prod = buscar(p.productos, id, 'Ese producto');
        const cantidad = Number(json.cantidad);
        const diferencia = prod.stockDesde ? cantidad - prod.stock : cantidad;
        Object.assign(prod, { stock: cantidad, stockDesde: prod.stockDesde ?? ahora(), stockContadoAt: ahora() });
        if (json.unidadesPorBulto) prod.unidadesPorBulto = Number(json.unidadesPorBulto);
        if (json.activar) prod.isActive = true;
        anotar(p, prod, diferencia, 'CONTEO');
        return prod;
      }
      break;
    }

    case 'products': {
      if (es('GET', 1)) return paginar(filtrar(p, q), q);
      if (metodo === 'GET' && id === 'barcode') {
        const prod = p.productos.find((x) => x.barcode === decodeURIComponent(sub));
        if (!prod) throw new Error('Producto no encontrado');
        return prod;
      }
      if (es('GET', 2)) return buscar(p.productos, id, 'Ese producto');
      if (es('PATCH', 3, 'toggle-active')) {
        const prod = buscar(p.productos, id, 'Ese producto');
        prod.isActive = !prod.isActive;
        return prod;
      }
      if (es('PUT', 2) && form) {
        const prod = buscar(p.productos, id, 'Ese producto');
        if (form.has('isActive')) prod.isActive = form.get('isActive') === 'true';
        if (form.get('price')) prod.price = String(form.get('price'));
        if (form.has('cost')) prod.cost = String(form.get('cost')) || null;
        return prod;
      }
      break;
    }

    case 'sales': {
      if (es('GET', 2) && id === 'open') return p.ventas.filter((v) => v.status === 'OPEN');
      if (metodo === 'GET' && (id === 'by-date' || id === 'session')) {
        return p.ventas.filter((v) => v.status !== 'OPEN').map((v) => ({ ...v, cliente: null })).reverse();
      }
      if (es('POST', 1)) {
        const venta: Sale = {
          id: nuevoId(), status: 'OPEN', channel: 'POS', paymentMethod: null, total: '0', paidAmount: null, changeAmount: null, userId: 'practica',
          cashSessionId: 'practica-caja', clienteId: null, items: [], openedAt: ahora(), paidAt: null, cancelledAt: null,
        };
        p.ventas.push(venta);
        return venta;
      }
      if (metodo === 'GET') break;
      const venta = buscar(p.ventas, id, 'Ese ticket');
      const cerrada = venta.status === 'PAID' || venta.status === 'CONSUMO';
      if (es('POST', 3, 'items')) {
        const prod = p.productos.find((x) => x.id === json.productId);
        const cantidad = Number(json.quantity ?? 1);
        const ya = prod && venta.items.find((i) => i.productId === prod.id);
        if (ya) {
          ya.quantity += cantidad;
          ya.subtotal = String(ya.quantity * Number(ya.unitPrice));
        } else {
          const precio = Number(json.unitPrice ?? prod?.price ?? 0);
          const item: SaleItem = {
            id: nuevoId(), saleId: venta.id, productId: prod?.id ?? null, product: prod ? { isActive: prod.isActive } : null,
            name: String(json.name ?? prod?.title ?? ''), unitPrice: String(precio), quantity: cantidad, subtotal: String(precio * cantidad), createdAt: ahora(),
          };
          venta.items.push(item);
        }
        totalizar(venta);
        return venta;
      }
      if (sub === 'items' && subId) {
        const item = buscar(venta.items, subId, 'Ese renglón');
        if (metodo === 'DELETE') {
          if (cerrada) mover(p, item.productId, item.quantity, 'DEVOLUCION');
          venta.items = venta.items.filter((i) => i !== item);
        } else {
          item.quantity = Number(json.quantity ?? item.quantity);
          item.subtotal = String(item.quantity * Number(item.unitPrice));
        }
        totalizar(venta);
        return venta;
      }
      if (es('POST', 3, 'pay') || es('POST', 3, 'consumo-interno')) {
        const consumo = sub === 'consumo-interno';
        venta.status = consumo ? 'CONSUMO' : 'PAID';
        venta.paidAt = ahora();
        if (!consumo) {
          venta.paymentMethod = json.paymentMethod as PaymentMethod;
          venta.paidAmount = String(json.paidAmount ?? venta.total);
          venta.changeAmount = String(Number(venta.paidAmount) - Number(venta.total));
          if (venta.paymentMethod === 'PEDIDOSYA') venta.channel = 'PEDIDOSYA';
        }
        for (const i of venta.items) mover(p, i.productId, -i.quantity, consumo ? 'CONSUMO' : 'VENTA');
        return venta;
      }
      if (es('POST', 3, 'cancel')) {
        if (cerrada) for (const i of venta.items) mover(p, i.productId, i.quantity, 'DEVOLUCION');
        venta.status = 'CANCELLED';
        venta.cancelledAt = ahora();
        return venta;
      }
      break;
    }

    case 'cash-sessions':
      if (es('GET', 2) && id === 'current') return caja(p);
      break;

    case 'clientes':
      if (es('GET', 1)) return paginar([], q);
      break;

    case 'faltantes':
      if (es('GET', 1)) return [];
      break;

    case 'pedidos-distribuidor':
      if (es('GET', 1)) return paginar([], q);
      if (es('GET', 2) && id === 'calendario') return calendarioVacio(q.get('desde')!, q.get('hasta')!);
      break;

    case 'distribuidores': {
      if (es('GET', 1)) return [distribuidora(p)];
      if (es('GET', 2)) return distribuidora(p);
      if (es('GET', 3, 'productos')) {
        const ids = new Set(p.facturas.filter((f) => f.status === 'CONFIRMED').flatMap((f) => f.items.map((i) => i.productId)));
        return p.productos.filter((x) => ids.has(x.id)) satisfies ProductoDistribuidor[];
      }
      if (metodo === 'POST' && sub === 'facturas' && subId === 'manual') {
        const factura: Factura = {
          id: nuevoId(), distribuidorId: DISTRIBUIDORA, imageUrl: null, status: 'PENDING_REVIEW', total: '0', extractionError: null, items: [],
          createdAt: ahora(), confirmedAt: null, cancelledAt: null, revisadaPeyaAt: null,
        };
        p.facturas.unshift(factura);
        return factura;
      }
      break;
    }

    case 'facturas': {
      const factura = buscar(p.facturas, id, 'Esa factura');
      if (es('GET', 2)) return conProductos(p, factura);
      if (es('GET', 3, 'suggestions')) return {};
      if (es('POST', 3, 'items')) {
        const cantidad = Number(json.cantidad ?? 1);
        const item: FacturaItem = {
          id: nuevoId(), facturaId: factura.id, productId: (json.productId as string) ?? null, product: null,
          nombreDetectado: String(json.nombreDetectado ?? ''), codigoDetectado: null, codigoArticuloDetectado: null, cantidad,
          precioUnitario: String(json.precioUnitario ?? 0), medidaDetectada: null, medidaUnidadDetectada: null,
          unidadesPorBultoDetectada: null, alicuotaIvaDetectada: null, subtotal: String(cantidad * Number(json.precioUnitario ?? 0)), createdAt: ahora(),
        };
        factura.items.push(item);
        if (factura.status === 'CONFIRMED') comprar(p, item.productId, cantidad);
      } else if (sub === 'items' && subId && partes.length === 4) {
        const item = buscar(factura.items, subId, 'Ese renglón');
        if (metodo === 'DELETE') factura.items = factura.items.filter((i) => i !== item);
        else {
          const antes = item.cantidad;
          item.cantidad = Number(json.cantidad ?? item.cantidad);
          item.precioUnitario = String(json.precioUnitario ?? item.precioUnitario);
          if ('unidadesPorBulto' in json) item.unidadesPorBultoDetectada = Number(json.unidadesPorBulto) || null;
          item.subtotal = String(item.cantidad * Number(item.precioUnitario));
          if (factura.status === 'CONFIRMED') mover(p, item.productId, item.cantidad - antes, 'CORRECCION_FACTURA');
        }
      } else if (es('POST', 3, 'confirm')) {
        for (const i of factura.items) {
          comprar(p, i.productId, i.cantidad);
          const prod = p.productos.find((x) => x.id === i.productId);
          if (prod) prod.cost = i.precioUnitario;
        }
        Object.assign(factura, { status: 'CONFIRMED', confirmedAt: ahora() });
      } else if (es('POST', 3, 'cancel')) {
        Object.assign(factura, { status: 'CANCELLED', cancelledAt: ahora() });
      } else break;
      totalizar(factura);
      return conProductos(p, factura);
    }
  }
  throw new Error(NO_DISPONIBLE);
}

const calendarioVacio = (desde: string, hasta: string): CalendarioEntregas => {
  const dias: CalendarioEntregas['dias'] = [];
  for (const d = new Date(`${desde}T00:00:00Z`); d <= new Date(`${hasta}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    dias.push({ fecha: d.toISOString().slice(0, 10), pedidos: [], hechos: [], habituales: [], notas: [] });
  }
  return { dias, atrasados: [] };
};
