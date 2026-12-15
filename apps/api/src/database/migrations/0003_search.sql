-- Catalog search (#19): accent-insensitive words plus typo-tolerant name matching.
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
ALTER TABLE "titles" ADD COLUMN "search_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "titles" ADD COLUMN "search_vector" "tsvector" DEFAULT ''::tsvector NOT NULL;--> statement-breakpoint
CREATE INDEX "titles_search_name_idx" ON "titles" USING gin ("search_name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "titles_search_vector_idx" ON "titles" USING gin ("search_vector");--> statement-breakpoint
-- Lowercase without accents: "Metrópolis" -> "metropolis", "Señor" -> "senor".
CREATE FUNCTION mira_search_text(value text) RETURNS text
  LANGUAGE sql STABLE SET search_path = public, pg_catalog
  AS $$ SELECT lower(unaccent(coalesce(value, ''))) $$;--> statement-breakpoint
-- Name weighs most, then genres, then synopsis. Spanish stemming: "muertos" finds "muerto".
CREATE FUNCTION mira_title_search_vector(title_id uuid, title_name text, title_synopsis text)
  RETURNS tsvector
  LANGUAGE sql STABLE SET search_path = public, pg_catalog
  AS $$
    SELECT setweight(to_tsvector('spanish', mira_search_text(title_name)), 'A')
      || setweight(to_tsvector('spanish', mira_search_text((
           SELECT string_agg(g.name, ' ')
           FROM title_genres tg JOIN genres g ON g.id = tg.genre_id
           WHERE tg.title_id = mira_title_search_vector.title_id))), 'B')
      || setweight(to_tsvector('spanish', mira_search_text(title_synopsis)), 'C')
  $$;--> statement-breakpoint
-- The search fields follow every catalog change, whoever makes it.
CREATE FUNCTION mira_titles_search_fill() RETURNS trigger
  LANGUAGE plpgsql SET search_path = public, pg_catalog
  AS $$
  BEGIN
    NEW.search_name := mira_search_text(NEW.name);
    NEW.search_vector := mira_title_search_vector(NEW.id, NEW.name, NEW.synopsis);
    RETURN NEW;
  END
  $$;--> statement-breakpoint
CREATE TRIGGER titles_search_fill BEFORE INSERT OR UPDATE OF name, synopsis, search_name, search_vector ON titles
  FOR EACH ROW EXECUTE FUNCTION mira_titles_search_fill();--> statement-breakpoint
CREATE FUNCTION mira_title_genres_search_refresh() RETURNS trigger
  LANGUAGE plpgsql SET search_path = public, pg_catalog
  AS $$
  BEGIN
    UPDATE titles SET name = name
    WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.title_id ELSE NEW.title_id END;
    RETURN NULL;
  END
  $$;--> statement-breakpoint
CREATE TRIGGER title_genres_search_refresh AFTER INSERT OR DELETE ON title_genres
  FOR EACH ROW EXECUTE FUNCTION mira_title_genres_search_refresh();--> statement-breakpoint
CREATE FUNCTION mira_genres_search_refresh() RETURNS trigger
  LANGUAGE plpgsql SET search_path = public, pg_catalog
  AS $$
  BEGIN
    UPDATE titles t SET name = t.name
    FROM title_genres tg
    WHERE tg.title_id = t.id AND tg.genre_id = NEW.id;
    RETURN NULL;
  END
  $$;--> statement-breakpoint
CREATE TRIGGER genres_search_refresh AFTER UPDATE OF name ON genres
  FOR EACH ROW WHEN (OLD.name IS DISTINCT FROM NEW.name)
  EXECUTE FUNCTION mira_genres_search_refresh();--> statement-breakpoint
UPDATE titles SET name = name;
