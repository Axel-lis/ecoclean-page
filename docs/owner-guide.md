# Manual de administración EcoClean

Esta versión funciona localmente con una base privada en el servidor. No está desplegada en producción. No modifica la página pública actual ni publica en redes sociales.

## Ingresar

Abrí `/admin` en la dirección configurada por la persona responsable de la instalación. Usá tu clave privada guardada en un administrador de contraseñas. No hay una contraseña inicial compartida. Cerrar sesión invalida la sesión en el servidor.

## Completar productos

1. Elegí un producto o usá **Crear producto**. Los identificadores son estables: no los reutilices para productos distintos. La URL de una ficha debe mantenerse estable si se utiliza en etiquetas.
2. Completá nombre, categoría y descripción verificable. Las fotografías disponibles son las existentes; el ácido cítrico no utiliza la fotografía de alumbre. La carga de nuevas fotografías todavía no está habilitada.
3. Agregá presentaciones con identificadores propios. Precio y stock vacíos significan desconocidos. Precio0 significa realmente gratuito; stock0 significa agotado.
4. Completá aplicaciones, materiales, instrucciones y precauciones únicamente con información revisada. Indicá fuente y fecha antes de aprobar una ficha técnica. No supongas que una aprobación valida mezclas o seguridad para niños, mascotas o alergias.
5. Guardá. Si otra sesión cambió el catálogo, la operación se rechaza para evitar sobrescribir cambios. Recargá y revisá antes de guardar nuevamente.

Desactivar **Publicar producto** lo retira del catálogo sin borrar su historial. No se eliminan presentaciones existentes; para retirarlas, marcá stock0 o desactivá el producto. La administración guarda datos en el servidor, no en localStorage.

## Atender solicitudes y registrar ventas

- **Solicitud generada:** una persona preparó una consulta. No prueba que haya enviado WhatsApp.
- **Confirmado por la propietaria:** registrás manualmente el acuerdo con la persona.
- **Entregado:** registrás la entrega. Todavía no registra ingresos.
- **Registrar venta e inventario:** acción separada, con confirmación. Revisá el importe actual mostrado. Si el catálogo cambió después de esa revisión, la venta se rechaza sin descontar stock. Precio y stock deben estar confirmados.

Una venta se registra una sola vez por solicitud. Repetir la misma operación no vuelve a descontar stock. No se implementaron devoluciones ni anulaciones de ventas: no alteres archivos de la base para simularlas. El historial muestra cambios de precio, stock y operaciones administrativas.

## Contenido y promociones

Guías, promociones, kits comerciales y testimonios pueden guardarse como **borradores privados**. Publicar requiere fuente y fecha de revisión; un testimonio también exige consentimiento real. No uses ejemplos ficticios como contenido comercial. Las promociones no aplican descuentos automáticamente: publican sus condiciones revisadas, mientras el catálogo conserva los precios que confirmaste. Las fechas de vigencia se evalúan en UTC.

Las guías publicadas aparecen en `/guias`. Indicá identificadores de productos reales para relacionarlas. Los borradores del asistente interno son plantillas editables: revisalas antes de utilizarlas; no publican automáticamente en Instagram o WhatsApp.

## Métricas y exportaciones

Las solicitudes, ventas e importes provienen de registros reales del servidor. Los contadores opcionales de fichas/carrito son agregados, pueden ser inexactos y no representan ventas. No guardan conversaciones ni identifican visitantes.

CSV y JSON descargan páginas de hasta50 pedidos por defecto; no son por sí solos una exportación completa. Pedí ayuda técnica para seguir los cursores en catálogos de operaciones grandes. Para un backup completo y su restauración segura, seguí [el procedimiento de recuperación](recovery.md). Guardá los archivos de forma privada: pueden contener comentarios de clientes.

## Pendiente antes de publicar

Confirmar WhatsApp, identidad legal, horarios, entregas y condiciones comerciales; completar precios/stock reales y fichas aprobadas; revisar privacidad y obligaciones legales. QR, nuevas imágenes y producción gratuita necesitan las verificaciones indicadas en el registro del proyecto. El asistente deriva a atención humana mientras no existan fichas suficientes.
