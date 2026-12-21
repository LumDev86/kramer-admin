# Convenciones para agregar una nueva sección al admin

Leer esto antes de armar una sección nueva. Estos son los patrones que ya sigue el proyecto — replicarlos en vez de inventar otros.

## Estructura de una sección (`app/(admin)/<nombre>/`)

Ejemplos de referencia: `distribuidoras/`, `clientes/`.

- `page.tsx` — listado. Si la lista puede crecer mucho, paginado + buscador (patrón de `productos/page.tsx`: `useState` de `search`/`page`, `useQuery(['<nombre>', {search, page}], ...)`). Si es chico y no necesita buscador, un array plano alcanza (patrón de `distribuidoras/page.tsx`).
- `nuevo/page.tsx` — wrapper delgado: breadcrumb + `<XForm />` sin props.
- `[id]/editar/page.tsx` — wrapper delgado: `useQuery` para traer el registro + `<XForm x={x} />`.
- `[id]/page.tsx` — detalle, si aplica (datos + historial relacionado).

## Formulario compartido (`components/forms/<Nombre>Form.tsx`)

Un solo componente para alta y edición: prop `x?: X` opcional (si viene, `isEdit = true`). Estado por campo con `useState`, `handleSubmit` llama `x.create(...)` o `x.update(...)`, invalida la query `['<nombre>']`, `router.push('/<nombre>')`. Ver `DistribuidorForm.tsx`/`ClienteForm.tsx`.

## Clientes (`clientes/` + `components/forms/ClienteForm.tsx`)

- Todos los datos son obligatorios salvo el apodo (nombre, apellido, DNI, teléfono, email, dirección y límite). El server valida lo mismo: si se agrega un campo, sumarlo en los dos lados.
- El límite de crédito lo define solo el dueño. Un cliente nuevo arranca con $10.000 (`LIMITE_CREDITO_INICIAL` en el formulario, igual que el server para los que se registran solos en la tienda).
- La API nunca manda la contraseña ni el token del link: para saber si el cliente ya entra a la tienda se usa `cliente.tieneCuenta`. Si no tiene cuenta, la ficha muestra "Generar link de acceso" (necesita email): ese link es la única forma de que una ficha cargada en el kiosco entre a la tienda — el registro no se la entrega a quien escriba su email.
- Detalle de las reglas: `server/PROJECT_PATTERNS.md`, sección "Clientes de crédito".

## Productos, pedidos y distribuidoras (cambios de octubre 2026)

- **Productos**: columna **Stock** con `ToggleSwitch` por fila = `isActive` (sin stock = oculto en la tienda). Reemplazó la opción del menú "⋯" y la etiqueta "Sin stock en la tienda". Desde 2026-12-07, filtro **Todos / Activos / Desactivados** (`estado` → `isActive` en `products.getAll`), pedido del dueño para encontrar los desactivados y activarlos; se combina con el buscador y las categorías (no con la búsqueda por código de barras). Va en la `productsKey` (el toggle optimista escribe sobre esa key). Con un filtro puesto, activar/desactivar muestra un aviso, porque el producto sale de la lista al recargar.
- **Ventas por PedidosYa** (2026-12-19, pedido del usuario): tercer medio de pago en `CobroCard`, a los precios del local (no cambia nada del ticket). Se recuerda por ticket (`ticketsPeya`), así la venta siguiente arranca en efectivo. `TotalPorCanal` (Local / Aplicación / PedidosYa, con interruptor para sumar o no PedidosYa) se usa en Ventas del día, cierre de caja y cortes; Reportes tiene "Con / Sin PedidosYa". Reglas: `server/PROJECT_PATTERNS.md`, "Ventas por PedidosYa".
- **Pedidos** (`pedidos/[id]`): en un pedido nuevo o en preparación, cada producto tiene **Cambiar / Cantidad / Quitar** (`components/pedidos/EditarItemModal.tsx`, que reusa `ProductSearchModal`, `Modal` y `ToggleSwitch`). Muestra "Cambiado · antes: X" y cuánto cambió el total. Reglas: `server/PROJECT_PATTERNS.md`, "Pedidos de delivery: cambiar sus productos". Desde 2026-11 también **+ Agregar producto** (`AgregarItemModal.tsx`; si el elegido está inactivo, se puede activar ahí mismo) y el interruptor **Producto activo / Activar producto** en cada renglón, para desactivar un faltante.
- **Distribuidoras**: columna **PeYa** en el historial de facturas y franja en el detalle de la factura = `revisadaPeyaAt`. Solo informativo (los precios de esa factura ya se pasaron a PedidosYa). El interruptor va fuera del `<Link>` de la fila: un botón no puede ir adentro de un `<a>`.
- **Distribuidoras → factura** (2026-11): cada línea con producto vinculado muestra el interruptor de Stock (`components/productos/ActivarProducto.tsx`, `isActive`; también lo usan los pedidos), en la escaneada (`ProductoVinculado`) y en la manual (`FacturaManualItemsTable`, versión `compacto`). Sirve para activar en el catálogo un producto inactivo al recibir mercadería; los textos dicen "Activar producto" / "Producto activo" (no "stock"), a pedido del usuario. Se cambia al instante (no espera a confirmar la factura) y confirmar la factura no toca `isActive`.
- **Consumo interno** (2026-12-21, pedido del usuario): lo que se consume en el negocio o la casa. F4 en Ventas lo elige y otra vez F4 lo registra (F2 no: siempre es efectivo). Se recuerda por ticket (`ticketsConsumo`). Se ve en Ventas del día (renglón "no suma") y en Reportes → Resumen. No se distingue quién consumió. Reglas: `server/PROJECT_PATTERNS.md`, "Consumo interno".
- **Stock** (2026-12-21, pedido del usuario): `/stock` para contar escaneando (lector: código + Enter abre el producto, cantidad + Enter guarda y vuelve al buscador; celular: botón "Escanear" con la cámara, solo donde existe `BarcodeDetector`, o sea Chrome en Android). `StockModal` (`components/stock/`) cuenta por unidad o por bulto y muestra los movimientos; con `modo="activar"` pregunta cuántos hay al reactivar desde Productos o un pedido (`ActivarProducto` con `pedirStock`). **En facturas y en "Llegó" no se pregunta**: lo suma la factura y se contaría dos veces. En el carrito de Ventas tampoco, para no cortar el cobro. Mostrar el número siempre con `textoStock` / `estadoStock` (sin `stockDesde` no vale). Reglas: `server/PROJECT_PATTERNS.md`, "Stock".
- **Ventas → carrito** (2026-12): cada renglón con producto del catálogo muestra el mismo `ActivarProducto`, para desactivar en el momento algo que se terminó (se vendió el último). Necesita `items[].product.isActive`, que el server incluye en todas las ventas (`withItems` en `sale.service.ts`); sin ese dato (líneas manuales) no se muestra. Desactivar no frena la venta en curso: solo lo oculta de la tienda.
- **Calendario de entregas de distribuidoras** (2026-12): lo que se le pidió a cada distribuidora y qué día llega. Reglas del server: `server/PROJECT_PATTERNS.md`, "Pedidos a distribuidoras y calendario de entregas".
  - **Lo obligatorio son las fechas** (2026-12-05): día que se hizo el pedido y día que llega (`FechasDelPedido.tsx`, lo comparten el formulario completo y la carga rápida `CargarPedidoModal.tsx`). Productos y nota son opcionales. La carga rápida (distribuidora + fechas + nota) se abre desde Ventas ("Cargar pedido") y desde el calendario.
  - **Ventas** muestra abajo de todo (2026-12, pedido del dueño: primero el total, después los tickets y al final el calendario, todo a lo ancho) la tira de hoy + 6 días (`components/ventas/EntregasSemana.tsx`): ● llega un pedido, ○ entrega habitual, ↗ pedido hecho ese día, tachado verde = ya llegó, aviso amarillo si hay pedidos atrasados. Debajo, "Hoy llega:" con un botón verde **Llegó X** por cada pendiente de hoy (abre `RecibirPedidoModal`, que sin facturas para vincular es solo "Sí, llegó"). Tocar un día abre el detalle. Sus modales avisan a Ventas (`onModalChange`) para que Tab y las teclas del carrito no actúen debajo. Es la pantalla que el dueño mira todo el día: la idea es ir sumando ahí más información "de un vistazo".
  - `/distribuidoras/calendario`: mes completo + detalle del día + "Cargar un pedido para este día". En días pasados no se muestran las entregas habituales.
  - Distribuidora: días fijos en el formulario (`diasEntrega`), pestaña **Pedidos** (por llegar / historial) y botón **Nuevo pedido** → `/distribuidoras/[id]/pedidos/nuevo` (`?fecha=` desde el calendario), detalle en `/pedidos/[pedidoId]` (compara pedido vs. factura) y `/editar`.
  - Recibir: `RecibirPedidoModal` (elige la factura o "sin factura") o, desde una factura, la franja de `PedidoDeLaFactura` ("Es este, llegó").
  - **Feriados de Argentina** (2026-12-07): `useDiasEspeciales(desde, hasta)` (`components/distribuidoras/useDiasEspeciales.ts`, pide `GET /feriados?anio=` por año) devuelve por día el feriado o no laborable y las fechas especiales (Día de la Madre, del Niño…). En el calendario el número del día va en naranja oscuro (como el almanaque) con el nombre; en la tira de Ventas, "Feriado"/"No lab." y el nombre; el detalle del día muestra `AvisoDelDia.tsx` (y avisa que hay que confirmar si la distribuidora entrega). En `FechasDelPedido` los días sugeridos que son feriado dicen "· feriado" y se avisa si el día que llega lo es: **no se saltean solos** (algunas distribuidoras entregan igual). Reglas y fuente: `server/PROJECT_PATTERNS.md`, "Feriados de Argentina".
  - **Nota del día y "Pasar a otro día"** (2026-12-07, pedido del dueño para cuando una entrega cae feriado): en el detalle de un día (`EntregasDelDia`, con `notas`/`onNota`/`onMover`) cada distribuidora (pedido o habitual) tiene **Nota** (`NotaDelDiaModal.tsx`, vacía = se borra) y cada pedido pendiente **Pasar a otro día** (`MoverPedidoModal.tsx`: sugiere los días fijos de la distribuidora y, tildado por defecto, deja en el día de antes "Pasó al …"). Las notas de una distribuidora que ese día ya no figura (se movió el pedido) se listan solas. En la grilla y en la tira de Ventas, ✎ **adelante** del nombre (al final lo corta el truncado) y la nota en el `title`. En atrasados hay "Pasar a otro día" pero no notas. Los padres (calendario y `EntregasSemana`) guardan `aNotar`/`aMover` y muestran un modal por vez.
  - **Volver a donde empezó el flujo** (2026-12-07, pedido del dueño): los links que abren una pantalla le pasan `?volver=<ruta>` (`conVolver` de `lib/volver.ts`) y el "volver" del `PageHeader` usa `volverA(volver, porDefecto)`; sin `?volver=` queda el destino fijo de siempre. Hoy: Ventas → calendario / pedido nuevo / ver pedido, y calendario → pedido nuevo / ver pedido. El calendario pasa a sus links su propia dirección **con** su `?volver=` (prop `origen` de `EntregasDelDia` y `CargarPedidoModal`), así Ventas → calendario → pedido → volver → volver termina en Ventas. El pedido guardado, Editar y Eliminar conservan el `volver`. Solo acepta rutas que empiezan con `/` (no `//`). Las páginas que leen `?volver=` con `useSearchParams` van envueltas en `<Suspense>` (el calendario se prerenderiza). Al probarlo, esperar por `pathname`: "ventas" y "calendario" también aparecen dentro del parámetro.
  - Fechas: siempre con `components/distribuidoras/calendarioUtils.ts` (texto `YYYY-MM-DD`, cálculos en UTC, "hoy" del reloj de la PC). No usar `new Date(fechaEntrega)` con hora local: corre el día.
- **Faltantes** (2026-12-07, pedido del dueño): lo que se desactivó porque se terminó. Lo anota el server solo, desactive desde donde se desactive, y sale al reactivar el producto: el admin no llama a nada extra al desactivar. Reglas: `server/PROJECT_PATTERNS.md`, "Faltantes".
  - **Cada distribuidora tiene su lista** (el dueño lo pidió así): pestaña **Faltantes (N por pedir)** de su ficha (`components/faltantes/FaltantesDistribuidora.tsx`; la ficha acepta `?tab=faltantes`, por eso va en `<Suspense>`). Grupos "Para pedir" (con **Armar pedido (N)**) y "Ya pedidos" (chip "Pedido · llega …" que linkea al pedido). Buscador por nombre (sin tildes) o código.
  - **Armar pedido** → `/distribuidoras/[id]/pedidos/nuevo?faltantes=1&volver=…`: el formulario arranca (`lineasIniciales`) con los "para pedir" y su cantidad (1 si no tenían). Al guardarlo, el server los pasa a "pedido".
  - **Llegó** (`RecibirPedidoModal`, sirve desde Ventas, calendario y el pedido): trae el pedido completo y lista sus productos **desactivados** con casilla, todas tildadas; el que no vino se destilda y sigue en faltantes. Manda `activar` a `recibir`.
  - `/distribuidoras/faltantes` (botón "Faltantes · N" en Distribuidoras) es el **resumen**: una fila por distribuidora con "N para pedir · M ya pedidos" que lleva a su pestaña, el grupo **Sin distribuidora** para asignarles una, y el buscador sobre todos. Lista vacía: botón para cargar los que ya estaban desactivados.
  - **WhatsApp** (parte 3): **Enviar por WhatsApp** en un pedido pendiente con productos o nota, y **Mandar lista** en "Para pedir" (la lista sin cargar el pedido). `EnviarWhatsapp.tsx` abre `waLink` (nueva pestaña) con el texto de `mensajeDePedido` (`mensajeWhatsapp.ts`: saludo, día de entrega si hay, "• 24 x Producto", nota, "¡Gracias!"); se revisa y se manda desde WhatsApp. Sin teléfono, el botón dice "Falta el teléfono" y lleva a editar la distribuidora.
  - Fila (`FaltanteFila.tsx`, compartida): cantidad (`CeldaNumero`), distribuidora (cambiarla lo pasa a la lista de otra) y ✕ (el producto sigue desactivado). Query `['faltantes']` / `['faltantes', distribuidorId]` con `staleTime: 0` (`providers.tsx`): cambian desde cualquier pantalla.
- **WhatsApp** (`lib/format.ts` → `toWhatsappNumber`): si el teléfono empieza con `+` (formato internacional que guarda la tienda desde 2026-10) se usa tal cual; si no, se asume argentino como siempre.

## Modo práctica y recorrido guiado (2026-12-21, pedido del usuario)

Para que quien usa el panel aprenda una función nueva sin tocar datos reales: las mismas pantallas, con productos y ventas de ejemplo.

- `lib/practica/estado.ts` prende el modo **por pestaña** (`sessionStorage`); se entra y se sale **recargando** la página, para no mezclar datos en la caché de React Query. Vence solo a las 2 horas.
- `request<T>` le pasa todo a `lib/practica/api.ts`, que imita las rutas que usa el recorrido. **Lo que no está imitado da error, nunca va al server**; solo pasan la sesión, los comentarios y las lecturas del menú y de pedidos nuevos (la alarma tiene que sonar igual). Si el recorrido usa una ruta nueva, agregarla ahí. El archivo se publica con el panel: nada de costos reales.
- `components/practica/`: `pasosStock.tsx` (los pasos, qué resaltar y cuándo está hecho), `GuiaStock.tsx` (cartel, recuadro y comentarios), `AvisosPractica.tsx` (franja "MODO PRÁCTICA" y aviso "Nuevo: control de stock", que se guarda por navegador). Los pasos buscan elementos por texto o `aria-label`: si cambian en esas pantallas, actualizar el paso.
- Se puede repetir desde Stock → **Practicar**. Los comentarios se leen en `/stock/comentarios` (botón en Stock cuando hay alguno).

## `lib/api.ts`

- Un `interface X` por recurso + un objeto `x` con las funciones (`getAll`, `getById`, `create`, `update`, ...) usando el helper genérico `request<T>`.
- Recursos que pueden crecer mucho devuelven `PaginatedResponse<T>` (`{data, meta: {total, page, limit, totalPages}}`), igual que `products.getAll`.
- No modificar `request<T>` — ya maneja token, JSON vs FormData, errores y el modo práctica.

## Componentes UI reutilizables (`components/ui/`)

- `ConfirmModal.tsx` — confirmación de acciones destructivas/sensibles.
- `ToggleSwitch.tsx` — para campos `isActive` (dar de baja/alta), con mutation + invalidate simple (no hace falta el patrón optimista de `productos/page.tsx` salvo que la acción se dispare muy seguido).
- Modales de búsqueda (`ProductSearchModal.tsx`, `ClienteSearchModal.tsx`) — mismo esqueleto clonable para un recurso nuevo: input con foco automático, `useQuery` paginado, cierre con Escape/click-afuera, `onSelect`/`onClose` como props. Copiar y cambiar el `queryFn` + el render de cada fila.

## Sidebar (`components/layout/Sidebar.tsx`)

Agregar un objeto `{ href, label, icon, key? }` al array `NAV` (ícono de `@phosphor-icons/react`). `key` es opcional: la tecla F que lleva a la sección con una sola tecla (hoy F3–F9 están tomadas; F1, F2 y F10 son de Ventas, donde además F3 elige PedidosYa y otra vez F3 cobra, y F4 es consumo interno si el ticket tiene productos (si no, abre Pedidos); F11/F12 se dejan al navegador, así que una sección nueva va sin tecla salvo que se reordene). No hace falta tocar la lógica de `isActive`.

## Logo y diseño en Figma

- El logo es el mismo archivo que el de la tienda: `public/logo.png` = `client/public/logo.png`. Si cambia, reemplazarlo en los dos repos. La pestaña usa `/logo.png` (declarado en `app/layout.tsx`; no hay `favicon.ico`).
- El diseño (sistema de diseño + pantallas de la tienda y del panel) está en Figma. Link, estructura y cómo exportar pantallas nuevas: `docs/figma/README.md`.

## Deploy

Automático: `git push origin main` dispara el deploy en Vercel. **Siempre confirmar con el usuario antes de pushear** (afecta producción directamente, no hay ambiente de staging).

## Antes de dar por terminado

1. `npx tsc --noEmit` limpio.
2. `npm run build` limpio (revisar que las rutas nuevas aparezcan en el resumen de rutas del build).
3. Si el cambio requiere backend nuevo, verificar primero que el endpoint responda como se espera (ver `server/PROJECT_PATTERNS.md`) antes de dar la parte de frontend por probada.
