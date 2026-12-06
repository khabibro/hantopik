# content/

Lessons, writing structures, items and the error taxonomy, as YAML validated by JSON Schema (P2.1).

Every file carries `id`, `version`, `rights_class`, `review.status` (draft | published) and `review.reviewed_by`.
Draft content is served only when `APP_ENV` is `local` or `staging`. Never commit book text.
