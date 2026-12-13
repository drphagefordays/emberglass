# Frozen data snapshot for tests

A copy of `data/*.json` as of 2026-12-13 (main at c033b59). Tests that need a
realistic catalogue read these files instead of the live `data/` folder, so the
weekly scan can add books, refit embeddings or change scores without breaking
test expectations. Live `data/` is still schema-checked by both suites.

Changed from the live copy so it has the shape the tests assume (an upcoming
catalogue with no reader answers yet):
- the 17 backlist calibration books are left out (backlist behaviour is tested
  with its own synthetic books);
- the one rating (Robert Jackson Bennett, A Blade So Black Ledger) is removed;
- the `init` feedback entry is dated 2026-12-07 instead of 2026-12-13, so the
  tests' 2026-12-12 actions sort after it.

To refresh the snapshot, copy the live files here, re-apply the above, and
update any test expectations that move, in the same commit.
