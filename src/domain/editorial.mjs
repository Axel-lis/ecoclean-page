import { text } from './commerce.mjs';

// Shared by owner writes and recovery: neither path may bypass publication rules.
export function validateEditorial(input, products) {
  const reject = message => { throw new Error(message); };
  if (!input || typeof input.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.id) || input.id.length > 80) reject('Identificador editorial inválido.');
  if (!['article', 'promotion', 'testimonial', 'kit'].includes(input.kind) || !['draft', 'published'].includes(input.status)) reject('Tipo o estado editorial inválido.');
  const title = text(input.title, 160), body = text(input.body, 10000), source = text(input.source, 1000);
  if (!title || !body) reject('Completá título y contenido.');
  const date = value => {
    if (value === null) return null;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) reject('Fecha inválida.');
    return value;
  };
  const reviewedAt = date(input.reviewedAt), startsAt = date(input.startsAt), endsAt = date(input.endsAt);
  if (startsAt && endsAt && startsAt > endsAt) reject('La vigencia termina antes de comenzar.');
  if (input.status === 'published' && (!source || !reviewedAt || (input.kind === 'testimonial' && input.consent !== true))) reject('Publicar requiere fuente, revisión y consentimiento para testimonios.');
  if (!Array.isArray(input.productIds) || input.productIds.length > 50 || new Set(input.productIds).size !== input.productIds.length) reject('Productos relacionados inválidos.');
  const catalogIds = new Set(products.map(p => p.id));
  if (input.productIds.some(id => !catalogIds.has(id))) reject('Producto relacionado inexistente.');
  return { id: input.id, kind: input.kind, title, body, source, reviewedAt, startsAt, endsAt, status: input.status, consent: input.consent === true, productIds: input.productIds };
}
