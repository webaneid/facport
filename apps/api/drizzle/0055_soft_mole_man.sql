-- Fase 227 (ADR-0056): sebelum unik per Data Usaha, sisakan hanya baris TERBARU bila ada duplikat dari langganan lama & baru.
DELETE FROM "autoproduksi_defaults" a USING "autoproduksi_defaults" b WHERE a."data_usaha_id" = b."data_usaha_id" AND (a."updated_at", a."id") < (b."updated_at", b."id");--> statement-breakpoint
DELETE FROM "autoproduksi_intermediary_accounts" a USING "autoproduksi_intermediary_accounts" b WHERE a."data_usaha_id" = b."data_usaha_id" AND a."account_no" = b."account_no" AND (a."updated_at", a."id") < (b."updated_at", b."id");--> statement-breakpoint
ALTER TABLE "autoproduksi_defaults" DROP CONSTRAINT "autoproduksi_defaults_subscription_id_unique";--> statement-breakpoint
DROP INDEX "autoproduksi_intermediary_accounts_subscription_no_uidx";--> statement-breakpoint
ALTER TABLE "import_batches" ADD COLUMN "accurate_db_id" varchar(100);--> statement-breakpoint
CREATE UNIQUE INDEX "autoproduksi_intermediary_accounts_data_usaha_no_uidx" ON "autoproduksi_intermediary_accounts" USING btree ("data_usaha_id","account_no");--> statement-breakpoint
ALTER TABLE "autoproduksi_defaults" ADD CONSTRAINT "autoproduksi_defaults_data_usaha_id_unique" UNIQUE("data_usaha_id");