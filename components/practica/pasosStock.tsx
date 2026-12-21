import type { ReactNode } from 'react';
import { GOLDEN, MICHELOB, STOUT, type Practica } from '@/lib/practica/api';

export interface Paso {
  id: string;
  // título de la parte; los pasos siguientes lo heredan hasta que aparezca otro
  parte?: string;
  texto: ReactNode;
  // en celular no hay teclas F: texto propio cuando cambia
  textoCelular?: ReactNode;
  // sección donde se hace el paso: si la persona se fue a otra, el cartel la trae de vuelta
  en?: string;
  // qué resaltar en la pantalla
  marcar?: () => Element | null | undefined;
  // cuándo está hecho; sin esto es un paso para mirar, con botón "Siguiente"
  hecho?: (p: Practica) => boolean;
  // si cerró la ventana sin terminar, vuelve al paso que la abre
  volverA?: string;
}

const visible = (e: Element) => e.getClientRects().length > 0;
const primero = (selector: string) => [...document.querySelectorAll(selector)].find(visible);
const conTexto = (selector: string, texto: string) =>
  [...document.querySelectorAll(selector)].find((e) => visible(e) && e.textContent!.includes(texto));

const dialogo = () => primero('[role=dialog]');
const hayDialogo = (texto: string) => !!dialogo()?.textContent!.includes(texto);
const buscadorAbierto = () => primero('input[placeholder^="Buscar producto por nombre"]');
const cantidad = () => primero('#st-unidades');
const fila = (texto: string) => conTexto('main ul li button', texto);
const buscadorStock = () => primero('input[aria-label^="Escanear o buscar"]');
const ruta = () => window.location.pathname;

// link del menú; en celular las secciones que no están en la barra de abajo se abren desde "Más"
export const linkA = (href: string) => primero(`aside a[href="${href}"], nav a[href="${href}"]`) ?? conTexto('nav button', 'Más');

const producto = (p: Practica, id: string) => p.productos.find((x) => x.id === id)!;
const enTicket = (p: Practica) => p.ventas.some((v) => v.status === 'OPEN' && v.items.some((i) => i.productId === STOUT));
const movio = (p: Practica, tipo: string) => !!p.movimientos[STOUT]?.some((m) => m.tipo === tipo);
const facturaConGolden = (p: Practica) => p.facturas.find((f) => f.status === 'PENDING_REVIEW' && f.items.some((i) => i.productId === GOLDEN));

export const PASOS: Paso[] = [
  {
    id: 'stock', parte: 'Contar un producto',
    texto: <>Vamos a decirle al sistema cuántas unidades hay de una cerveza. En el local, acá escaneás el código. Para practicar, escribí <b>quilmes</b> en el buscador.</>,
    en: '/stock', marcar: buscadorStock,
    hecho: () => ruta() === '/stock' && document.querySelectorAll('main ul li').length === 1 && !!fila('QUILMES STOUT'),
  },
  {
    id: 'abrir', en: '/stock', marcar: () => fila('QUILMES STOUT') ?? buscadorStock(),
    texto: <>Dice <b>&quot;Sin contar&quot;</b>: el sistema todavía no sabe cuántas hay. <b>Tocala.</b></>,
    hecho: () => hayDialogo('QUILMES STOUT'),
  },
  {
    id: 'contar', en: '/stock', marcar: cantidad, volverA: 'abrir',
    texto: <>Poné <b>10</b> en &quot;Unidades que hay&quot; y apretá <b>Enter</b>.</>,
    textoCelular: <>Poné <b>10</b> en &quot;Unidades que hay&quot; y tocá <b>Guardar stock</b>.</>,
    hecho: (p) => !!producto(p, STOUT).stockContadoAt,
  },
  {
    id: 'contado', en: '/stock', marcar: () => fila('QUILMES STOUT'),
    texto: <>¡Listo! Ahora dice <b>&quot;Contado&quot;</b> y muestra cuántas hay. Desde acá el sistema las sigue solo.</>,
  },
  {
    id: 'ventas', parte: 'Vender', marcar: () => linkA('/ventas'),
    texto: <>Vamos a vender una. Entrá a <b>Ventas</b>.</>,
    hecho: () => ruta() === '/ventas',
  },
  {
    id: 'buscar', en: '/ventas', marcar: () => buscadorAbierto() ?? conTexto('main button', 'Buscar'),
    texto: <>Tocá <b>Buscar</b> (o F10), escribí <b>quilmes</b>, esperá que aparezca y apretá <b>Enter</b>.</>,
    textoCelular: <>Tocá <b>Buscar</b>, escribí <b>quilmes</b> y tocala en la lista.</>,
    hecho: enTicket,
  },
  {
    id: 'cobrar', en: '/ventas', marcar: () => primero('section[aria-label=Cobro] > button:last-of-type'),
    texto: <>Ya está en el ticket. Cobrala en efectivo con <b>F2</b> (o con el botón verde).</>,
    textoCelular: <>Ya está en el ticket. Tocá el botón verde para <b>cobrar</b>.</>,
    hecho: (p) => movio(p, 'VENTA'),
  },
  {
    id: 'otra', parte: 'Consumo interno', en: '/ventas', marcar: () => buscadorAbierto() ?? conTexto('main button', 'Buscar'),
    texto: <>¡Cobrada! Ahora una que se consume en el negocio. Buscá <b>quilmes</b> otra vez y agregala.</>,
    hecho: (p) => enTicket(p) || movio(p, 'CONSUMO'),
  },
  {
    id: 'consumo', en: '/ventas',
    marcar: () => conTexto('section[aria-label=Cobro] button', 'Registrar consumo') ?? conTexto('section[aria-label=Cobro] button', 'Consumo interno'),
    texto: <>Apretá <b>F4</b> para elegir consumo interno, y <b>F4 otra vez</b> para registrarlo. No suma a las ventas ni a la caja.</>,
    textoCelular: <>Tocá <b>Consumo interno</b> y después el botón verde. No suma a las ventas ni a la caja.</>,
    hecho: (p) => movio(p, 'CONSUMO'),
  },
  {
    id: 'volver-stock', parte: 'Ver los movimientos', marcar: () => linkA('/stock'),
    texto: <>Veamos cómo quedó. Volvé a <b>Stock</b>.</>,
    hecho: () => ruta() === '/stock',
  },
  {
    id: 'ver', en: '/stock', marcar: () => fila('QUILMES STOUT'),
    texto: <>Tocá la <b>Quilmes Stout</b>.</>,
    hecho: () => hayDialogo('QUILMES STOUT'),
  },
  {
    id: 'movimientos', en: '/stock', marcar: () => primero('[role=dialog] section'),
    texto: <>Se descontaron la venta y el consumo, y quedó anotado <b>cada movimiento</b>. Cuando lo hayas mirado, tocá Siguiente.</>,
  },
  {
    id: 'distribuidoras', parte: 'Llega mercadería', marcar: () => primero('[role=dialog] [aria-label=Cerrar]') ?? linkA('/distribuidoras'),
    texto: <>Ahora llega un pedido. Cerrá la ventana y entrá a <b>Distribuidoras</b>.</>,
    hecho: () => ruta().startsWith('/distribuidoras'),
  },
  {
    id: 'distribuidora', en: '/distribuidoras', marcar: () => conTexto('main a', 'Distribuidora de ejemplo'),
    texto: <>Tocá <b>Distribuidora de ejemplo</b>.</>,
    hecho: () => /^\/distribuidoras\/practica-/.test(ruta()),
  },
  {
    id: 'compra', en: '/distribuidoras/', marcar: () => conTexto('[role=menuitem]', 'Cargar factura a mano') ?? conTexto('main button', 'Nueva compra'),
    texto: <>Tocá <b>Nueva compra</b> y después <b>Cargar factura a mano</b>. En el local también podés sacarle una foto.</>,
    hecho: () => ruta().includes('/facturas/'),
  },
  {
    id: 'agregar', en: '/distribuidoras/', marcar: () => buscadorAbierto() ?? conTexto('main button', 'Buscar'),
    texto: <>Tocá <b>Buscar</b>, escribí <b>imperial</b> y elegila.</>,
    hecho: (p) => !!facturaConGolden(p) || !!producto(p, GOLDEN).stockDesde,
  },
  {
    id: 'doce', en: '/distribuidoras/', marcar: () => primero('input[aria-label^="Cantidad de IMPERIAL"]'),
    texto: <>Llegaron 12. En <b>Cant.</b> borrá el 1, poné <b>12</b> y apretá <b>Enter</b>.</>,
    textoCelular: <>Llegaron 12. En <b>Cant.</b> borrá el 1, poné <b>12</b> y tocá afuera del casillero.</>,
    hecho: (p) => facturaConGolden(p)?.items.some((i) => i.productId === GOLDEN && i.cantidad === 12) ?? !!producto(p, GOLDEN).stockDesde,
  },
  {
    id: 'confirmar', en: '/distribuidoras/', marcar: () => conTexto('main button', 'Confirmar factura'),
    texto: <>Tocá <b>Confirmar factura</b>.</>,
    hecho: (p) => !!producto(p, GOLDEN).stockDesde,
  },
  {
    id: 'stock-verificar', parte: 'Verificar lo que entró', marcar: () => linkA('/stock'),
    texto: <>La factura ya sumó las 12 sola. Entrá a <b>Stock</b>.</>,
    hecho: () => ruta() === '/stock',
  },
  {
    id: 'filtro', en: '/stock', marcar: () => conTexto('[role=tab]', 'Por verificar'),
    texto: <>Tocá el filtro <b>Por verificar</b>.</>,
    hecho: () => !!primero('[role=tab][aria-selected=true]')?.textContent!.startsWith('Por verificar'),
  },
  {
    id: 'golden', en: '/stock', marcar: () => fila('IMPERIAL GOLDEN'),
    texto: <>Está acá porque puede haber quedado alguna <b>de antes</b> en la góndola. Tocá la <b>Imperial Golden</b>.</>,
    hecho: () => hayDialogo('IMPERIAL GOLDEN'),
  },
  {
    id: 'quince', en: '/stock', marcar: cantidad, volverA: 'golden',
    texto: <>Supongamos que había 3 de antes: son 15 en total. Poné <b>15</b> y guardalo.</>,
    hecho: (p) => !!producto(p, GOLDEN).stockContadoAt,
  },
  {
    id: 'productos', parte: 'Reactivar un producto', marcar: () => linkA('/productos'),
    texto: <>¡Bien! Lo último: volver a activar algo que se había terminado. Entrá a <b>Productos</b>.</>,
    hecho: () => ruta() === '/productos',
  },
  {
    id: 'desactivados', en: '/productos', marcar: () => conTexto('main button', 'Desactivados'),
    texto: <>Tocá <b>Desactivados</b>.</>,
    hecho: () => conTexto('main button', 'Desactivados')?.getAttribute('aria-pressed') === 'true',
  },
  {
    id: 'prender', en: '/productos', marcar: () => primero('[role=switch][aria-label*="MICHELOB"]'),
    texto: <>Prendé el interruptor de la <b>Michelob</b>.</>,
    hecho: (p) => hayDialogo('MICHELOB') || producto(p, MICHELOB).isActive,
  },
  {
    id: 'seis', en: '/productos', marcar: cantidad, volverA: 'prender',
    texto: <>Te pregunta cuántas hay. Poné <b>6</b> y tocá <b>Activar con stock</b>. Si la mercadería la vas a cargar con una factura, va <b>sin cantidad</b>.</>,
    hecho: (p) => producto(p, MICHELOB).isActive,
  },
  {
    id: 'fin', parte: 'Terminaste',
    texto: <>¡Eso es todo! Ya usaste el control de stock completo. <b>¿Te quedó alguna pregunta o cambiarías algo?</b> Escribilo acá abajo.</>,
  },
];

export const PARTES = PASOS.filter((x) => x.parte).length - 1; // sin contar "Terminaste"

export const parteDe = (n: number) => {
  const hasta = PASOS.slice(0, n + 1).filter((x) => x.parte);
  return { numero: hasta.length, titulo: hasta[hasta.length - 1].parte! };
};

export const hayVentana = () => !!dialogo();
