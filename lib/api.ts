import { getToken } from './auth';
import { enPractica } from './practica/estado';

const API_URL = process.env.NEXT_PUBLIC_API_URL!;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  // modo práctica: responde con datos de ejemplo, sin llegar al server (ver lib/practica/api.ts)
  if (enPractica()) {
    const { responderPractica } = await import('./practica/api');
    const respuesta = await responderPractica(path, options);
    if (respuesta) return respuesta.data as T;
  }

  const token = getToken();
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) };

  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Error desconocido' }));
    throw new Error(body.error || `Error ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface Category {
  id: string;
  name: string;
  imageUrl: string | null;
  parentId: string | null;
  parent: { id: string; name: string } | null;
  children: { id: string; name: string; imageUrl: string | null }[];
  createdAt: string;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  price: string;
  stock: number; // solo vale si stockDesde no es null (ver components/stock/cantidad.ts)
  stockDesde: string | null;
  stockContadoAt: string | null;
  unidadesPorBulto: number | null;
  imageUrl: string;
  quantity: number | null;
  unit: string | null;
  barcode: string | null;
  cost: string | null;
  isActive: boolean;
  categoryId: string | null;
  category: Category | null;
  createdAt: string;
}

export type EstadoStock = 'sin_contar' | 'por_verificar' | 'contados' | 'agotados';
export type StockMovimientoTipo =
  | 'CONTEO' | 'INICIO_FACTURA' | 'COMPRA' | 'CORRECCION_FACTURA' | 'VENTA' | 'CONSUMO' | 'DEVOLUCION';

export interface StockMovimiento {
  id: string;
  tipo: StockMovimientoTipo;
  cantidad: number;
  stockResultante: number;
  createdAt: string;
}

export interface Banner {
  id: string;
  imageUrl: string;
  linkUrl: string | null;
  title: string | null;
  order: number;
  isActive: boolean;
  createdAt: string;
}

export const auth = {
  login: (email: string, password: string) =>
    request<{ token: string; user: { id: string; email: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<{ id: string; email: string }>('/auth/me'),
};

export const categories = {
  getAll: (params: { page?: number; limit?: number; search?: string; parentId?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.page)                  qs.set('page',     String(params.page));
    if (params.limit)                 qs.set('limit',    String(params.limit));
    if (params.search)                qs.set('search',   params.search);
    if (params.parentId !== undefined) qs.set('parentId', params.parentId);
    const q = qs.toString() ? `?${qs}` : '';
    return request<PaginatedResponse<Category>>(`/categories${q}`);
  },
  getById: (id: string) => request<Category>(`/categories/${id}`),
  create:  (form: FormData) => request<Category>('/categories', { method: 'POST', body: form }),
  update:  (id: string, form: FormData) => request<Category>(`/categories/${id}`, { method: 'PUT', body: form }),
  delete:  (id: string) => request<void>(`/categories/${id}`, { method: 'DELETE' }),
};

export const stock = {
  getAll: (params: { search?: string; categoryId?: string; estado?: EstadoStock; page?: number; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, String(v));
    return request<PaginatedResponse<Product> & { resumen: Record<'todos' | EstadoStock, number> }>(`/stock?${qs}`);
  },
  movimientos: (productId: string) => request<StockMovimiento[]>(`/stock/${productId}/movimientos`),
  // "hay N": pisa el stock con lo contado. activar = además lo vuelve a activar en la tienda
  contar: (productId: string, data: { cantidad: number; unidadesPorBulto?: number; activar?: boolean }) =>
    request<Product>(`/stock/${productId}/contar`, { method: 'POST', body: JSON.stringify(data) }),
};

export interface ComentarioGuia {
  id: string;
  guia: string;
  paso: string | null;
  texto: string;
  leido: boolean;
  createdAt: string;
}

// lo que deja quien hace un recorrido guiado (components/practica)
export const comentariosGuia = {
  getAll: (guia: string) => request<ComentarioGuia[]>(`/comentarios-guia?guia=${encodeURIComponent(guia)}`),
  create: (data: { guia: string; paso?: string; texto: string }) =>
    request<ComentarioGuia>('/comentarios-guia', { method: 'POST', body: JSON.stringify(data) }),
  marcarLeido: (id: string, leido: boolean) =>
    request<ComentarioGuia>(`/comentarios-guia/${id}`, { method: 'PATCH', body: JSON.stringify({ leido }) }),
};

export const products = {
  // isActive: true solo activos, false solo desactivados, sin definir todos
  getAll: (params: { page?: number; limit?: number; search?: string; categoryId?: string; parentCategoryId?: string; isActive?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.page)               qs.set('page',             String(params.page));
    if (params.limit)              qs.set('limit',            String(params.limit));
    if (params.search)             qs.set('search',           params.search);
    if (params.categoryId)         qs.set('categoryId',       params.categoryId);
    if (params.parentCategoryId)   qs.set('parentCategoryId', params.parentCategoryId);
    if (params.isActive !== undefined) qs.set('isActive',     String(params.isActive));
    const q = qs.toString() ? `?${qs}` : '';
    return request<PaginatedResponse<Product>>(`/products${q}`);
  },
  getById: (id: string) => request<Product>(`/products/${id}`),
  getByBarcode: (code: string) =>
    request<Product | null>(`/products/barcode/${encodeURIComponent(code)}`).catch(() => null),
  generateUniqueBarcode: async (): Promise<string> => {
    // prefijo "20" reservado por convención para uso interno (no asignado por GS1 a fabricantes)
    for (let i = 0; i < 5; i++) {
      const code = '20' + Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join('');
      const existing = await products.getByBarcode(code);
      if (!existing) return code;
    }
    throw new Error('No se pudo generar un código único, probá de nuevo');
  },
  create:  (form: FormData) => request<Product>('/products', { method: 'POST', body: form }),
  update:  (id: string, form: FormData) => request<Product>(`/products/${id}`, { method: 'PUT', body: form }),
  toggleActive: (id: string) => request<Product>(`/products/${id}/toggle-active`, { method: 'PATCH' }),
  delete:  (id: string) => request<void>(`/products/${id}`, { method: 'DELETE' }),
  imageSearch: (query: string) =>
    request<ImageSearchResult[]>(`/products/image-search?q=${encodeURIComponent(query)}`),
  // baja por el server una foto de la búsqueda (la web de origen no deja leerla desde el
  // navegador) para usarla como si se hubiera subido a mano: así se le puede quitar el fondo
  imageDownload: async (url: string): Promise<File> => {
    const token = getToken();
    const res = await fetch(`${API_URL}/products/image-download?url=${encodeURIComponent(url)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: 'Error desconocido' }));
      throw new Error(body.error || `Error ${res.status}`);
    }
    const blob = await res.blob();
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], `foto-busqueda.${ext}`, { type: blob.type });
  },
};

export interface ImageSearchResult {
  imageUrl: string;
  thumbnailUrl: string;
}

export interface StoreScheduleDay {
  dayOfWeek: number;
  isOpen: boolean;
  openHour: number;
  closeHour: number;
}

export interface StoreConfig {
  id: string;
  status: 'open' | 'busy' | 'closed' | 'auto';
  busyTime: number | null;
  whatsappNumber: string | null;
  cbu: string | null;
  alias: string | null;
  titular: string | null;
  lat: number | null;
  lng: number | null;
  updatedAt: string;
  schedule: StoreScheduleDay[];
}

export const config = {
  get: () => request<StoreConfig>('/config'),
  updateStatus: (status: string, busyTime?: number | null) =>
    request<StoreConfig>('/config/status', {
      method: 'PUT',
      body: JSON.stringify({ status, busyTime }),
    }),
  updateSchedule: (schedule: StoreScheduleDay[]) =>
    request<StoreScheduleDay[]>('/config/schedule', {
      method: 'PUT',
      body: JSON.stringify({ schedule }),
    }),
  updateContact: (data: { whatsappNumber: string; cbu: string; alias: string; titular: string }) =>
    request<StoreConfig>('/config/contact', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  updateUbicacion: (lat: number, lng: number) =>
    request<StoreConfig>('/config/ubicacion', { method: 'PUT', body: JSON.stringify({ lat, lng }) }),
};

// CONSUMO = consumo interno (negocio o casa): descuenta stock pero no es una venta
export type SaleStatus = 'OPEN' | 'PAID' | 'CANCELLED' | 'CONSUMO';
export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CREDIT' | 'PEDIDOSYA';

export interface SaleItem {
  id: string;
  saleId: string;
  productId: string | null;
  // si el producto sigue activo en el catálogo (null en líneas manuales o productos borrados)
  product?: { isActive: boolean } | null;
  name: string;
  unitPrice: string;
  quantity: number;
  subtotal: string;
  createdAt: string;
}

// POS = mostrador (caja), DELIVERY = pedido de la tienda con envío, nace al marcarlo ENTREGADO,
// PEDIDOSYA = cobrada en Ventas como PedidosYa (a precios del local)
export type SaleChannel = 'POS' | 'DELIVERY' | 'PEDIDOSYA';

export interface Sale {
  id: string;
  status: SaleStatus;
  channel: SaleChannel;
  paymentMethod: PaymentMethod | null;
  total: string;
  paidAmount: string | null;
  changeAmount: string | null;
  userId: string;
  cashSessionId: string | null;
  clienteId: string | null;
  items: SaleItem[];
  openedAt: string;
  paidAt: string | null;
  cancelledAt: string | null;
}

export interface SaleWithCliente extends Sale {
  cliente: { id: string; nombre: string; apellido: string } | null;
}

export interface SaleSummary {
  total: number;
  count: number;
  byMethod: Record<PaymentMethod, number>;
}

export const sales = {
  getOpen: () => request<Sale[]>('/sales/open'),
  getBySession: (cashSessionId: string) => request<Sale[]>(`/sales/session/${cashSessionId}`),
  getByDate: (date: string) => request<SaleWithCliente[]>(`/sales/by-date?date=${date}`),
  getSummary: (date?: string) => request<SaleSummary>(`/sales/summary${date ? `?date=${date}` : ''}`),
  create: () => request<Sale>('/sales', { method: 'POST' }),
  addItem: (saleId: string, data: { productId?: string; name?: string; unitPrice?: number; cost?: number | null; quantity?: number }) =>
    request<Sale>(`/sales/${saleId}/items`, { method: 'POST', body: JSON.stringify(data) }),
  updateItem: (saleId: string, itemId: string, data: { quantity?: number; unitPrice?: number }) =>
    request<Sale>(`/sales/${saleId}/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  removeItem: (saleId: string, itemId: string) =>
    request<Sale>(`/sales/${saleId}/items/${itemId}`, { method: 'DELETE' }),
  pay: (saleId: string, data: { paymentMethod: PaymentMethod; paidAmount?: number; clienteId?: string }) =>
    request<Sale>(`/sales/${saleId}/pay`, { method: 'POST', body: JSON.stringify(data) }),
  consumoInterno: (saleId: string) => request<Sale>(`/sales/${saleId}/consumo-interno`, { method: 'POST' }),
  ticketPdfUrl: (saleId: string) => `${API_URL}/sales/${saleId}/ticket.pdf`,
  cancel: (saleId: string) => request<Sale>(`/sales/${saleId}/cancel`, { method: 'POST' }),
  getSummaryRange: (from: string, to: string) =>
    request<SaleSummary>(`/sales/summary-range?from=${from}&to=${to}`),
};

export type CashSessionStatus = 'OPEN' | 'CLOSED';

export interface CashSession {
  id: string;
  status: CashSessionStatus;
  openingAmount: string;
  closingAmount: string | null;
  expectedAmount: string | null;
  difference: string | null;
  userId: string;
  openedAt: string;
  closedAt: string | null;
}

// lo vendido en el turno: mostrador, pedidos de la tienda entregados en ese horario y PedidosYa
export interface VentasPorCanal {
  local: number;
  app: number;
  peya: number;
}

export interface CurrentCashSession extends CashSession {
  porCanal: VentasPorCanal;
  salesTotal: number;
  salesCash: number;
  salesTransfer: number;
  salesCredit: number;
  salesCount: number;
}

export interface CategoryBreakdown {
  name: string;
  total: number;
}

export interface ProductBreakdown {
  name: string;
  quantity: number;
  total: number;
}

export interface CashSessionBreakdown {
  porCanal: VentasPorCanal;
  salesTotal: number;
  salesCash: number;
  salesTransfer: number;
  salesCredit: number;
  salesCount: number;
  profit: number;
  byCategory: CategoryBreakdown[];
  byProduct: ProductBreakdown[];
}

export const cashSessions = {
  getCurrent: () => request<CurrentCashSession | null>('/cash-sessions/current'),
  getBreakdown: (id: string, conPeya = true) =>
    request<CashSessionBreakdown>(`/cash-sessions/${id}/breakdown${conPeya ? '' : '?peya=0'}`),
  open: (openingAmount: number) =>
    request<CashSession>('/cash-sessions', { method: 'POST', body: JSON.stringify({ openingAmount }) }),
  close: (id: string, closingAmount: number) =>
    request<CashSession>(`/cash-sessions/${id}/close`, { method: 'POST', body: JSON.stringify({ closingAmount }) }),
  getHistory: (from?: string, to?: string) => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const q = qs.toString() ? `?${qs}` : '';
    return request<CashSession[]>(`/cash-sessions${q}`);
  },
};

export interface Cliente {
  id: string;
  nombre: string;
  apellido: string;
  apodo: string | null;
  dni: string | null;
  telefono: string | null;
  direccion: string | null;
  email: string | null;
  creditLimit: string | null;
  isActive: boolean;
  deuda?: number;
  passwordResetRequestedAt: string | null;
  // ya eligió contraseña y puede entrar a la tienda (la API nunca manda el hash)
  tieneCuenta: boolean;
  createdAt: string;
}

export interface ClientePago {
  id: string;
  clienteId: string;
  amount: string;
  note: string | null;
  createdAt: string;
}

export interface ClienteConHistorial extends Cliente {
  sales: Sale[];
  pagos: ClientePago[];
}

export const clientes = {
  getAll: (params: { page?: number; limit?: number; search?: string; resetPendiente?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.page)   qs.set('page',   String(params.page));
    if (params.limit)  qs.set('limit',  String(params.limit));
    if (params.search) qs.set('search', params.search);
    if (params.resetPendiente) qs.set('resetPendiente', 'true');
    const q = qs.toString() ? `?${qs}` : '';
    return request<PaginatedResponse<Cliente>>(`/clientes${q}`);
  },
  getById: (id: string) => request<ClienteConHistorial>(`/clientes/${id}`),
  create: (data: {
    nombre: string;
    apellido: string;
    apodo?: string;
    dni: string;
    telefono: string;
    direccion: string;
    email: string;
    creditLimit: number;
  }) => request<Cliente>('/clientes', { method: 'POST', body: JSON.stringify(data) }),
  update: (
    id: string,
    data: {
      nombre?: string;
      apellido?: string;
      apodo?: string | null;
      dni?: string | null;
      telefono?: string | null;
      direccion?: string | null;
      email?: string | null;
      creditLimit?: number | null;
    }
  ) => request<Cliente>(`/clientes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleActive: (id: string) => request<Cliente>(`/clientes/${id}/toggle-active`, { method: 'PATCH' }),
  registerPago: (id: string, data: { amount: number; note?: string }) =>
    request<ClientePago>(`/clientes/${id}/pagos`, { method: 'POST', body: JSON.stringify(data) }),
  generarRecupero: (id: string) =>
    request<{ url: string; expiresAt: string }>(`/clientes/${id}/generar-recupero`, { method: 'POST' }),
};

export interface Distribuidor {
  id: string;
  nombre: string;
  telefono: string | null;
  notas: string | null;
  ivaDiscriminado: boolean;
  // días de la semana en que entrega siempre (0 = domingo ... 6 = sábado)
  diasEntrega: number[];
  totalGastado?: number;
  createdAt: string;
}

export type FacturaStatus = 'PENDING_REVIEW' | 'CONFIRMED' | 'CANCELLED';

export interface FacturaItem {
  id: string;
  facturaId: string;
  productId: string | null;
  product: {
    id: string;
    title: string;
    price: string;
    cost: string | null;
    imageUrl: string;
    isActive: boolean;
  } | null;
  nombreDetectado: string;
  codigoDetectado: string | null;
  codigoArticuloDetectado: string | null;
  cantidad: number;
  precioUnitario: string;
  medidaDetectada: number | null;
  medidaUnidadDetectada: string | null;
  unidadesPorBultoDetectada: number | null;
  alicuotaIvaDetectada: number | null;
  subtotal: string;
  createdAt: string;
}

export interface SuggestedProduct {
  id: string;
  title: string;
  price: string;
  cost: string | null;
  imageUrl: string;
  quantity: number | null;
  unit: string | null;
}

export interface Factura {
  id: string;
  distribuidorId: string;
  imageUrl: string | null;
  status: FacturaStatus;
  total: string;
  extractionError: string | null;
  items: FacturaItem[];
  createdAt: string;
  confirmedAt: string | null;
  cancelledAt: string | null;
  // cuándo se marcó que los precios ya se pasaron a PedidosYa (null = falta)
  revisadaPeyaAt: string | null;
  // el pedido a la distribuidora con el que llegó (solo viene en distribuidores.getById)
  pedidoDistribuidor?: { id: string; fechaEntrega: string } | null;
}

export interface DistribuidorConFacturas extends Distribuidor {
  facturas: Factura[];
}

export interface ProductoDistribuidor {
  id: string;
  title: string;
  cost: string | null;
  price: string;
  imageUrl: string;
}

export interface ProductoAjustado {
  id: string;
  title: string;
  costAnterior: string | null;
  costNuevo: string | null;
  precioAnterior: string;
  precioNuevo: string;
}

export const distribuidores = {
  getAll: () => request<Distribuidor[]>('/distribuidores'),
  getById: (id: string) => request<DistribuidorConFacturas>(`/distribuidores/${id}`),
  create: (data: { nombre: string; telefono?: string; notas?: string; ivaDiscriminado?: boolean; diasEntrega?: number[] }) =>
    request<Distribuidor>('/distribuidores', { method: 'POST', body: JSON.stringify(data) }),
  update: (
    id: string,
    data: { nombre?: string; telefono?: string | null; notas?: string | null; ivaDiscriminado?: boolean; diasEntrega?: number[] }
  ) => request<Distribuidor>(`/distribuidores/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) => request<void>(`/distribuidores/${id}`, { method: 'DELETE' }),
  getProductos: (id: string) => request<ProductoDistribuidor[]>(`/distribuidores/${id}/productos`),
  aplicarAumento: (id: string, data: { pct: number; productIds: string[] }) =>
    request<ProductoAjustado[]>(`/distribuidores/${id}/aplicar-aumento`, { method: 'POST', body: JSON.stringify(data) }),
  registrarCompraManual: (
    id: string,
    productId: string,
    data: { cantidad: number; costo: number; precio?: number; codigoArticulo?: string }
  ) => request<Factura>(`/distribuidores/${id}/productos/${productId}/compra-manual`, { method: 'POST', body: JSON.stringify(data) }),
};

export const facturas = {
  getById: (id: string) => request<Factura>(`/facturas/${id}`),
  getSuggestions: (facturaId: string) =>
    request<Record<string, SuggestedProduct[]>>(`/facturas/${facturaId}/suggestions`),
  create: (distribuidorId: string, form: FormData) =>
    request<Factura>(`/distribuidores/${distribuidorId}/facturas`, { method: 'POST', body: form }),
  iniciarManual: (distribuidorId: string) =>
    request<Factura>(`/distribuidores/${distribuidorId}/facturas/manual`, { method: 'POST' }),
  addItem: (
    facturaId: string,
    data: {
      productId?: string;
      nombreDetectado: string;
      codigoDetectado?: string;
      codigoArticulo?: string;
      cantidad?: number;
      precioUnitario: number;
      unidadesPorBulto?: number;
    }
  ) => request<Factura>(`/facturas/${facturaId}/items`, { method: 'POST', body: JSON.stringify(data) }),
  updateItem: (
    facturaId: string,
    itemId: string,
    data: {
      productId?: string | null;
      nombreDetectado?: string;
      codigoDetectado?: string | null;
      codigoArticulo?: string | null;
      cantidad?: number;
      precioUnitario?: number;
      unidadesPorBulto?: number | null;
    }
  ) => request<Factura>(`/facturas/${facturaId}/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  removeItem: (facturaId: string, itemId: string) =>
    request<Factura>(`/facturas/${facturaId}/items/${itemId}`, { method: 'DELETE' }),
  createProductFromItem: (facturaId: string, itemId: string, form: FormData) =>
    request<Factura>(`/facturas/${facturaId}/items/${itemId}/product`, { method: 'POST', body: form }),
  confirm: (facturaId: string) => request<Factura>(`/facturas/${facturaId}/confirm`, { method: 'POST' }),
  cancel: (facturaId: string) => request<Factura>(`/facturas/${facturaId}/cancel`, { method: 'POST' }),
  marcarRevisadaPeya: (facturaId: string, revisada: boolean) =>
    request<Factura>(`/facturas/${facturaId}/revisada-peya`, { method: 'PATCH', body: JSON.stringify({ revisada }) }),
};

// lo que el comercio le pidió a una distribuidora y qué día le llega (calendario de entregas).
// No confundir con Pedido, que es el delivery de la tienda.
export type PedidoDistribuidorEstado = 'PENDIENTE' | 'RECIBIDO' | 'CANCELADO';

export interface PedidoDistribuidorItem {
  id: string;
  productId: string | null;
  product: { id: string; title: string; imageUrl: string; isActive: boolean } | null;
  // nombre del producto al cargar el pedido (queda aunque se borre del catálogo)
  nombre: string;
  cantidad: number;
}

export interface PedidoDistribuidor {
  id: string;
  distribuidorId: string;
  distribuidor: { id: string; nombre: string; telefono: string | null };
  // 'YYYY-MM-DDT00:00:00.000Z': usar solo los primeros 10 caracteres (ver fechaDePedido / diaQueSePidio)
  // el día que se le hizo el pedido a la distribuidora
  fechaPedido: string;
  // el día que llega
  fechaEntrega: string;
  estado: PedidoDistribuidorEstado;
  nota: string | null;
  items: PedidoDistribuidorItem[];
  facturaId: string | null;
  factura: { id: string; status: FacturaStatus; total: string; createdAt: string; confirmedAt: string | null } | null;
  recibidoAt: string | null;
  createdAt: string;
}

export interface PedidoDistribuidorDetalle extends Omit<PedidoDistribuidor, 'factura'> {
  factura:
    | (NonNullable<PedidoDistribuidor['factura']> & {
        items: { productId: string | null; nombreDetectado: string; cantidad: number }[];
      })
    | null;
}

export interface DiaCalendario {
  fecha: string; // YYYY-MM-DD
  // los que llegan ese día
  pedidos: PedidoDistribuidor[];
  // los que se hicieron ese día y llegan otro día
  hechos: PedidoDistribuidor[];
  // entregan siempre ese día de la semana y no tienen un pedido cargado ese día
  habituales: { id: string; nombre: string }[];
  // una nota por distribuidora en ese día (ej. un feriado: "no viene, pasa el martes")
  notas: NotaDelDia[];
}

export interface NotaDelDia {
  id: string;
  distribuidorId: string;
  distribuidor: { id: string; nombre: string };
  texto: string;
}

export interface CalendarioEntregas {
  dias: DiaCalendario[];
  // pendientes que tenían que llegar antes de `desde`
  atrasados: PedidoDistribuidor[];
}

// lo único obligatorio son las fechas: productos y nota son opcionales
export interface PedidoDistribuidorInput {
  fechaPedido: string; // YYYY-MM-DD
  fechaEntrega: string; // YYYY-MM-DD
  nota?: string;
  items: { productId: string; cantidad: number }[];
}

export const pedidosDistribuidor = {
  // historial: los que ya no están pendientes. Pendientes vienen del que llega primero; el resto, del más reciente
  getAll: (
    params: { distribuidorId?: string; estado?: PedidoDistribuidorEstado; historial?: boolean; page?: number; limit?: number } = {}
  ) => {
    const q = new URLSearchParams();
    if (params.distribuidorId) q.set('distribuidorId', params.distribuidorId);
    if (params.estado) q.set('estado', params.estado);
    if (params.historial) q.set('historial', '1');
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    return request<PaginatedResponse<PedidoDistribuidor>>(`/pedidos-distribuidor?${q}`);
  },
  getCalendario: (desde: string, hasta: string) =>
    request<CalendarioEntregas>(`/pedidos-distribuidor/calendario?desde=${desde}&hasta=${hasta}`),
  getById: (id: string) => request<PedidoDistribuidorDetalle>(`/pedidos-distribuidor/${id}`),
  create: (data: PedidoDistribuidorInput & { distribuidorId: string }) =>
    request<PedidoDistribuidor>('/pedidos-distribuidor', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: PedidoDistribuidorInput) =>
    request<PedidoDistribuidor>(`/pedidos-distribuidor/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  // texto vacío borra la nota de ese día
  setNotaDelDia: (data: { distribuidorId: string; fecha: string; texto: string }) =>
    request<{ nota: NotaDelDia | null }>('/pedidos-distribuidor/notas-del-dia', { method: 'PUT', body: JSON.stringify(data) }),
  // cambia solo el día que llega; notaEnDiaAnterior queda anotada en el día que tenía
  mover: (id: string, data: { fechaEntrega: string; notaEnDiaAnterior?: string }) =>
    request<PedidoDistribuidor>(`/pedidos-distribuidor/${id}/mover`, { method: 'POST', body: JSON.stringify(data) }),
  // activar: productos del pedido que vinieron y se vuelven a activar en la tienda (salen de faltantes)
  recibir: (id: string, facturaId?: string, activar: string[] = []) =>
    request<PedidoDistribuidor>(`/pedidos-distribuidor/${id}/recibir`, { method: 'POST', body: JSON.stringify({ facturaId, activar }) }),
  cancelar: (id: string) => request<PedidoDistribuidor>(`/pedidos-distribuidor/${id}/cancelar`, { method: 'POST' }),
  reabrir: (id: string) => request<PedidoDistribuidor>(`/pedidos-distribuidor/${id}/reabrir`, { method: 'POST' }),
  delete: (id: string) => request<void>(`/pedidos-distribuidor/${id}`, { method: 'DELETE' }),
};

// productos que se desactivaron (se terminaron) y hay que volver a pedir: el server los anota
// solo al desactivar un producto desde cualquier lado y los saca al volver a activarlo
export type FaltanteEstado = 'PENDIENTE' | 'PEDIDO';

export interface Faltante {
  id: string;
  productId: string;
  product: { id: string; title: string; barcode: string | null; imageUrl: string; isActive: boolean };
  // la de la última factura confirmada donde aparece; null = nunca entró por factura
  distribuidorId: string | null;
  distribuidor: { id: string; nombre: string } | null;
  // propuesta: lo que se compró en esa última factura
  cantidad: number | null;
  // PEDIDO = está en un pedido pendiente a una distribuidora (el server lo recalcula solo)
  estado: FaltanteEstado;
  // ese pedido pendiente (solo en el listado)
  pedido?: { id: string; distribuidorId: string; fechaEntrega: string } | null;
  createdAt: string;
}

export const faltantes = {
  // con distribuidorId, solo los de esa distribuidora (pestaña de su ficha)
  getAll: (distribuidorId?: string) =>
    request<Faltante[]>(distribuidorId ? `/faltantes?distribuidorId=${encodeURIComponent(distribuidorId)}` : '/faltantes'),
  // distribuidorId/cantidad null = sin distribuidora / sin cantidad
  update: (id: string, data: { distribuidorId?: string | null; cantidad?: number | null }) =>
    request<Faltante>(`/faltantes/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  // quitar a mano: el producto sigue desactivado
  delete: (id: string) => request<void>(`/faltantes/${id}`, { method: 'DELETE' }),
  // una vez al empezar: anota los productos que ya estaban desactivados
  cargarDesactivados: () => request<{ creados: number }>('/faltantes/cargar-desactivados', { method: 'POST' }),
};

// feriado: nacional (incluye los trasladados y los que se agregan por decreto); no_laborable:
// puentes turísticos y Jueves Santo; fecha_especial: Día de la Madre, del Niño, etc.
export type TipoDiaEspecial = 'feriado' | 'no_laborable' | 'fecha_especial';

export interface DiaEspecial {
  fecha: string; // YYYY-MM-DD
  nombre: string;
  tipo: TipoDiaEspecial;
}

export const feriados = {
  getAnio: (anio: number) => request<DiaEspecial[]>(`/feriados?anio=${anio}`),
};

export const banners = {
  getAll: () => request<Banner[]>('/banners?all=true'),
  getById: (id: string) => request<Banner>(`/banners/${id}`),
  create:  (form: FormData) => request<Banner>('/banners', { method: 'POST', body: form }),
  update:  (id: string, form: FormData) => request<Banner>(`/banners/${id}`, { method: 'PUT', body: form }),
  delete:  (id: string) => request<void>(`/banners/${id}`, { method: 'DELETE' }),
};

export type TipoPeriodo = 'dia' | 'semana' | 'mes' | 'anio';

export interface ProductoReporte {
  productId: string | null;
  name: string;
  quantity: number;
  total: number;
  profit: number;
}

export interface FacturaResumenReporte {
  id: string;
  distribuidorId: string;
  distribuidorNombre: string;
  total: number;
  confirmedAt: string | null;
}

export interface DistribuidorGastoReporte {
  distribuidorId: string;
  nombre: string;
  total: number;
  facturasCount: number;
}

export interface ProductoAumentadoReporte {
  productId: string;
  title: string;
  precioAnterior: number;
  precioNuevo: number;
  pct: number;
}

export interface Reporte {
  periodo: { tipo: TipoPeriodo; desde: string; hasta: string };
  ventas: {
    total: number;
    count: number;
    byMethod: Record<PaymentMethod, number>;
    byChannel: Record<SaleChannel, { total: number; count: number }>;
    ticketPromedio: number;
    variacionPct: number | null;
  };
  ganancia: {
    total: number;
    margenPct: number;
    variacionPct: number | null;
  };
  perdidas: { faltantesCaja: number; turnosConFaltante: number };
  ventasPorCategoria: { name: string; total: number }[];
  productosMasVendidos: ProductoReporte[];
  productosMasRentables: { productId: string | null; name: string; profit: number }[];
  distribuidoras: {
    totalGastado: number;
    porDistribuidora: DistribuidorGastoReporte[];
    facturas: FacturaResumenReporte[];
  };
  productosConAumento: ProductoAumentadoReporte[];
  fiado: { otorgado: number; cobrado: number };
  // al precio de venta; no resta de las ventas ni de la ganancia
  consumoInterno: { total: number; count: number };
  cortesDeCaja: CashSession[];
}

export const reportes = {
  getReporte: (tipo: TipoPeriodo, fecha?: string, conPeya = true) => {
    const qs = new URLSearchParams({ tipo });
    if (fecha) qs.set('fecha', fecha);
    if (!conPeya) qs.set('peya', '0');
    return request<Reporte>(`/reportes?${qs}`);
  },
};

export type PedidoStatus = 'NUEVO' | 'EN_PREPARACION' | 'EN_CAMINO' | 'ENTREGADO' | 'CANCELADO';

export interface PedidoItem {
  id: string;
  pedidoId: string;
  productId: string | null;
  name: string;
  unitPrice: string;
  quantity: number;
  subtotal: string;
  // producto que pidió el cliente, si se cambió por otro desde el panel
  nombreOriginal: string | null;
  // solo en el detalle (GET /pedidos/:id): para activar/desactivar el producto desde el pedido
  product?: { isActive: boolean } | null;
}

export interface Repartidor {
  id: string;
  negocioId: string;
  nombre: string;
  telefono: string;
  isActive: boolean;
  conectado: boolean;
  lat: number | null;
  lng: number | null;
  ubicacionAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PedidoAsignacion {
  id: string;
  repartidorId: string;
  // solo viene en el detalle (getById) - el listado (getAll) no trae este include
  repartidor?: { nombre: string };
  respuesta: 'PENDIENTE' | 'ACEPTADO' | 'RECHAZADO';
  asignadoAt: string;
  respondidoAt: string | null;
}

export interface Pedido {
  id: string;
  negocioId: string;
  numero: string;
  status: PedidoStatus;
  nombreCliente: string;
  telefonoCliente: string;
  direccion: string;
  notas: string | null;
  paymentMethod: 'CASH' | 'TRANSFER';
  total: string;
  // total con el que entró, si después se cambiaron sus productos (null = nunca se modificó)
  totalOriginal: string | null;
  distanciaKm: number | null;
  cruzaVias: boolean | null;
  destinoLat: number | null;
  destinoLng: number | null;
  items: PedidoItem[];
  repartidorId: string | null;
  repartidor: { id: string; nombre: string; telefono: string } | null;
  // en el listado (getAll) trae solo la asignación pendiente (0 o 1); en el detalle (getById)
  // trae el historial completo de a quién se le ofreció este pedido
  asignaciones: PedidoAsignacion[];
  pendienteConfirmacion: boolean;
  saleId: string | null;
  trackingToken: string;
  createdAt: string;
  enPreparacionAt: string | null;
  enCaminoAt: string | null;
  entregadoAt: string | null;
  canceladoAt: string | null;
}

export const pedidos = {
  getAll: (status?: PedidoStatus, fecha?: string) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (fecha) params.set('fecha', fecha);
    const qs = params.toString();
    return request<Pedido[]>(`/pedidos${qs ? `?${qs}` : ''}`);
  },
  getById: (id: string) => request<Pedido>(`/pedidos/${id}`),
  asignar: (id: string, repartidorId: string) =>
    request<Pedido>(`/pedidos/${id}/asignar`, { method: 'PATCH', body: JSON.stringify({ repartidorId }) }),
  actualizarEstado: (id: string, status: PedidoStatus) =>
    request<Pedido>(`/pedidos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  cancelar: (id: string) => request<Pedido>(`/pedidos/${id}/cancelar`, { method: 'POST' }),
  modificarItem: (id: string, itemId: string, data: { productId?: string; quantity?: number; marcarSinStock?: boolean }) =>
    request<Pedido>(`/pedidos/${id}/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  agregarItem: (id: string, data: { productId: string; quantity: number }) =>
    request<Pedido>(`/pedidos/${id}/items`, { method: 'POST', body: JSON.stringify(data) }),
  quitarItem: (id: string, itemId: string, marcarSinStock: boolean) =>
    request<Pedido>(`/pedidos/${id}/items/${itemId}`, { method: 'DELETE', body: JSON.stringify({ marcarSinStock }) }),
};

export const repartidores = {
  getAll: () => request<Repartidor[]>('/repartidores'),
  toggleActive: (id: string) => request<Repartidor>(`/repartidores/${id}/toggle-active`, { method: 'PATCH' }),
};

export type SugerenciaEstado = 'NUEVA' | 'CONSIGUIENDO' | 'AGREGADA' | 'DESCARTADA';

export interface Sugerencia {
  id: string;
  nombre: string;
  nombreNormalizado: string;
  tipo: string | null;
  estado: SugerenciaEstado;
  visible: boolean;
  createdAt: string;
  updatedAt: string;
  votos: number;
  contactos: number;
}

export interface SugerenciaVoto {
  id: string;
  comentario: string | null;
  contactoNombre: string | null;
  contactoWhatsapp: string | null;
  createdAt: string;
}

export interface SugerenciaDetalle extends Omit<Sugerencia, 'votos' | 'contactos'> {
  votos: SugerenciaVoto[];
}

export const sugerencias = {
  getAll: (params: { page?: number; limit?: number; search?: string; estado?: SugerenciaEstado } = {}) => {
    const qs = new URLSearchParams();
    if (params.page)   qs.set('page',   String(params.page));
    if (params.limit)  qs.set('limit',  String(params.limit));
    if (params.search) qs.set('search', params.search);
    if (params.estado) qs.set('estado', params.estado);
    const q = qs.toString() ? `?${qs}` : '';
    return request<PaginatedResponse<Sugerencia>>(`/sugerencias${q}`);
  },
  getById: (id: string) => request<SugerenciaDetalle>(`/sugerencias/${id}`),
  update: (id: string, data: { nombre?: string; estado?: SugerenciaEstado; visible?: boolean }) =>
    request<Sugerencia>(`/sugerencias/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id: string) => request<void>(`/sugerencias/${id}`, { method: 'DELETE' }),
};
