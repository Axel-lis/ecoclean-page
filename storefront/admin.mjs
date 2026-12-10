import { $, element, api, onForm, moneyInput } from '/assets/store.mjs';
import { seedCatalog, formatMoney, quoteCart } from '/domain/commerce.mjs';
import { createOwnerDraft } from '/domain/tools.mjs';

let state, selectedId = null, nextBefore = null;
const form = $('#product-form');
const lines = value => String(value || '').split('\n').map(item => item.trim()).filter(Boolean);
function field(name, value) { form.elements.namedItem(name).value = value ?? ''; }
function variantRow(v = { id: '', label: '', priceMinor: null, stock: null }) {
  const row = element('fieldset', '', { 'data-variant': '' });
  row.append(element('legend', v.label || 'Nueva presentación'));
  for (const [name, label, value, type] of [
    ['id', 'Identificador estable', v.id, 'text'], ['label', 'Nombre de presentación', v.label, 'text'],
    ['price', 'Precio en ARS (vacío si desconocido)', v.priceMinor === null ? '' : (v.priceMinor / 100).toFixed(2), 'text'],
    ['stock', 'Unidades en stock (vacío si desconocido)', v.stock ?? '', 'number'],
  ]) {
    const labelNode = element('label', label);
    const input = element('input', '', { 'data-field': name, type, value: String(value), ...(type === 'number' ? { min: '0', step: '1', max: '100000000' } : {}) });
    if (name === 'id' && v.id) input.readOnly = true;
    labelNode.append(input); row.append(labelNode);
  }
  $('#variants').append(row);
}
function fill(p) {
  form.reset(); selectedId = p.id || null;
  for (const name of ['id', 'slug', 'name', 'category', 'description', 'image']) field(name, p[name]);
  form.elements.id.readOnly = Boolean(selectedId);
  form.elements.active.checked = p.active;
  $('#variants').replaceChildren(); p.presentations.forEach(variantRow);
  for (const key of ['applications', 'compatible', 'incompatible', 'instructions', 'precautions', 'faq']) field(key, p.knowledge[key].join('\n'));
  field('source', p.knowledge.source); field('reviewedAt', p.knowledge.reviewedAt);
  form.elements.approved.checked = p.knowledge.approved;
}
function choices() {
  $('#product-choice').replaceChildren(...state.products.map(p => element('option', p.name, { value: p.id })));
  const p = state.products.find(item => item.id === selectedId) || state.products[0];
  if (p) { $('#product-choice').value = p.id; fill(p); }
}
async function refresh() {
  state = await api('/api/admin/catalog');
  $('#login-form').hidden = true; $('#owner-panel').hidden = false;
  choices();
  $('#settings-form').elements.whatsappNumber.value = state.settings.whatsappNumber;
  $('#settings-form').elements.deliveryMethods.value = state.settings.deliveryMethods.join('\n');
  const metrics = await api('/api/admin/metrics');
  $('#metrics').replaceChildren(...[
    `Productos activos: ${state.products.filter(p => p.active).length}`,
    `Presentaciones agotadas: ${state.products.flatMap(p => p.presentations).filter(v => v.stock === 0).length}`,
    `Solicitudes generadas: ${metrics.orders}`, `Ventas registradas: ${metrics.sales}`,
    `Importe de ventas registradas: ${formatMoney(metrics.revenueMinor)}`,
    `Confirmados: ${metrics.orderStatuses.owner_confirmed || 0}. Entregados: ${metrics.orderStatuses.delivered || 0}.`,
  ].map(value => element('p', value)));
  for (const product of metrics.products) $('#metrics').append(element('p', `${state.products.find(p => p.id === product.productId)?.name || product.productId}: ${product.views} consultas de ficha, ${product.cartAdds} acciones de agregar al carrito (contadores opcionales, no ventas).`));
  await loadOrders();
  await loadContent();
  const audit = await api('/api/admin/audit?limit=20');
  $('#owner-audit').replaceChildren(...audit.items.map(item => {
    const section = element('section', '', { class: 'order' });
    const operations = { catalog_edit: 'Catálogo actualizado', sale_recorded: 'Venta registrada', order_status: 'Estado de pedido actualizado', content_saved: 'Contenido guardado' };
    section.append(element('h3', operations[item.operation] || item.operation), element('p', item.createdAt));
    for (const change of item.details.stockAndPrice || []) {
      const p = state.products.find(p => p.id === change.productId);
      section.append(element('p', `${p?.name || change.productId} · ${change.presentationId}: stock ${change.before?.stock ?? 'desconocido'} → ${change.after.stock ?? 'desconocido'}; precio ${formatMoney(change.before?.priceMinor ?? null)} → ${formatMoney(change.after.priceMinor)}`));
    }
    return section;
  }));
}
onForm('#login-form', async data => {
  await api('/api/admin/login', { method: 'POST', body: { key: data.get('key') } });
  $('#login-form').reset(); await refresh();
}, '#login-result');
$('#logout').addEventListener('click', async () => {
  try { await api('/api/admin/logout', { method: 'POST' }); location.reload(); }
  catch (error) { $('#order-result').textContent = error.message; }
});
$('#product-choice').addEventListener('change', event => fill(state.products.find(p => p.id === event.target.value)));
$('#new-product').addEventListener('click', () => fill({ ...structuredClone(seedCatalog[0]), id: '', slug: '', name: '', image: null, active: false }));
$('#add-variant').addEventListener('click', () => variantRow());
onForm('#product-form', async data => {
  const presentations = [...document.querySelectorAll('[data-variant]')].map(row => {
    const value = name => row.querySelector(`[data-field=${name}]`).value;
    return { id: value('id'), label: value('label'), priceMinor: moneyInput(value('price')), stock: value('stock') === '' ? null : Number(value('stock')) };
  });
  const knowledge = { approved: data.has('approved'), source: data.get('source'), reviewedAt: data.get('reviewedAt') || null };
  for (const key of ['applications', 'compatible', 'incompatible', 'instructions', 'precautions', 'faq']) knowledge[key] = lines(data.get(key));
  const product = { id: data.get('id'), slug: data.get('slug'), name: data.get('name'), category: data.get('category'), description: data.get('description'), image: data.get('image') || null, active: data.has('active'), presentations, knowledge, updatedAt: new Date().toISOString() };
  const products = selectedId ? state.products.map(p => p.id === selectedId ? product : p) : [...state.products, product];
  const result = await api('/api/admin/catalog', { method: 'PUT', body: { ...state, products } });
  state = result; selectedId = product.id; await refresh(); $('#product-result').textContent = 'Producto guardado. El catálogo público ya usa estos datos.';
}, '#product-result');
onForm('#settings-form', async data => {
  state = await api('/api/admin/catalog', { method: 'PUT', body: { ...state, settings: { whatsappNumber: data.get('whatsappNumber'), deliveryMethods: lines(data.get('deliveryMethods')) } } });
  $('#settings-result').textContent = 'Contacto y entregas guardados.';
}, '#settings-result');
$('#owner-draft').addEventListener('click', () => {
  try { $('#draft-text').value = createOwnerDraft({ productId: selectedId, kind: 'social' }, state.products).text; }
  catch (error) { $('#draft-text').value = error.message; }
});
function operation(label, action, confirmation = null) {
  const button = element('button', label, { type: 'button', class: 'secondary' });
  button.addEventListener('click', async () => {
    if (confirmation && !window.confirm(confirmation)) return;
    button.disabled = true;
    try { await action(); await refresh(); $('#order-result').textContent = 'Operación registrada.'; }
    catch (error) { $('#order-result').textContent = error.message; }
    finally { button.disabled = false; }
  }); return button;
}
const statuses = { requested: 'Solicitud generada', owner_confirmed: 'Confirmado por la propietaria', delivered: 'Entregado', cancelled: 'Cancelado' };
async function loadOrders(before = null) {
  const page = await api('/api/admin/orders?limit=20' + (before ? `&before=${before}` : ''));
  if (!before) $('#owner-orders').replaceChildren();
  for (const order of page.items) {
    const section = element('section', '', { class: 'order' });
    section.append(element('h3', `Solicitud ${order.id} · ${statuses[order.status]}`), element('pre', order.message));
    for (const [status, label] of [['owner_confirmed', 'Confirmar pedido'], ['delivered', 'Registrar entrega'], ['cancelled', 'Cancelar solicitud']]) {
      const allowed = (order.status === 'requested' && ['owner_confirmed', 'cancelled'].includes(status)) || (order.status === 'owner_confirmed' && ['delivered', 'cancelled'].includes(status));
      if (allowed) section.append(operation(label, () => api(`/api/admin/orders/${order.id}`, { method: 'PATCH', body: { status } }), `¿${label}? Esta acción queda registrada.`));
    }
    if (order.status === 'delivered') {
      try {
        const current = quoteCart(order.quote.lines, state.products);
        const reviewedVersion = state.version;
        section.append(element('p', `Importe según catálogo actual: ${formatMoney(current.totalMinor)}. Revisalo antes de registrar la venta.`));
        section.append(operation('Registrar venta e inventario', () => api('/api/admin/sales', { method: 'POST', body: { orderId: order.id, version: reviewedVersion } }), `¿Registrar la venta de ${formatMoney(current.totalMinor)} y descontar stock? Usamos el catálogo revisado, no una prueba de pago.`));
      } catch { section.append(element('p', 'Revisá las presentaciones y el inventario actual antes de registrar la venta.')); }
    }
    $('#owner-orders').append(section);
  }
  nextBefore = page.nextBefore; $('#more-orders').hidden = nextBefore === null;
}
$('#more-orders').addEventListener('click', async () => {
  try { await loadOrders(nextBefore); } catch (error) { $('#order-result').textContent = error.message; }
});
refresh().catch(error => { $('#login-result').textContent = error.message; });

let editorial = [], contentVersion = 0;
function fillContent(item = null) {
  const form = $('#content-form'); form.reset(); contentVersion = item?.version || 0;
  form.elements.id.readOnly = Boolean(item);
  if (!item) return;
  for (const name of ['id', 'kind', 'title', 'body', 'status', 'source', 'reviewedAt', 'startsAt', 'endsAt']) form.elements.namedItem(name).value = item[name] || '';
  form.elements.productIds.value = item.productIds.join(', ');
  form.elements.consent.checked = item.consent;
}
async function loadContent() {
  editorial = (await api('/api/admin/content?limit=100')).items;
  $('#content-choice').replaceChildren(element('option', 'Nuevo borrador', { value: '' }), ...editorial.map(item => element('option', `${item.title} · ${item.status === 'draft' ? 'Borrador' : 'Publicado'}`, { value: item.id })));
}
$('#content-choice').addEventListener('change', event => fillContent(editorial.find(item => item.id === event.target.value)));
onForm('#content-form', async data => {
  const body = Object.fromEntries(['id', 'kind', 'title', 'body', 'status', 'source'].map(name => [name, data.get(name)]));
  for (const name of ['reviewedAt', 'startsAt', 'endsAt']) body[name] = data.get(name) || null;
  body.productIds = String(data.get('productIds')).split(',').map(item => item.trim()).filter(Boolean);
  body.consent = data.has('consent'); body.version = contentVersion;
  if (body.status === 'published' && !window.confirm('¿Publicar este contenido revisado? Comprobá fuentes, datos comerciales y consentimientos.')) return;
  const saved = await api('/api/admin/content', { method: 'PUT', body });
  await loadContent(); $('#content-choice').value = saved.id; fillContent(saved);
  $('#content-result').textContent = saved.status === 'draft' ? 'Borrador privado guardado.' : 'Contenido publicado con revisión registrada.';
}, '#content-result');
