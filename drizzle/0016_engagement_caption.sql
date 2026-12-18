ALTER TABLE "recap_engagement" ADD COLUMN "caption" text;--> statement-breakpoint
-- baca caption postingan yang masih dalam masa pengecekan di putaran engagement berikutnya
UPDATE "recap_engagement" SET "next_at" = now() WHERE "state" = 'ok' AND "next_at" IS NOT NULL;
