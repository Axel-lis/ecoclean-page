# Shared commerce domain

`src/domain/commerce.mjs` is shared by the storefront and server. It needs no npm package and runs on Node24 and standard ESM-capable browsers.

## Contracts

- `seedCatalog`: seven original identities; no invented presentations, prices, stock or approved instructions. The mismatched citric-acid photograph is omitted.
- `validateCatalog(products)`: validates bounded records, unique IDs/slugs, integer ARS minor units, nullable inventory and approval provenance. Returns only recognized fields.
- `quoteCart(rows, catalog)`: uses authoritative catalog data, merges duplicate rows, rejects unknown identities and invalid quantities. Unknown price makes the entire total unknown; unknown stock requires confirmation. It neither reserves stock nor confirms a sale.
- `whatsappMessage(quote, options)`: plain text inquiry, never a sent-message or payment assertion. Transport must encode the final message.

Knowledge arrays remain unapproved until an owner supplies a source and review date. Existing legacy dosages were not imported.

## Verification

Run `node --test tests/commerce.test.mjs` with Node24. The first run failed because the new domain did not exist; after implementation all five cases passed. CRA tests and its build remain separately unverified.
