CREATE TABLE "recap_engagement" (
	"recap_id" integer PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"state" varchar(12) NOT NULL,
	"views" integer,
	"likes" integer,
	"reposts" integer,
	"replies" integer,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"next_at" timestamp with time zone,
	"fails" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recap_metrics" (
	"id" serial PRIMARY KEY NOT NULL,
	"recap_id" integer NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"views" integer,
	"likes" integer,
	"reposts" integer,
	"replies" integer
);
--> statement-breakpoint
ALTER TABLE "recap_engagement" ADD CONSTRAINT "recap_engagement_recap_id_recaps_id_fk" FOREIGN KEY ("recap_id") REFERENCES "public"."recaps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recap_metrics" ADD CONSTRAINT "recap_metrics_recap_id_recaps_id_fk" FOREIGN KEY ("recap_id") REFERENCES "public"."recaps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recap_engagement_next_idx" ON "recap_engagement" USING btree ("next_at");--> statement-breakpoint
CREATE INDEX "recap_metrics_recap_idx" ON "recap_metrics" USING btree ("recap_id","fetched_at");