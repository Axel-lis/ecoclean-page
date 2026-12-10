# Bind manual sales to the reviewed catalog

`POST /api/admin/sales` requires `{orderId,version}` for a new sale. Use the catalog version displayed with the owner's reviewed amount/stock; capture it at display time, not after another UI update. A stale/missing version returns409 before business writes. Existing-sale retries remain idempotent and return the original recorded sale even with the original review revision.

Independent verification reproduced an unreviewed price change before this guard existed. `tests/sale-review.test.mjs` observed RED, then passed with the guard. Existing API/store tests were updated to pass their reviewed revision and preserve unknown-price, rollback and repeat-sale behavior. A scoped independent recheck passed2/2, with rejected business hashes unchanged.
