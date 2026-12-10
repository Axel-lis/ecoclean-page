import { integer, text, validateCatalog, quoteCart, formatMoney } from './commerce.mjs';
import { approvedCatalog, extractIntent, recommendProducts } from './assistant.mjs';

const list = (value, max = 20) => {
  if (!Array.isArray(value) || value.length > max) throw new Error('Lista inválida.');
  return value.map(item => text(item, 120));
};
const positive = (value, max) => {
  if (!integer(value, max)) throw new Error('El valor debe ser mayor que cero.');
  return value;
};

export function quoteKit(selection, catalog) {
  const approved = new Set(approvedCatalog(catalog).map(p => p.id));
  if (!Array.isArray(selection) || selection.length > 50 || selection.some(row => !approved.has(row?.productId))) throw new Error('El kit necesita una ficha aprobada por producto.');
  return quoteCart(selection, catalog);
}

export function buildKit({ goals = [], surfaces = [], alreadyOwned = [], budgetMinor = null } = {}, catalog) {
  goals = list(goals); surfaces = list(surfaces); alreadyOwned = list(alreadyOwned, 100);
  if (budgetMinor !== null) integer(budgetMinor);
  const intent = extractIntent(`${goals.join(' ')} en ${surfaces.join(' ')}`);
  const matches = goals.length && surfaces.length ? recommendProducts(intent, catalog) : [];
  const selection = [];
  let spent = 0;
  for (const product of matches) {
    if (alreadyOwned.includes(product.id)) continue;
    const variants = product.presentations.filter(v => v.stock !== 0).sort((a, b) => (a.priceMinor ?? Infinity) - (b.priceMinor ?? Infinity));
    if (product.presentations.length && !variants.length) continue;
    const variant = variants[0], price = variant?.priceMinor ?? null;
    if (budgetMinor !== null && (price === null || spent + price > budgetMinor)) continue;
    selection.push({ productId: product.id, presentationId: variant?.id ?? null, quantity: 1 });
    if (price !== null) spent += price;
    if (selection.length === 50) break;
  }
  const quote = selection.length ? quoteKit(selection, catalog) : null;
  return { selection, quote, editable: true,
    budgetStatus: !quote ? 'no-match' : quote.totalMinor === null ? 'unknown' : budgetMinor === null ? 'not-set' : 'within',
    message: 'Selección editable, no una mezcla ni una compra confirmada. Confirmá precio y disponibilidad con EcoClean.' };
}

export function calculateCosts({ priceMinor, units, preparedLiters = null, applications = null }) {
  if (priceMinor !== null) positive(priceMinor, 100000000);
  positive(units, 10000);
  // Integer milliliters avoid floating point money; no dilution is derived here.
  if (preparedLiters !== null && (typeof preparedLiters !== 'number' || !Number.isFinite(preparedLiters) || preparedLiters > 100000 ||
    !/^\d+(?:\.\d{1,3})?$/.test(String(preparedLiters)) || preparedLiters < 0.01)) throw new Error('Litros inválidos; usá hasta tres decimales y al menos 0,01 L.');
  if (applications !== null) positive(applications, 1000000);
  const totalMinor = priceMinor === null ? null : integer(priceMinor * units, Number.MAX_SAFE_INTEGER);
  return { totalMinor,
    perLiter: totalMinor === null || preparedLiters === null ? null : { numeratorMinor: totalMinor * 1000, denominator: Math.round(preparedLiters * 1000) },
    perApplication: totalMinor === null || applications === null ? null : { numeratorMinor: totalMinor, denominator: applications },
    assumptions: { priceMinor, units, preparedLiters, applications },
    assumptionsLabel: 'Supuestos aportados por el usuario; no son dosificaciones ni rendimientos verificados.',
    formulas: { total: 'priceMinor * units', perLiter: '(priceMinor * units) / preparedLiters', perApplication: '(priceMinor * units) / applications' } };
}

const frequencies = { daily: 'Diario', weekly: 'Semanal', monthly: 'Mensual' };
const tasksAllowed = new Set(['ordenar', 'barrer', 'aspirar', 'limpiar', 'revisar', 'ventilar']);

export function createPlan({ tasks = [], dailyMinutes = 30 } = {}, catalog = []) {
  positive(dailyMinutes, 480);
  if (!Array.isArray(tasks) || tasks.length > 50) throw new Error('El plan admite hasta 50 tareas.');
  const remaining = Array(30).fill(dailyMinutes);
  const planned = tasks.map(row => {
    const room = text(row.room, 80), task = text(row.task, 80), frequency = row.frequency;
    if (!room || !tasksAllowed.has(task.toLowerCase()) || !Object.hasOwn(frequencies, frequency)) throw new Error('Ambiente, tarea o frecuencia inválidos.');
    const minutes = positive(row.minutes, 480);
    let instructions = [], precautions = [], source = null, reviewedAt = null;
    if (row.productId !== undefined && row.productId !== null) {
      const intent = extractIntent(`${text(row.goal, 120)} en ${text(row.surface, 120)}`);
      const product = recommendProducts(intent, catalog).find(p => p.id === row.productId);
      if (!product) throw new Error('La tarea necesita compatibilidad y ficha aprobadas.');
      ({ instructions, precautions, source, reviewedAt } = product.knowledge);
    }
    const horizon = frequency === 'daily' ? 1 : frequency === 'weekly' ? 7 : 30;
    const day = remaining.findIndex((available, index) => index < horizon && available >= minutes &&
      (frequency === 'monthly' || remaining.every((time, i) =>
        (frequency === 'daily' || (i >= index && (i - index) % 7 === 0)) ? time >= minutes : true)));
    // A recurring daily task reserves its time on every day of the 30-day template.
    if (day !== -1) {
      if (frequency === 'daily') remaining.forEach((_, i) => remaining[i] -= minutes);
      else if (frequency === 'weekly') for (let i = day; i < 30; i += 7) remaining[i] -= minutes;
      else remaining[day] -= minutes;
    }
    return { room, task, frequency, minutes, scheduledDay: day === -1 ? null : day + 1,
      productId: row.productId ?? null, instructions, precautions, source, reviewedAt };
  });
  return { tasks: planned, dailyMinutes, warning: 'Plan editable de 30 días; las tareas sin tiempo quedan pendientes. No incluye consejos químicos.' };
}

export function exportPlan(plan) {
  if (!plan || !Array.isArray(plan.tasks) || plan.tasks.length > 50) throw new Error('Plan inválido.');
  return ['Plan de limpieza — plantilla de 30 días', ...Object.entries(frequencies).flatMap(([key, label]) => [label,
    ...plan.tasks.filter(task => task.frequency === key).map(task => {
      if (!Number.isSafeInteger(task.scheduledDay) && task.scheduledDay !== null) throw new Error('Día inválido.');
      return `${text(task.room, 80)}: ${text(task.task, 80)} — ${positive(task.minutes, 480)} min — ${task.scheduledDay === null ? 'pendiente' : `día ${positive(task.scheduledDay, 30)}`}`;
    })]), 'Revisá y elegí las tareas; no es una indicación de seguridad.'].join('\n');
}

export function createOwnerDraft({ productId, kind = 'product' }, catalog) {
  if (!['product', 'social', 'education'].includes(kind)) throw new Error('Tipo de borrador inválido.');
  const product = validateCatalog(catalog).find(p => p.id === productId);
  if (!product) throw new Error('Producto desconocido.');
  const approved = approvedCatalog(catalog).find(p => p.id === productId), missingFields = [];
  if (!product.presentations.length) missingFields.push('presentations');
  if (!product.presentations.length || product.presentations.some(v => v.priceMinor === null)) missingFields.push('priceMinor');
  if (!product.presentations.length || product.presentations.some(v => v.stock === null)) missingFields.push('stock');
  if (!approved) missingFields.push('knowledge');
  const heading = { product: 'Borrador de ficha', social: 'Borrador para redes', education: 'Borrador educativo' }[kind];
  const lines = [`${heading}: ${product.name}`, `Categoría: ${product.category}`,
    ...product.presentations.map(v => `${v.label}: ${formatMoney(v.priceMinor)}; ${v.stock === null ? 'disponibilidad a confirmar' : `stock informado: ${v.stock}`}`),
    ...(!product.presentations.length ? ['Presentaciones, precio y disponibilidad a confirmar.'] : [])];
  if (approved && kind === 'education') {
    const k = approved.knowledge;
    for (const [label, values] of [['Aplicaciones', k.applications], ['Compatible', k.compatible], ['Incompatible', k.incompatible], ['Instrucciones', k.instructions], ['Precauciones', k.precautions]]) lines.push(`${label}: ${values.join('; ')}`);
    lines.push(`Fuente: ${k.source} — ${k.reviewedAt}`);
  } else if (!approved) lines.push('Ficha técnica pendiente de revisión; no publicar instrucciones ni afirmaciones de seguridad.');
  lines.push('Revisión de la propietaria obligatoria antes de publicar.');
  return { status: 'draft', requiresOwnerReview: true, productId: product.id, kind, missingFields, text: lines.join('\n') };
}
