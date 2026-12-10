import { quoteCart, formatMoney } from '/domain/commerce.mjs';
import { createAssistant } from '/domain/assistant.mjs';
import { buildKit, calculateCosts, createPlan, exportPlan } from '/domain/tools.mjs';

export const $ = selector => document.querySelector(selector);
export function element(tag, content = '', attrs = {}) {
  const item = document.createElement(tag);
  item.textContent = content;
  for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
  return item;
}
export function moneyInput(value) {
  if (value === '') return null;
  if (!/^\d{1,6}(?:[.,]\d{1,2})?$/.test(value)) throw new Error('Ingresá un importe sin separadores de miles, con hasta dos decimales.');
  const [major, minor = ''] = value.replace(',', '.').split('.');
  return Number(major) * 100 + Number(minor.padEnd(2, '0'));
}
export async function api(path, { method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(path, { method, credentials: 'same-origin', headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se pudo completar la operación.');
  return result;
}
export function onForm(selector, action, output) {
  const form = $(selector);
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit], button:not([type])');
    if (button) button.disabled = true;
    try { await action(new FormData(form), form); }
    catch (error) { $(output).textContent = error.message || 'No se pudo completar la operación.'; }
    finally { if (button) button.disabled = false; }
  });
}
const catalog = JSON.parse($('#catalog-data').textContent);
const storageKey = 'ecoclean-cart-v1';
let analyticsAllowed = false;
try { analyticsAllowed = localStorage.getItem('ecoclean-analytics') === 'yes'; } catch { /* Optional persistence is unavailable in some browsers. */ }
$('#analytics-consent').checked = analyticsAllowed;
$('#analytics-consent').addEventListener('change', event => {
  analyticsAllowed = event.target.checked;
  try { localStorage.setItem('ecoclean-analytics', analyticsAllowed ? 'yes' : 'no'); } catch { /* Current-page preference still applies. */ }
});
function track(name, productId) {
  if (analyticsAllowed) api('/api/events', { method: 'POST', body: { name, ...(productId ? { productId } : {}) } }).catch(() => {});
}
if (location.pathname.startsWith('/productos/')) {
  const currentProduct = catalog.find(p => '/productos/' + p.slug === location.pathname);
  if (currentProduct) track('product_view', currentProduct.id);
}
let cart = [];
let storageMessage = '';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
  if (saved && saved.expiresAt > Date.now() && saved.expiresAt < Date.now() + 8 * 86400000) {
    quoteCart(saved.items, catalog);
    cart = saved.items.map(({ productId, presentationId, quantity }) => ({ productId, presentationId, quantity }));
  } else localStorage.removeItem(storageKey);
} catch { storageMessage = 'No pudimos recuperar el carrito guardado. Podés comenzar otro pedido.'; }

function storeCart() {
  try {
    if (cart.length) localStorage.setItem(storageKey, JSON.stringify({ items: cart, expiresAt: Date.now() + 7 * 86400000 }));
    else localStorage.removeItem(storageKey);
  } catch { storageMessage = 'El navegador no permite guardar el carrito. Se conservará solo mientras esta página siga abierta.'; }
  if ($('#cart-count')) $('#cart-count').textContent = `(${cart.reduce((sum, row) => sum + row.quantity, 0)})`;
  if ($('#checkout-result')) $('#checkout-result').replaceChildren();
}
function add(row) {
  const wasEmpty = !cart.length;
  const result = quoteCart([...cart, row], catalog);
  cart = result.lines.map(({ productId, presentationId, quantity }) => ({ productId, presentationId, quantity }));
  storeCart();
  if (wasEmpty) track('cart_created');
  track('cart_added', row.productId);
}
for (const form of document.querySelectorAll('[data-add]')) form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  try {
    add({ productId: form.dataset.add, presentationId: data.get('presentationId') || null, quantity: Number(data.get('quantity')) });
    form.querySelector('.feedback').replaceChildren(element('span', storageMessage || 'Producto agregado. '), element('a', 'Revisar mi pedido', { href: '/carrito' }));
  } catch (error) { form.querySelector('.feedback').textContent = error.message; }
});
function renderCart() {
  const target = $('#cart-lines');
  if (!target) return;
  target.replaceChildren();
  if (!cart.length) { target.append(element('p', 'Tu pedido está vacío.'), element('a', 'Explorar el catálogo', { href: '/tienda' })); $('#checkout-form').hidden = true; return; }
  $('#checkout-form').hidden = false;
  for (const [index, row] of cart.entries()) {
    const p = catalog.find(item => item.id === row.productId);
    const line = element('section', '', { class: 'cart-line' });
    line.append(element('h2', p.name), element('p', p.presentations.find(v => v.id === row.presentationId)?.label || 'Presentación a confirmar'));
    const label = element('label', 'Cantidad');
    const quantity = element('input', '', { type: 'number', min: '1', max: '99', step: '1', value: String(row.quantity), 'aria-label': `Cantidad de ${p.name}` });
    quantity.addEventListener('change', () => {
      try { const next = cart.map((item, i) => i === index ? { ...item, quantity: Number(quantity.value) } : item); quoteCart(next, catalog); cart = next; storeCart(); renderCart(); }
      catch (error) { $('#checkout-result').textContent = error.message; quantity.value = row.quantity; }
    });
    label.append(quantity);
    const remove = element('button', `Quitar ${p.name}`, { type: 'button', class: 'secondary' });
    remove.addEventListener('click', () => { cart.splice(index, 1); storeCart(); renderCart(); });
    line.append(label, remove); target.append(line);
  }
  const quote = quoteCart(cart, catalog);
  target.append(element('p', quote.totalMinor === null ? 'Total pendiente de cotización.' : `Total orientativo: ${formatMoney(quote.totalMinor)}`));
}
storeCart(); renderCart();
if (storageMessage && $('#checkout-result')) $('#checkout-result').textContent = storageMessage;
let pendingIntent = '', pendingKey = '';
onForm('#checkout-form', async data => {
  if (!cart.length) throw new Error('Agregá un producto antes de generar la solicitud.');
  const body = { items: cart, delivery: data.get('delivery'), comments: data.get('comments') };
  const serialized = JSON.stringify(body);
  if (serialized !== pendingIntent) { pendingKey = crypto.randomUUID(); pendingIntent = serialized; }
  const result = await api('/api/order-quotes', { method: 'POST', body, headers: { 'Idempotency-Key': pendingKey } });
  const link = element('a', 'Continuar por WhatsApp', { href: result.whatsappUrl, target: '_blank', rel: 'noopener noreferrer', class: 'button' });
  link.addEventListener('click', () => track('whatsapp_opened'));
  $('#checkout-result').replaceChildren(element('h2', 'Solicitud generada. Revisá antes de continuar.'), element('pre', result.message), link, element('p', 'Abrir WhatsApp no prueba que enviaste el mensaje ni que EcoClean confirmó el pedido.'));
}, '#checkout-result');
$('#checkout-form textarea')?.setAttribute('maxlength', '500');

const assistant = createAssistant();
$('#assistant-form textarea')?.setAttribute('maxlength', '2000');
onForm('#assistant-form', async data => {
  track('assistant_used');
  const answer = await assistant.respond(data.get('message'), catalog);
  const target = $('#assistant-result');
  target.replaceChildren(element('p', answer.message), element('p', answer.question || ''));
  for (const p of answer.products) target.append(element('a', p.name, { href: '/productos/' + p.slug }));
  target.append(element('a', 'Consultar a EcoClean por WhatsApp', { href: 'https://wa.me/' + (await api('/api/catalog')).settings.whatsappNumber, target: '_blank', rel: 'noopener noreferrer' }));
}, '#assistant-result');
for (const select of document.querySelectorAll('[data-product-options]')) select.replaceChildren(...catalog.map(p => element('option', p.name, { value: p.id })));
const terms = value => String(value).split(',').map(item => item.trim()).filter(Boolean);
onForm('#kit-form', async data => {
  const kit = buildKit({ goals: terms(data.get('goals')), surfaces: terms(data.get('surfaces')), alreadyOwned: data.getAll('owned'), budgetMinor: moneyInput(data.get('budget')) }, catalog);
  const target = $('#kit-result'); target.replaceChildren(element('p', kit.message));
  if (!kit.selection.length) return;
  const controls = kit.selection.map(row => {
    const label = element('label', catalog.find(p => p.id === row.productId).name);
    const checkbox = element('input', '', { type: 'checkbox' }); checkbox.checked = true;
    label.prepend(checkbox); target.append(label); return { row, checkbox };
  });
  const button = element('button', 'Agregar selección al pedido', { type: 'button' });
  button.addEventListener('click', () => {
    try {
      const chosen = controls.filter(item => item.checkbox.checked).map(item => item.row);
      const next = quoteCart([...cart, ...chosen], catalog);
      cart = next.lines.map(({ productId, presentationId, quantity }) => ({ productId, presentationId, quantity })); storeCart();
      target.append(element('a', 'Selección agregada. Revisar pedido', { href: '/carrito' }));
    } catch (error) { target.append(element('p', error.message)); }
  }); target.append(button);
}, '#kit-result');
onForm('#calculator-form', data => {
  const result = calculateCosts({ priceMinor: moneyInput(data.get('price')), units: Number(data.get('units')), preparedLiters: data.get('liters') ? Number(data.get('liters')) : null, applications: data.get('applications') ? Number(data.get('applications')) : null });
  const rational = value => value === null ? 'No calculable' : `${formatMoney(Math.round(value.numeratorMinor / value.denominator))} (redondeado)`;
  $('#calculator-result').replaceChildren(element('p', `Costo total: ${formatMoney(result.totalMinor)}`), element('p', `Por litro: ${rational(result.perLiter)}`), element('p', `Por aplicación: ${rational(result.perApplication)}`), element('pre', JSON.stringify({ formulas: result.formulas, assumptions: result.assumptions }, null, 2)), element('p', result.assumptionsLabel));
}, '#calculator-result');
let planText = '';
onForm('#planner-form', data => {
  const plan = createPlan({ dailyMinutes: Number(data.get('dailyMinutes')), tasks: terms(data.get('rooms')).map(room => ({ room, task: data.get('task'), frequency: data.get('frequency'), minutes: Number(data.get('minutes')) })) }, catalog);
  planText = exportPlan(plan); $('#planner-result').textContent = planText;
}, '#planner-result');
$('#print-plan')?.addEventListener('click', () => window.print());
$('#download-plan')?.addEventListener('click', () => {
  if (!planText) { $('#planner-result').textContent = 'Generá una rutina antes de descargar.'; return; }
  const href = URL.createObjectURL(new Blob([planText], { type: 'text/plain;charset=utf-8' }));
  const link = element('a', '', { href, download: 'rutina-ecoclean.txt' }); link.click(); setTimeout(() => URL.revokeObjectURL(href), 1000);
});
$('#share-product')?.addEventListener('click', async event => {
  try {
    if (navigator.share) await navigator.share({ title: document.title, url: location.href });
    else { await navigator.clipboard.writeText(location.href); event.target.textContent = 'Enlace copiado'; }
  } catch { event.target.textContent = 'Podés copiar la URL de esta ficha'; }
});
