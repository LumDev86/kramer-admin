// "Volver a donde empezó el flujo": el link que abre una pantalla le pasa ?volver=<ruta> (ej.
// desde Ventas, "Cargar pedido" abre el pedido nuevo con ?volver=/ventas) y el botón de volver de
// esa pantalla va ahí en vez de a su destino fijo. Sin ?volver=, cada pantalla usa el de siempre.

// solo rutas de este mismo admin: nada de otro sitio ni "//otro-host"
export const volverValido = (v?: string | null): string | null =>
  v && v.startsWith('/') && !v.startsWith('//') ? v : null;

export const conVolver = (href: string, volver?: string | null): string => {
  const v = volverValido(volver);
  if (!v) return href;
  return `${href}${href.includes('?') ? '&' : '?'}volver=${encodeURIComponent(v)}`;
};

const etiquetaVolver = (v: string): string => {
  const ruta = v.split('?')[0];
  if (ruta === '/ventas') return 'Ventas';
  if (ruta === '/distribuidoras/calendario') return 'Calendario de entregas';
  if (ruta === '/distribuidoras/faltantes') return 'Faltantes';
  if (/^\/distribuidoras\/[^/]+$/.test(ruta) && v.includes('tab=faltantes')) return 'Faltantes';
  if (/^\/distribuidoras\/[^/]+\/pedidos\/[^/]+$/.test(ruta)) return 'Pedido';
  if (/^\/distribuidoras\/[^/]+$/.test(ruta)) return 'Distribuidora';
  if (ruta === '/distribuidoras') return 'Distribuidoras';
  return 'Volver';
};

// el botón de volver de una pantalla: a ?volver= si vino, si no al de siempre
export const volverA = (volver: string | null | undefined, porDefecto: { href: string; label: string }) => {
  const v = volverValido(volver);
  return v ? { href: v, label: etiquetaVolver(v) } : porDefecto;
};
