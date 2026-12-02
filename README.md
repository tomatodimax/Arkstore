# ARK Store

Tienda de electrónica y panel de operaciones en React, Vite, Tailwind y Supabase.

## Desarrollo local

Requisitos: Node.js 22.12 o posterior, npm y un proyecto Supabase. Para ejecutar Supabase localmente también se necesita Docker y la CLI de Supabase.

1. Ejecuta `npm ci`.
2. Copia `.env.example` a `.env.local` y configura la URL y la clave publicable de Supabase.
3. En local, ejecuta `supabase start` y `supabase db reset` sobre la base de desarrollo. El segundo comando reemplaza sus datos locales. Para las Edge Functions, ejecuta `supabase functions serve`.
4. Ejecuta `npm run dev`. La tienda está en `/` y el panel en `/admin`.

La clave de servicio se usa exclusivamente en Edge Functions. Mantén deshabilitado el registro abierto en Supabase Auth.

## Primer propietario

Crea la cuenta inicial en Supabase Auth y copia su UUID. Desde el editor SQL del proyecto aplica este registro inicial una sola vez, usando el UUID de esa cuenta:

```sql
insert into ark.staff (id, owner)
values ('UUID_DE_LA_CUENTA', true);
```

Desde **Usuarios** el propietario puede crear las demás cuentas y asignar permisos por vista y acción. Configura también el número de WhatsApp de la tienda en **Configuración** antes de habilitar pedidos públicos.

## Operación

- Crea el producto y sus colores con SKU y galería independientes. Publica solo los productos aprobados.
- Una compra crea entradas separadas con su costo real. En cada renglón de venta elige la entrada física utilizada. Si vendes desde dos entradas, divide las unidades en dos renglones.
- Los pedidos web permanecen pendientes hasta que se atienden. **Preparar venta** carga sus renglones y **Confirmar venta** registra el movimiento de inventario.
- Registra el crédito directo con cliente identificado y sus cuotas. Registra como cobro confirmado el dinero recibido y usa **Por cobrar** para los saldos de crédito o contra entrega. La liquidación contra entrega se aplica por el importe bruto cobrado si el transportista dedujo su comisión, que se registra como gasto aparte.
- El estado de resultados incluye una estimación configurable del Régimen de Pequeño Contribuyente. La referencia FEL se captura manualmente. Los datos operativos se cargan en GTQ.
- Sube al almacenamiento del catálogo únicamente recursos comerciales destinados a publicación. Archivos, contratos o documentos internos no pertenecen al bucket de medios.

## Publicación

Aplica la migración al proyecto Supabase de destino y despliega las funciones `place-order` e `invite-staff`. Configura la clave pública del proyecto y ejecuta `npm run build`. Sirve `dist/` con una regla que resuelva las rutas de la SPA a `index.html`. Prueba acceso, inventario, liquidación y pedidos con un proyecto de pruebas antes de abrir la tienda.

El catálogo empieza vacío. El logotipo, los productos, el contacto y el WhatsApp se configuran con los datos del negocio.
