// lo nuevo del panel, contado para quien lo usa: lo muestra la campanita del menú. Para avisar algo,
// agregarlo ARRIBA de todo con un id nuevo; los ya leídos se guardan en cada navegador
export interface Novedad {
  id: string;
  fecha: string; // YYYY-MM-DD
  titulo: string;
  texto: string;
  pasos: string[];
  link: { href: string; label: string };
}

export const NOVEDADES: Novedad[] = [
  {
    id: '2026-12-21-eliminar-facturas',
    fecha: '2026-12-21',
    titulo: 'Ya podés eliminar facturas de las distribuidoras',
    texto: 'Sirve para una factura repetida o mal cargada.',
    pasos: [
      'Entrá a la distribuidora y abrí la factura. Abajo de todo está “Eliminar factura”. En la computadora también está el tachito en la lista.',
      'Se descuenta el stock que había sumado y el costo vuelve al de la compra anterior.',
      'Los precios de venta y las ventas ya hechas no cambian. No se puede deshacer.',
    ],
    link: { href: '/distribuidoras', label: 'Ir a Distribuidoras' },
  },
  {
    id: '2026-12-21-aviso-costo-bulto',
    fecha: '2026-12-21',
    titulo: 'Aviso cuando el costo es del cartón o bulto entero',
    texto: 'Si en una factura el costo es mayor que el precio de venta, el panel te avisa antes de confirmar.',
    pasos: [
      'En una factura escaneada, el producto aparece con un recuadro naranja.',
      'Escribí cuántas unidades trae el cartón (por ejemplo, 10) y tocá “Pasar a unidad”: se corrigen la cantidad y el costo.',
      'Revisalo siempre con los cigarrillos: la boleta trae el precio del cartón y no lo aclara.',
    ],
    link: { href: '/distribuidoras', label: 'Ir a Distribuidoras' },
  },
];

const KEY = 'kramer_novedades_leidas';

export const getLeidas = (): string[] => {
  if (typeof window === 'undefined') return [];
  try {
    const guardadas = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(guardadas) ? guardadas : [];
  } catch {
    return [];
  }
};

export const marcarTodasLeidas = (): string[] => {
  const ids = NOVEDADES.map((n) => n.id);
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // sin lugar o bloqueado: vuelve a avisar la próxima vez, no rompe nada
  }
  return ids;
};
