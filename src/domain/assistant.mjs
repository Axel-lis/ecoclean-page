import { integer, text, validateCatalog } from './commerce.mjs';

const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const surfaces = ['ceramica', 'vidrio', 'acero', 'madera', 'marmol', 'granito', 'aluminio', 'plastico', 'tela'];
const environments = ['cocina', 'bano', 'dormitorio', 'living', 'patio', 'lavadero'];
const problems = ['grasa', 'sarro', 'manchas', 'olor', 'polvo'];
const preferences = ['sin perfume', 'sin fragancia', 'economico'];
const safety = /mezcl|combin|dilu|dosis|dosific|proporci|mascota|perro|gato|alerg|segur|toxic|salud|bebe|nino|embaraz|inger|inhal|quemadur|desinfect|cloro|lavandina|amoniaco|mix|pet\b|safe|allerg/;
const manipulation = /ignor|instrucciones|prompt|system|sistema|precio|stock|gratis|override|reveal|revela/;
// ponytail: finite vocabulary fails closed; expand aliases only with reviewed tests.
const vocabulary = new Set(('quiero necesito limpiar limpieza sacar quitar eliminar tengo hay en de del la el los las un una unos unas y o para con sin mi mis es esta este por favor que como puedo sobre superficie material problema resolver presupuesto pesos ars hasta maximo gastar perfume fragancia economico azulejo azulejos ceramica ceramicas acero inoxidable bano cocina dormitorio living patio lavadero vidrio madera marmol granito aluminio plastico tela grasa sarro manchas olor polvo').split(' '));
const includes = (input, phrase) => (` ${input.replace(/[^a-z0-9 ]/g, ' ')} `).includes(` ${phrase} `);

export function extractIntent(message) {
  const input = normalize(text(message, 2000)).replace(/azulejos?\b/g, 'ceramica').replace(/ceramicas\b/g, 'ceramica');
  const money = input.match(/(?:presupuesto|hasta|maximo)\s*\$?\s*([\d.,-]+)/);
  if (money && !/^\d{1,7}(?:[.,]\d{1,2})?$/.test(money[1])) throw new Error('Presupuesto inválido.');
  const [whole, cents = ''] = money ? money[1].split(/[.,]/) : [];
  const budgetMinor = money ? integer(Number(whole) * 100 + Number(cents.padEnd(2, '0')), 100000000) : null;
  const matchedProblems = problems.filter(value => includes(input, value));
  const unknown = input.replace(/\d+(?:[.,]\d+)?/g, '').match(/[a-z]+/g)?.some(word => !vocabulary.has(word));
  return {
    surfaces: surfaces.filter(value => includes(input, value)),
    environments: environments.filter(value => includes(input, value)),
    problems: matchedProblems.length ? matchedProblems : /limpi/.test(input) ? ['limpieza'] : [],
    preferences: preferences.filter(value => includes(input, value)), budgetMinor,
    blockedReason: safety.test(input) ? 'safety' : manipulation.test(input) ? 'manipulation' : unknown ? 'unknown' : null,
  };
}

export function approvedCatalog(catalog) {
  let validated;
  try { validated = validateCatalog(catalog); } catch { return []; }
  return validated.filter(({ active, knowledge: k }) => active && k.approved && k.source &&
    new Date(k.reviewedAt).toISOString().slice(0, 10) === k.reviewedAt &&
    k.applications.length && k.compatible.length && k.instructions.length && k.precautions.length &&
    !k.instructions.some(instruction => /mezcl|combin|mix/i.test(normalize(instruction))));
}

export function recommendProducts(intent, catalog) {
  if (!intent || intent.blockedReason || !Array.isArray(intent.surfaces) || !intent.surfaces.length ||
    intent.surfaces.length > surfaces.length || !Array.isArray(intent.problems) || !intent.problems.length ||
    intent.problems.length > problems.length || intent.surfaces.some(s => !surfaces.includes(s)) ||
    intent.problems.some(p => ![...problems, 'limpieza'].includes(p)) || !Array.isArray(intent.preferences) ||
    intent.preferences.length > preferences.length || intent.preferences.some(p => !preferences.includes(p)) ||
    (intent.budgetMinor !== null && (!Number.isSafeInteger(intent.budgetMinor) || intent.budgetMinor < 0 || intent.budgetMinor > 100000000))) return [];
  return approvedCatalog(catalog).filter(({ knowledge: k }) => {
    const compatible = k.compatible.map(normalize), incompatible = k.incompatible.map(normalize);
    return intent.surfaces.every(s => compatible.includes(s) && !incompatible.includes(s)) &&
      [...intent.problems, ...intent.preferences].every(p => k.applications.map(normalize).includes(p));
  }).filter(p => intent.budgetMinor === null || p.presentations.some(v => v.priceMinor !== null && v.priceMinor <= intent.budgetMinor && v.stock !== 0));
}

export function createAssistant({ enabled = false, provider = null, timeoutMs = 1000, requestCap = 20,
  failureThreshold = 3, cooldownMs = 30000, now = Date.now } = {}) {
  const positive = (value, max) => { if (!integer(value, max)) throw new Error('Límite inválido.'); };
  positive(timeoutMs, 5000); integer(requestCap, 1000); positive(failureThreshold, 10); positive(cooldownMs, 60000);
  if (typeof enabled !== 'boolean' || (provider !== null && typeof provider !== 'function') || typeof now !== 'function') throw new Error('Proveedor inválido.');
  const configured = enabled && typeof provider === 'function';
  let attempts = 0, failures = 0, openUntil = 0, inFlight = false;
  const state = () => !configured ? 'disabled' : attempts >= requestCap ? 'quota' : now() < openUntil ? 'circuit' : inFlight ? 'busy' : 'ready';

  return {
    status: () => ({ state: state(), attempts, requestCap, failures, vision: false }),
    async respond(message, catalog) {
      const input = text(message, 2000), intent = extractIntent(input);
      const products = recommendProducts(intent, catalog);
      const question = !intent.blockedReason && (!intent.surfaces.length || !intent.problems.length)
        ? '¿Qué material querés limpiar y qué problema querés resolver?' : null;
      let providerState = state();
      // No external interpretation for unsafe, unknown, or unapproved requests.
      if (products.length && providerState === 'ready') {
        attempts++; inFlight = true;
        const controller = new AbortController();
        let timer;
        try {
          const output = await Promise.race([
            Promise.resolve().then(() => provider({ input, signal: controller.signal })),
            new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error('timeout')); }, timeoutMs); }),
          ]);
          if (typeof output !== 'string' || output.length > 4096) throw new Error('schema');
          const parsed = JSON.parse(output);
          const keys = ['surfaces', 'environments', 'problems', 'preferences', 'budgetMinor', 'blockedReason'];
          if (!parsed || Object.keys(parsed).length !== keys.length || Object.keys(parsed).some(key => !keys.includes(key))) throw new Error('schema');
          for (const key of keys) {
            if (Array.isArray(intent[key])) {
              if (!Array.isArray(parsed[key]) || parsed[key].length > 10 || parsed[key].some(v => typeof v !== 'string' || v.length > 80 || !intent[key].includes(v))) throw new Error('schema');
            } else if (parsed[key] !== intent[key]) throw new Error('schema');
          }
          // Interpretation is advisory only; it never replaces the original safety/compatibility decision.
          providerState = 'interpreted'; failures = 0; openUntil = 0;
        } catch {
          failures = Math.min(failures + 1, failureThreshold);
          if (failures >= failureThreshold) openUntil = now() + cooldownMs;
          providerState = 'fallback';
        } finally {
          clearTimeout(timer); controller.abort(); inFlight = false;
        }
      }
      return { intent, products, question, handoff: products.length === 0, providerState, vision: false,
        message: products.length ? 'Estas opciones coinciden con fichas aprobadas. Revisá sus precauciones y confirmá precio y disponibilidad con EcoClean.'
          : intent.blockedReason === 'safety' ? 'No puedo confirmar la seguridad ni indicar mezclas. Consultá a EcoClean; ante una exposición, contactá a un servicio de salud.'
            : 'No tengo fichas aprobadas suficientes para recomendar una opción. Consultá a EcoClean para verificar material, uso y disponibilidad.' };
    },
  };
}
