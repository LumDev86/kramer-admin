// Modo práctica: el panel funciona igual, pero con productos y ventas de ejemplo que viven en esta
// pestaña (sessionStorage). Nada llega al server: lib/api.ts le pasa los pedidos a ./api.ts.

const CLAVE = 'kramer_practica';
const AVISO = 'kramer_aviso_stock';
// si alguien deja la pestaña abierta, que no siga en práctica (y crea que está vendiendo de verdad)
const DURACION_MS = 2 * 60 * 60 * 1000;

export const enPractica = (): boolean => typeof window !== 'undefined' && sessionStorage.getItem(CLAVE) !== null;

export const leerCrudo = () => sessionStorage.getItem(CLAVE);
// si ya se salió no se escribe: algo que quedó en camino volvería a prender el modo práctica
export const guardarCrudo = (json: string) => { if (enPractica()) sessionStorage.setItem(CLAVE, json); };

export const practicaVencida = (desde: number) => Date.now() - desde > DURACION_MS;

// entra y sale recargando la página: así no se mezclan datos reales y de ejemplo en memoria
export const entrarEnPractica = () => {
  sessionStorage.setItem(CLAVE, '');
  window.location.assign('/stock');
};

export const salirDePractica = (destino = '/stock') => {
  sessionStorage.removeItem(CLAVE);
  window.location.assign(destino);
};

// aviso "probá lo nuevo": por navegador. "Más tarde" lo vuelve a mostrar al otro día
export const hayQueAvisar = (): boolean => {
  const hasta = localStorage.getItem(AVISO);
  return hasta === null || (hasta !== 'nunca' && Date.now() > Number(hasta));
};
export const posponerAviso = () => localStorage.setItem(AVISO, String(Date.now() + 20 * 60 * 60 * 1000));
export const noAvisarMas = () => localStorage.setItem(AVISO, 'nunca');
