import { formatMoney, seedCatalog } from '../src/domain/commerce.mjs';

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const e = escapeHtml;
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const options = values => values.map(value => `<option value="${e(value)}">${e(value)}</option>`).join('');
const input = (name, label, type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" ${extra}></label>`;
const area = (name, label) => `<label>${label}<textarea name="${name}" rows="3"></textarea></label>`;
const picture = p => {
  if (!p.image) return '<div class="photo-pending">Fotografía pendiente de confirmación</div>';
  const highWidth = ['bicarbonato.jpg', 'tierra.jpg'].includes(p.image) ? 768 : 960;
  return `<img src="/images/${e(p.image)}" srcset="/images/${e(p.image.replace('.jpg', '-480.jpg'))} 480w, /images/${e(p.image.replace('.jpg', '-960.jpg'))} ${highWidth}w" sizes="(max-width:650px) 90vw, 530px" width="520" height="360" alt="${e(p.name)}" loading="lazy">`;
};
function productCard(p) {
  const prices = p.presentations.map(v => v.priceMinor).filter(v => v !== null);
  return `<article class="product">${picture(p)}<div><h3><a href="/productos/${e(p.slug)}">${e(p.name)}</a></h3><p>${e(p.description)}</p><p>${prices.length ? `Desde ${e(formatMoney(Math.min(...prices)))}` : 'Precio a consultar'}</p><a class="button secondary" href="/productos/${e(p.slug)}">Ver ficha y presentaciones</a></div></article>`;
}
function addForm(p) {
  return `<form data-add="${e(p.id)}" class="stack">
    <label>Presentación<select name="presentationId">${p.presentations.length ? p.presentations.map(v => `<option value="${e(v.id)}" ${v.stock === 0 ? 'disabled' : ''}>${e(v.label)} — ${e(formatMoney(v.priceMinor))} — ${v.stock === null ? 'Stock a confirmar' : v.stock === 0 ? 'Sin stock' : `Stock informado: ${v.stock}`}</option>`).join('') : '<option value="">Presentación a confirmar</option>'}</select></label>
    ${input('quantity', 'Cantidad', 'number', 'min="1" max="99" step="1" value="1" required')}
    <button ${p.presentations.length && p.presentations.every(v => v.stock === 0) ? 'disabled' : ''}>Agregar al pedido</button>
    <p role="status" class="feedback"></p></form>`;
}
function knowledge(p) {
  const k = p.knowledge;
  if (!k.approved) return '<h2>Ficha técnica pendiente</h2><p>No tenemos instrucciones verificadas publicadas para este producto. Consultá a EcoClean antes de elegir una aplicación, superficie o dosificación.</p>';
  return [['applications', 'Aplicaciones'], ['compatible', 'Superficies compatibles'], ['incompatible', 'Superficies incompatibles'], ['instructions', 'Modo de uso'], ['precautions', 'Precauciones'], ['faq', 'Preguntas frecuentes']].map(([key, title]) => `<section><h2>${title}</h2>${k[key]?.length ? `<ul>${k[key].map(item => `<li>${e(item)}</li>`).join('')}</ul>` : '<p>Información no publicada.</p>'}</section>`).join('') + `<p class="note">Ficha aprobada por la propietaria. Fuente: ${e(k.source)}. Revisión: ${e(k.reviewedAt)}.</p>`;
}
function tools() {
  return `<section id="assistant" class="section"><span class="eyebrow">EcoClean Asistente · sin API externa</span><h2>Decinos qué querés limpiar y te recomendamos</h2>
    <p>Contanos el material y el problema. Solo recomendamos aplicaciones con fichas aprobadas; si falta información, te ayudamos a consultar a EcoClean.</p>
    <form id="assistant-form" class="stack">${area('message', '¿Qué querés limpiar?')}<button>Consultar al asistente</button></form><div id="assistant-result" role="status"></div></section>
    <section id="kits" class="section"><h2>Armá tu kit EcoClean</h2><form id="kit-form" class="stack">
    ${input('goals', 'Necesidades (separadas por comas)', 'text', 'placeholder="grasa, sarro"')}
    ${input('surfaces', 'Materiales (separados por comas)', 'text', 'placeholder="cerámica, vidrio"')}
    ${input('budget', 'Presupuesto en ARS (opcional)', 'text', 'inputmode="decimal"')}
    <label>Productos que ya tenés<select name="owned" multiple size="4" data-product-options></select></label><button>Buscar opciones verificadas</button></form><div id="kit-result" role="status"></div></section>
    <section id="calculator" class="section"><h2>Calculá costos, sin suponer rendimientos</h2><p>Ingresá datos propios. Esta herramienta no indica diluciones ni certifica rendimientos.</p>
    <form id="calculator-form" class="form-grid">${input('price', 'Precio por unidad en ARS (opcional)', 'text', 'inputmode="decimal"')}${input('units', 'Unidades', 'number', 'min="1" max="10000" value="1" required')}${input('liters', 'Litros totales preparados (opcional)', 'number', 'min="0.01" max="100000" step="0.001"')}${input('applications', 'Aplicaciones totales (opcional)', 'number', 'min="1" max="1000000" step="1"')}<button>Calcular costos</button></form><div id="calculator-result" role="status"></div></section>
    <section id="planner" class="section"><h2>Organizá tu rutina</h2><p>Elegí tus tareas y el tiempo disponible. El plan no incluye mezclas ni procedimientos químicos.</p>
    <form id="planner-form" class="form-grid">${input('rooms', 'Ambientes separados por comas', 'text', 'value="Cocina, Baño" required')}<label>Tarea<select name="task">${options(['Ordenar', 'Barrer', 'Aspirar', 'Limpiar', 'Revisar', 'Ventilar'])}</select></label><label>Frecuencia<select name="frequency"><option value="daily">Diaria</option><option value="weekly">Semanal</option><option value="monthly">Mensual</option></select></label>${input('minutes', 'Minutos por tarea', 'number', 'min="1" max="480" value="10" required')}${input('dailyMinutes', 'Minutos disponibles por día', 'number', 'min="1" max="480" value="30" required')}<button>Generar rutina</button></form><pre id="planner-result" role="status"></pre><button id="print-plan" type="button" class="secondary">Imprimir</button> <button id="download-plan" type="button" class="secondary">Descargar texto</button></section>`;
}
function cart(settings) {
  return `<h1>Revisá tu pedido</h1><p>Guardamos temporalmente los productos en este navegador, no tus comentarios. No reservamos stock ni confirmamos compras.</p>
    <div id="cart-lines"></div><form id="checkout-form" class="stack"><label>Entrega<select name="delivery"><option value="">A coordinar con EcoClean</option>${options(settings.deliveryMethods)}</select></label>${area('comments', 'Comentarios (opcional, hasta 500 caracteres)')}<button>Revisar con el catálogo actual</button></form><div id="checkout-result" role="status"></div><a href="/tienda">Seguir mirando productos</a>`;
}
function admin() {
  return `<h1>Administración EcoClean</h1><p>Los datos comerciales se guardan en el servidor. No compartas tu clave ni los archivos de pedidos.</p>
    <form id="login-form" class="stack">${input('key', 'Clave privada de administración', 'password', 'required autocomplete="current-password" maxlength="128"')}<button>Ingresar</button><p role="status" id="login-result"></p></form>
    <section id="owner-panel" hidden><div class="actions"><button id="logout" class="secondary">Cerrar sesión</button><a href="/api/admin/backup" download>Descargar página de backup</a><a href="/api/admin/export" download>Exportar página CSV</a></div><p class="note">Exportaciones paginadas: hasta 50 pedidos por descarga. Ver el manual antes de usarlas como backup completo.</p>
    <h2>Actividad real</h2><div id="metrics"></div><p>Las solicitudes no son ventas. Los clics no prueban mensajes enviados. Las ventas se registran manualmente después de la entrega.</p>
    <h2>Productos y fichas</h2><label>Elegí un producto<select id="product-choice"></select></label><button id="new-product" class="secondary">Crear producto</button>
    <form id="product-form" class="stack">${input('id', 'Identificador estable', 'text', 'required pattern="[a-z0-9-]+"')}${input('slug', 'Nombre en la URL', 'text', 'required pattern="[a-z0-9-]+"')}${input('name', 'Nombre del producto', 'text', 'required maxlength="120"')}${input('category', 'Categoría', 'text', 'required maxlength="80"')}${area('description', 'Descripción comercial')}
    <label>Fotografía existente<select name="image"><option value="">Sin fotografía</option>${options(seedCatalog.map(p => p.image).filter(Boolean))}</select></label><label><input type="checkbox" name="active"> Publicar producto</label>
    <fieldset><legend>Presentaciones, precios y stock</legend><p>Dejá precio o stock vacío si no lo conocés. Precio cero significa realmente gratuito; stock cero significa agotado.</p><div id="variants"></div><button id="add-variant" type="button" class="secondary">Agregar presentación</button></fieldset>
    <fieldset><legend>Ficha técnica y aprobación</legend><p>No copies instrucciones históricas sin verificar. Una línea por dato; cualquier consejo requiere fuente y revisión humana.</p>
    ${['applications', 'compatible', 'incompatible', 'instructions', 'precautions', 'faq'].map((key, i) => area(key, ['Aplicaciones', 'Materiales compatibles', 'Materiales incompatibles', 'Instrucciones verificadas', 'Precauciones', 'Preguntas frecuentes'][i])).join('')}${input('source', 'Fuente de la ficha')}${input('reviewedAt', 'Fecha de revisión', 'date')}<label><input type="checkbox" name="approved"> Revisé y apruebo esta ficha técnica</label></fieldset>
    <button>Guardar cambios del producto</button><p role="status" id="product-result"></p></form>
    <h2>Borradores de contenido</h2><p>Son plantillas editables, no publicaciones ni asesoramiento químico aprobado.</p><button id="owner-draft" class="secondary">Preparar borrador del producto elegido</button><label>Borrador editable<textarea id="draft-text" rows="6"></textarea></label>
    <h2>Contacto y entregas</h2><form id="settings-form" class="stack">${input('whatsappNumber', 'Número de WhatsApp con país (solo dígitos)', 'text', 'required pattern="[0-9]{8,15}"')}${area('deliveryMethods', 'Modalidades de entrega (una por línea)')}<button>Guardar contacto y entregas</button><p role="status" id="settings-result"></p></form>
    <h2>Guías, promociones, kits y testimonios reales</h2><p>Guardá borradores primero. Publicar requiere fuente y fecha de revisión; los testimonios también requieren consentimiento. No ingreses ejemplos ficticios como contenido comercial.</p>
    <label>Contenido existente<select id="content-choice"><option value="">Nuevo borrador</option></select></label>
    <form id="content-form" class="stack">${input('id', 'Identificador estable del contenido', 'text', 'required pattern="[a-z0-9-]+"')}<label>Tipo<select name="kind"><option value="article">Guía educativa</option><option value="promotion">Promoción</option><option value="kit">Kit comercial</option><option value="testimonial">Testimonio real</option></select></label>${input('title', 'Título', 'text', 'required maxlength="160"')}${area('body', 'Contenido (texto, sin HTML)')}${input('source', 'Fuente o evidencia que revisaste')}${input('reviewedAt', 'Fecha de revisión', 'date')}${input('productIds', 'Productos relacionados (identificadores separados por comas)')}${input('startsAt', 'Inicio de promoción (fecha UTC, opcional)', 'date')}${input('endsAt', 'Fin de promoción (fecha UTC, opcional)', 'date')}<label><input name="consent" type="checkbox"> Tengo consentimiento para publicar este testimonio</label><label>Estado<select name="status"><option value="draft">Borrador privado</option><option value="published">Publicar contenido revisado</option></select></label><button>Guardar contenido</button><p id="content-result" role="status"></p></form>
    <h2>Solicitudes y ventas</h2><div id="owner-orders"></div><button id="more-orders" class="secondary" hidden>Ver siguientes solicitudes</button><p id="order-result" role="status"></p><h2>Actividad y cambios de inventario</h2><div id="owner-audit"></div></section>`;
}

export function renderPage(url, catalog, origin, content = []) {
  const { products, settings } = catalog;
  const path = url.pathname;
  let title = 'EcoClean · Productos de limpieza en Santa Rosa', body = '', status = 200, structured = null;
  if (path.startsWith('/productos/')) {
    const p = products.find(item => item.slug === path.slice(11));
    if (!p) { status = 404; title = 'Producto no encontrado'; body = '<h1>Producto no encontrado</h1><a href="/tienda">Volver al catálogo</a>'; }
    else {
      title = `${p.name} · EcoClean Santa Rosa`;
      body = `<nav aria-label="Ruta de navegación"><a href="/tienda">Catálogo</a> / ${e(p.name)}</nav><div class="detail">${picture(p)}<section><h1>${e(p.name)}</h1><p>${e(p.description)}</p>${addForm(p)}<a class="button secondary" href="https://wa.me/${e(settings.whatsappNumber)}?text=${encodeURIComponent(`Hola EcoClean, quiero consultar sobre ${p.name}.`)}" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a> <button type="button" id="share-product" class="secondary">Compartir ficha</button></section></div>${knowledge(p)}<h2>Seguí explorando</h2><a href="/tienda">Ver todos los productos</a>`;
      structured = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, url: origin + path, description: p.description, ...(p.image ? { image: origin + '/images/' + p.image } : {}) };
    }
  } else if (path === '/guias' || path.startsWith('/guias/')) {
    title = 'Guías y novedades · EcoClean';
    const articles = content.filter(item => item.kind === 'article');
    if (path === '/guias') body = `<h1>Guías EcoClean</h1><p>Contenido revisado por la propietaria. Las fichas de productos indican qué aplicaciones e instrucciones están aprobadas.</p>${articles.length ? articles.map(item => `<article><h2><a href="/guias/${e(item.id)}">${e(item.title)}</a></h2></article>`).join('') : '<p>Todavía no hay guías publicadas. Consultá las fichas o escribinos si necesitás orientación.</p>'}`;
    else {
      const article = articles.find(item => item.id === path.slice(7));
      if (!article) { status = 404; body = '<h1>Guía no encontrada</h1>'; }
      else {
        title = `${article.title} · EcoClean`;
        body = `<a href="/guias">Todas las guías</a><article><h1>${e(article.title)}</h1><pre>${e(article.body)}</pre><p>Fuente revisada: ${e(article.source)}. Revisión: ${e(article.reviewedAt)}.</p></article><h2>Productos relacionados</h2>${products.filter(p => article.productIds.includes(p.id)).map(p => `<p><a href="/productos/${e(p.slug)}">${e(p.name)}</a></p>`).join('')}`;
      }
    }
  } else if (path === '/carrito') { title = 'Tu pedido · EcoClean'; body = cart(settings); }
  else if (path === '/admin') { title = 'Administración · EcoClean'; body = admin(); }
  else if (path === '/privacidad') {
    title = 'Privacidad y pedidos · EcoClean';
    body = '<h1>Privacidad y pedidos</h1><p>Esta plataforma conserva productos de tu carrito durante hasta siete días en este navegador. Podés borrarlos desde el carrito. No utiliza fingerprinting ni guarda conversaciones del asistente.</p><p>Al generar una solicitud, guardamos sus productos, valores y comentarios para que EcoClean pueda atenderla. Evitá incluir datos sensibles. Abrir WhatsApp utiliza un servicio externo y no confirma una compra.</p><p>Los contadores opcionales de uso son agregados, pueden ser inexactos y nunca equivalen a ventas. Los pedidos y ventas los confirma la propietaria. Consultá por WhatsApp sobre acceso, corrección o eliminación de tus datos.</p><p>Identidad legal del responsable, plazos de conservación, condiciones de entrega y revisión jurídica pendientes de completar por la propietaria antes de habilitar producción. Este texto no está jurídicamente validado.</p>';
  } else if (['/', '/tienda'].includes(path)) {
    const query = (url.searchParams.get('q') || '').slice(0, 120).toLocaleLowerCase('es');
    const category = url.searchParams.get('category') || '';
    const matching = products.filter(p => (!category || p.category === category) && `${p.name} ${p.description}`.toLocaleLowerCase('es').includes(query));
    body = `<section class="hero"><span class="eyebrow">Santa Rosa · La Pampa</span><h1>Elegí lo que necesitás. Consultá con confianza.</h1><p>Los productos de EcoClean, el contacto cercano de siempre. Precios, disponibilidad e instrucciones solo cuando contamos con información confirmada.</p><a class="button" href="#catalog">Explorar productos</a> <a class="button secondary" href="#assistant">Necesito orientación</a></section>
    <section id="catalog" class="section"><h2>Catálogo EcoClean</h2><form action="/tienda" class="search">${input('q', 'Buscar productos', 'search', `value="${e(url.searchParams.get('q') || '')}" maxlength="120"`)}<label>Categoría<select name="category"><option value="">Todas</option>${[...new Set(products.map(p => p.category))].map(c => `<option ${c === category ? 'selected' : ''}>${e(c)}</option>`).join('')}</select></label><button>Buscar</button></form><div class="products">${matching.map(productCard).join('') || '<p>No encontramos productos. Probá otro término o consultá con EcoClean.</p>'}</div></section>${tools()}<section class="section"><h2>Antes de elegir un producto</h2><p>Revisá su ficha y consultá cuando falte información. No asumimos compatibilidad con superficies delicadas ni seguridad para personas alérgicas, niños o mascotas.</p><p>El consumo consciente empieza por revisar qué tenés y comprar solo lo que necesitás.</p><h2>Encontranos en Santa Rosa</h2><p>Avda. Uruguay 785, Santa Rosa, La Pampa. Dirección de la web original; horarios y modalidades pendientes de confirmación.</p><a href="https://www.openstreetmap.org/?mlat=-36.625245&amp;mlon=-64.301545#map=18/-36.625245/-64.301545" target="_blank" rel="noopener noreferrer">Abrir mapa de ubicación</a></section>`;
  } else { status = 404; title = 'Página no encontrada'; body = '<h1>Página no encontrada</h1><a href="/tienda">Volver al catálogo</a>'; }
  if (['/', '/tienda'].includes(path)) for (const item of content.filter(item => ['promotion', 'testimonial', 'kit'].includes(item.kind))) {
    body += `<section class="section"><span class="eyebrow">${item.kind === 'promotion' ? 'Promoción de EcoClean' : item.kind === 'kit' ? 'Selección de EcoClean' : 'Testimonio con consentimiento'}</span><h2>${e(item.title)}</h2><pre>${e(item.body)}</pre>${products.filter(p => item.productIds.includes(p.id)).map(p => `<p><a href="/productos/${e(p.slug)}">${e(p.name)}</a></p>`).join('')}</section>`;
  }
  body += '<p><a href="/guias">Guías y conocimientos de EcoClean</a></p>';
  body += '<label class="note"><input id="analytics-consent" type="checkbox"> Compartir contadores anónimos de interés (opcional, sin conversaciones ni identificación)</label>';
  const data = products.map(p => ({ ...p, knowledge: p.knowledge.approved ? p.knowledge : { ...seedCatalog[0].knowledge } }));
  return { status, html: `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title><meta name="description" content="${e(title)}. Catálogo real, consultas y pedidos por WhatsApp en Santa Rosa, La Pampa."><link rel="canonical" href="${e(origin + path)}"><meta property="og:title" content="${e(title)}"><meta property="og:type" content="website"><meta property="og:url" content="${e(origin + path)}">${path === '/admin' || path === '/carrito' || status === 404 ? '<meta name="robots" content="noindex,nofollow">' : ''}<link rel="stylesheet" href="/assets/store.css">${structured ? `<script type="application/ld+json">${json(structured)}</script>` : ''}</head><body><a class="skip" href="#main">Saltar al contenido</a><header><a class="brand" href="/tienda">EcoClean</a><nav aria-label="Navegación principal"><a href="/tienda#catalog">Productos</a><a href="/tienda#assistant">Asistente</a><a href="/tienda#planner">Rutina</a><a href="/carrito">Mi pedido <span id="cart-count"></span></a></nav></header><main id="main">${body}</main><footer><strong>EcoClean · Santa Rosa, La Pampa</strong><p>La solicitud no confirma una compra. Coordiná condiciones, precio y disponibilidad con EcoClean.</p><a href="/privacidad">Privacidad y condiciones pendientes de revisión</a> · <a href="/admin">Administración</a></footer><script id="catalog-data" type="application/json">${json(data)}</script><script type="module" src="/assets/store.mjs"></script>${path === '/admin' ? '<script type="module" src="/assets/admin.mjs"></script>' : ''}<noscript><p>Podés consultar el catálogo y las fichas sin JavaScript. Para armar pedidos y usar herramientas, activá JavaScript o consultá directamente por WhatsApp.</p></noscript></body></html>` };
}
