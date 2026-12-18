-- X menutup sumber alasan sebelumnya; cari ulang lewat oEmbed untuk post X hilang yang belum punya alasan
UPDATE "recap_engagement" SET "next_at" = now() WHERE "state" = 'notfound' AND "reason" IS NULL AND "next_at" IS NOT NULL AND "url" ~* '(x|twitter)\.com/';
