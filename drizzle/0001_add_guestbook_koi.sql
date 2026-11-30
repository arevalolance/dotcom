CREATE TABLE "guestbook_koi" (
	"arrival" serial PRIMARY KEY NOT NULL,
	"id" uuid NOT NULL,
	"name" varchar(36) NOT NULL,
	"template" jsonb NOT NULL,
	"marks" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guestbook_koi_id_unique" UNIQUE("id")
);
