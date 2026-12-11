// Seed identity only: historical marketing copy is not approved technical guidance.
export const seedCatalog = [
  ['magic-powder', 'Magic Powder', 'magicpowder.jpg'],
  ['percarbonato-de-sodio', 'Percarbonato de Sodio', 'percarbonato.jpg'],
  ['bicarbonato-de-sodio', 'Bicarbonato de Sodio', 'bicarbonato.jpg'],
  ['vinagre-concentrado', 'Vinagre Concentrado', 'vinagre.jpg'],
  ['acido-citrico', 'Ácido Cítrico', null],
  ['borax', 'Bórax', 'borax.jpg'],
  ['tierra-de-diatomeas', 'Tierra de Diatomeas', 'tierra.jpg'],
].map(([id, name, image]) => ({
  id, slug: id, name, image, active: true, category: 'Limpieza',
  description: 'Consultá las presentaciones, disponibilidad y ficha de este producto con EcoClean.',
  presentations: [], updatedAt: null,
  knowledge: { approved: false, source: '', reviewedAt: null, applications: [], compatible: [], incompatible: [], instructions: [], precautions: [], faq: [] },
}));

export function text(value, max = 500) {
  if (typeof value !== 'string' || value.length > max) throw new Error('Texto inválido.');
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) throw new Error('Texto inválido.');
  }
  return value.trim();
}
export function integer(value, max = 100000000) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) throw new Error('Valor numérico inválido.');
  return value;
}
const identifier = value => {
  if (typeof value !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) || value.length > 80) throw new Error('Identificador inválido.');
  return value;
};
const nullableNumber = value => value === null ? null : integer(value);
const list = value => {
  if (!Array.isArray(value) || value.length > 30) throw new Error('Lista inválida.');
  return value.map(item => text(item, 1000));
};

export function validateCatalog(input) {
  if (!Array.isArray(input) || input.length > 100) throw new Error('Catálogo inválido.');
  const ids = new Set(), slugs = new Set();
  return input.map(p => {
    const id = identifier(p.id), slug = identifier(p.slug);
    if (ids.has(id) || slugs.has(slug)) throw new Error('Producto duplicado.');
    ids.add(id); slugs.add(slug);
    if (typeof p.active !== 'boolean') throw new Error('Estado inválido.');
    const name = text(p.name, 120);
    if (!name) throw new Error('El nombre es obligatorio.');
    if (p.image !== null && !/^[a-z0-9-]+\.(jpg|png|webp)$/.test(p.image)) throw new Error('Imagen inválida.');
    if (!Array.isArray(p.presentations) || p.presentations.length > 20) throw new Error('Presentaciones inválidas.');
    const variants = new Set();
    const presentations = p.presentations.map(v => {
      const variantId = identifier(v.id);
      if (variants.has(variantId)) throw new Error('Presentación duplicada.');
      variants.add(variantId);
      const label = text(v.label, 120);
      if (!label) throw new Error('La presentación necesita un nombre.');
      return { id: variantId, label, priceMinor: nullableNumber(v.priceMinor), stock: nullableNumber(v.stock) };
    });
    const k = p.knowledge;
    if (!k || typeof k.approved !== 'boolean') throw new Error('Ficha inválida.');
    if (k.approved && (!text(k.source, 500) || !/^\d{4}-\d{2}-\d{2}$/.test(k.reviewedAt || '') || !Number.isFinite(Date.parse(k.reviewedAt)))) throw new Error('La ficha aprobada necesita fuente y fecha.');
    const knowledge = { approved: k.approved, source: text(k.source, 500), reviewedAt: k.reviewedAt ?? null };
    for (const key of ['applications', 'compatible', 'incompatible', 'instructions', 'precautions', 'faq']) knowledge[key] = list(k[key]);
    return { id, slug, name, image: p.image, active: p.active, category: text(p.category, 80), description: text(p.description, 2000), presentations, updatedAt: p.updatedAt ?? null, knowledge };
  });
}

export function quoteCart(input, catalog) {
  if (!Array.isArray(input) || !input.length || input.length > 50) throw new Error('El pedido debe tener entre 1 y 50 líneas.');
  const products = new Map(validateCatalog(catalog).map(p => [p.id, p]));
  const merged = new Map();
  for (const row of input) {
    const quantity = integer(row.quantity, 99);
    if (!quantity) throw new Error('La cantidad debe ser mayor que cero.');
    const p = products.get(row.productId);
    if (!p || !p.active) throw new Error('Producto no disponible para consulta.');
    const presentationId = row.presentationId ?? null;
    const v = p.presentations.find(item => item.id === presentationId);
    if ((!v && presentationId !== null) || (p.presentations.length && !v)) throw new Error('Elegí una presentación vigente.');
    const key = `${p.id}:${presentationId || ''}`;
    const previous = merged.get(key);
    const count = integer((previous?.quantity || 0) + quantity, 99);
    if (v?.stock !== null && v?.stock !== undefined && count > v.stock) throw new Error('La cantidad supera el stock informado.');
    merged.set(key, {
      productId: p.id, presentationId, name: p.name, presentation: v?.label || 'Presentación a confirmar',
      quantity: count, priceMinor: v?.priceMinor ?? null,
      subtotalMinor: v?.priceMinor === null || !v ? null : v.priceMinor * count,
      availabilityKnown: v?.stock !== null && v?.stock !== undefined,
    });
  }
  const lines = [...merged.values()];
  const totalMinor = lines.some(row => row.subtotalMinor === null) ? null : lines.reduce((sum, row) => sum + row.subtotalMinor, 0);
  return { lines, totalMinor, needsConfirmation: totalMinor === null || lines.some(row => !row.availabilityKnown) };
}

export const formatMoney = value => value === null ? 'Precio a consultar' : new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(integer(value, Number.MAX_SAFE_INTEGER) / 100);

export function whatsappMessage(quote, { comments = '', delivery = '' } = {}) {
  const rows = quote.lines.map(row => `${row.quantity} × ${row.name} — ${row.presentation}: ${row.subtotalMinor === null ? 'precio y disponibilidad a confirmar' : formatMoney(row.subtotalMinor)}`);
  return [
    '¡Hola EcoClean! Quiero consultar este pedido:', ...rows,
    quote.totalMinor === null ? 'Total pendiente de cotización.' : `Total: ${formatMoney(quote.totalMinor)}`,
    quote.needsConfirmation ? 'Confirmar precio y disponibilidad antes de comprar.' : 'Valores sujetos a confirmación de EcoClean.',
    delivery ? `Entrega: ${text(delivery, 120)}` : '', comments ? `Comentarios: ${text(comments, 500)}` : '',
    'Esta solicitud no confirma una compra ni un pago.',
  ].filter(Boolean).join('\n');
}
