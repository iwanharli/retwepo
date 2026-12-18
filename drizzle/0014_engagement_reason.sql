ALTER TABLE "recap_engagement" ADD COLUMN "reason" varchar(12);--> statement-breakpoint
-- cari alasannya untuk postingan X yang sudah tercatat hilang di putaran engagement berikutnya
UPDATE "recap_engagement" SET "next_at" = now() WHERE "state" = 'notfound' AND "next_at" IS NOT NULL AND "url" ~* '(x|twitter)\.com/';
