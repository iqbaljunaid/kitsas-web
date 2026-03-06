CREATE TABLE "AlvIlmoitus" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "AlvIlmoitus_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"alkupvm" date NOT NULL,
	"loppupvm" date NOT NULL,
	"json" text,
	"luotu" timestamp with time zone DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE "Asetus" (
	"avain" varchar(128) PRIMARY KEY NOT NULL,
	"arvo" text,
	"muokattu" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "Budjetti" (
	"tilikausi" date NOT NULL,
	"kohdennus" integer NOT NULL,
	"tili" integer NOT NULL,
	"sentti" bigint,
	CONSTRAINT "Budjetti_tilikausi_kohdennus_tili_pk" PRIMARY KEY("tilikausi","kohdennus","tili")
);
--> statement-breakpoint
CREATE TABLE "Kohdennus" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Kohdennus_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tyyppi" integer NOT NULL,
	"kuuluu" integer,
	"json" text,
	CONSTRAINT "kohdennus_tyyppi_check" CHECK ("Kohdennus"."tyyppi" IN (0,1,2,3))
);
--> statement-breakpoint
CREATE TABLE "Kumppani" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Kumppani_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nimi" varchar(255),
	"alvtunnus" varchar(20),
	"json" text
);
--> statement-breakpoint
CREATE TABLE "KumppaniIban" (
	"iban" varchar(30) PRIMARY KEY NOT NULL,
	"kumppani" integer
);
--> statement-breakpoint
CREATE TABLE "KumppaniRyhmassa" (
	"kumppani" integer NOT NULL,
	"ryhma" integer NOT NULL,
	CONSTRAINT "KumppaniRyhmassa_kumppani_ryhma_pk" PRIMARY KEY("kumppani","ryhma")
);
--> statement-breakpoint
CREATE TABLE "Liite" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Liite_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tosite" integer,
	"nimi" text,
	"roolinimi" varchar(16),
	"tyyppi" text,
	"sha" text,
	"storage_key" text,
	"luotu" timestamp with time zone DEFAULT NOW(),
	"json" text,
	CONSTRAINT "liite_tosite_roolinimi" UNIQUE("tosite","roolinimi")
);
--> statement-breakpoint
CREATE TABLE "Merkkaus" (
	"vienti" integer NOT NULL,
	"kohdennus" integer NOT NULL,
	CONSTRAINT "Merkkaus_vienti_kohdennus_pk" PRIMARY KEY("vienti","kohdennus")
);
--> statement-breakpoint
CREATE TABLE "Otsikko" (
	"numero" integer NOT NULL,
	"taso" integer NOT NULL,
	"json" text,
	"muokattu" timestamp with time zone,
	CONSTRAINT "Otsikko_numero_taso_pk" PRIMARY KEY("numero","taso")
);
--> statement-breakpoint
CREATE TABLE "Rivi" (
	"tosite" integer NOT NULL,
	"rivi" integer NOT NULL,
	"tuote" integer,
	"myyntikpl" real,
	"ostokpl" real,
	"ahinta" real DEFAULT 0,
	"json" text,
	CONSTRAINT "Rivi_tosite_rivi_pk" PRIMARY KEY("tosite","rivi")
);
--> statement-breakpoint
CREATE TABLE "Ryhma" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Ryhma_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nimi" varchar(255),
	"json" text
);
--> statement-breakpoint
CREATE TABLE "Tili" (
	"numero" integer PRIMARY KEY NOT NULL,
	"tyyppi" varchar(10) NOT NULL,
	"iban" varchar(32),
	"json" text,
	"muokattu" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "Tilikausi" (
	"alkaa" date PRIMARY KEY NOT NULL,
	"loppuu" date NOT NULL,
	"json" text,
	CONSTRAINT "Tilikausi_loppuu_unique" UNIQUE("loppuu")
);
--> statement-breakpoint
CREATE TABLE "Tosite" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Tosite_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"pvm" date,
	"tyyppi" integer,
	"tila" integer DEFAULT 100,
	"tunniste" integer,
	"sarja" varchar(10),
	"otsikko" text,
	"kumppani" integer,
	"laskupvm" date,
	"erapvm" date,
	"viite" varchar(64),
	"json" text
);
--> statement-breakpoint
CREATE TABLE "Tositeloki" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Tositeloki_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tosite" integer,
	"aika" timestamp with time zone DEFAULT NOW(),
	"data" text,
	"userid" integer,
	"tila" integer
);
--> statement-breakpoint
CREATE TABLE "Tuote" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Tuote_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nimike" varchar(255),
	"json" text
);
--> statement-breakpoint
CREATE TABLE "Vakioviite" (
	"viite" integer PRIMARY KEY NOT NULL,
	"tili" integer,
	"kohdennus" integer,
	"otsikko" text,
	"alkaen" date,
	"paattyen" date,
	"json" text
);
--> statement-breakpoint
CREATE TABLE "Vienti" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Vienti_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"rivi" integer NOT NULL,
	"tosite" integer,
	"tyyppi" integer DEFAULT 0,
	"pvm" date,
	"tili" integer,
	"kohdennus" integer DEFAULT 0,
	"selite" text,
	"debetsnt" bigint,
	"kreditsnt" bigint,
	"eraid" integer,
	"alvprosentti" numeric(5, 2),
	"alvkoodi" integer,
	"kumppani" integer,
	"jaksoalkaa" date,
	"jaksoloppuu" date,
	"arkistotunnus" varchar(32),
	"json" text,
	CONSTRAINT "debit_xor_kredit" CHECK ("Vienti"."debetsnt" = 0 OR "Vienti"."kreditsnt" = 0)
);
--> statement-breakpoint
ALTER TABLE "Budjetti" ADD CONSTRAINT "Budjetti_tilikausi_Tilikausi_alkaa_fk" FOREIGN KEY ("tilikausi") REFERENCES "public"."Tilikausi"("alkaa") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Budjetti" ADD CONSTRAINT "Budjetti_kohdennus_Kohdennus_id_fk" FOREIGN KEY ("kohdennus") REFERENCES "public"."Kohdennus"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Budjetti" ADD CONSTRAINT "Budjetti_tili_Tili_numero_fk" FOREIGN KEY ("tili") REFERENCES "public"."Tili"("numero") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "KumppaniIban" ADD CONSTRAINT "KumppaniIban_kumppani_Kumppani_id_fk" FOREIGN KEY ("kumppani") REFERENCES "public"."Kumppani"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "KumppaniRyhmassa" ADD CONSTRAINT "KumppaniRyhmassa_kumppani_Kumppani_id_fk" FOREIGN KEY ("kumppani") REFERENCES "public"."Kumppani"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "KumppaniRyhmassa" ADD CONSTRAINT "KumppaniRyhmassa_ryhma_Ryhma_id_fk" FOREIGN KEY ("ryhma") REFERENCES "public"."Ryhma"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Liite" ADD CONSTRAINT "Liite_tosite_Tosite_id_fk" FOREIGN KEY ("tosite") REFERENCES "public"."Tosite"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Merkkaus" ADD CONSTRAINT "Merkkaus_vienti_Vienti_id_fk" FOREIGN KEY ("vienti") REFERENCES "public"."Vienti"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Merkkaus" ADD CONSTRAINT "Merkkaus_kohdennus_Kohdennus_id_fk" FOREIGN KEY ("kohdennus") REFERENCES "public"."Kohdennus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Rivi" ADD CONSTRAINT "Rivi_tosite_Tosite_id_fk" FOREIGN KEY ("tosite") REFERENCES "public"."Tosite"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Tosite" ADD CONSTRAINT "Tosite_kumppani_Kumppani_id_fk" FOREIGN KEY ("kumppani") REFERENCES "public"."Kumppani"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Tositeloki" ADD CONSTRAINT "Tositeloki_tosite_Tosite_id_fk" FOREIGN KEY ("tosite") REFERENCES "public"."Tosite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vakioviite" ADD CONSTRAINT "Vakioviite_tili_Tili_numero_fk" FOREIGN KEY ("tili") REFERENCES "public"."Tili"("numero") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vakioviite" ADD CONSTRAINT "Vakioviite_kohdennus_Kohdennus_id_fk" FOREIGN KEY ("kohdennus") REFERENCES "public"."Kohdennus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vienti" ADD CONSTRAINT "Vienti_tosite_Tosite_id_fk" FOREIGN KEY ("tosite") REFERENCES "public"."Tosite"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vienti" ADD CONSTRAINT "Vienti_tili_Tili_numero_fk" FOREIGN KEY ("tili") REFERENCES "public"."Tili"("numero") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vienti" ADD CONSTRAINT "Vienti_kohdennus_Kohdennus_id_fk" FOREIGN KEY ("kohdennus") REFERENCES "public"."Kohdennus"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vienti" ADD CONSTRAINT "Vienti_kumppani_Kumppani_id_fk" FOREIGN KEY ("kumppani") REFERENCES "public"."Kumppani"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kumppani_nimi_index" ON "Kumppani" USING btree ("nimi");--> statement-breakpoint
CREATE INDEX "liite_tosite" ON "Liite" USING btree ("tosite");--> statement-breakpoint
CREATE INDEX "rivi_tosite" ON "Rivi" USING btree ("tosite");--> statement-breakpoint
CREATE INDEX "tosite_pvm" ON "Tosite" USING btree ("pvm");--> statement-breakpoint
CREATE INDEX "tosite_tyyppi" ON "Tosite" USING btree ("tyyppi");--> statement-breakpoint
CREATE INDEX "tosite_tila" ON "Tosite" USING btree ("tila");--> statement-breakpoint
CREATE INDEX "tositeloki_tosite" ON "Tositeloki" USING btree ("tosite");--> statement-breakpoint
CREATE INDEX "vienti_tosite" ON "Vienti" USING btree ("tosite");--> statement-breakpoint
CREATE INDEX "vienti_pvm" ON "Vienti" USING btree ("pvm");--> statement-breakpoint
CREATE INDEX "vienti_tili" ON "Vienti" USING btree ("tili");--> statement-breakpoint
CREATE INDEX "vienti_kohdennus" ON "Vienti" USING btree ("kohdennus");