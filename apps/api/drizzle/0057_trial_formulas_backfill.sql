-- Fase 232, ADR-0057: isi counter formula trial dari formula yang SUDAH dibuat langganan trial (batas bawah: formula yang sudah dihapus tidak diketahui).
UPDATE "subscriptions" s
SET "trial_formulas_created" = sub.cnt
FROM (
  SELECT f."subscription_id" AS id, count(*)::int AS cnt
  FROM "autoproduksi_formulas" f
  GROUP BY f."subscription_id"
) sub
WHERE s."id" = sub.id AND s."is_trial" = true AND s."trial_formulas_created" < sub.cnt;
