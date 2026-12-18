-- Link share Facebook sempat tercatat "tidak ditemukan" karena pengalihan ke halaman login, dan link komentar
-- memakai angka postingan induknya: cek ulang semuanya di putaran engagement berikutnya
UPDATE "recap_engagement" SET "next_at" = now() WHERE "url" ILIKE '%facebook.com/%' AND "next_at" IS NOT NULL;
