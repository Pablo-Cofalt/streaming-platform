// Development sample catalog: classic films and serials in the US public domain, with
// public-domain posters from Wikimedia Commons. Never for production (refuses to run there).
// Usage: pnpm --filter @streaming/api db:seed   (idempotent: run it again to reset the sample)
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AgeRating } from "@streaming/domain";
import { eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { SAMPLE_IMAGES_DIR } from "./sample-images.js";
import * as schema from "./schema.js";
import { episodes, genres, railItems, rails, seasons, titleGenres, titles } from "./schema.js";

const commons = (path: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}`;

const genreList = {
  "cine-mudo": "Cine mudo",
  comedia: "Comedia",
  drama: "Drama",
  terror: "Terror",
  "ciencia-ficcion": "Ciencia ficción",
  aventura: "Aventura",
  policial: "Policial",
} as const;
type GenreSlug = keyof typeof genreList;

interface SampleTitle {
  slug: string;
  name: string;
  year: number;
  rating: AgeRating;
  runtimeMinutes?: number;
  synopsis: string;
  poster: string;
  genres: GenreSlug[];
  /** Series only: one season, chapters in order. */
  chapters?: string[];
}

const sample: SampleTitle[] = [
  {
    slug: "el-pibe-1921",
    name: "El pibe",
    year: 1921,
    rating: "atp",
    runtimeMinutes: 68,
    synopsis:
      "Un vagabundo encuentra a un bebé abandonado y lo cría como propio, hasta que las autoridades intentan separarlos.",
    poster: commons("b/b5/The_Kid_%281921%29_poster.jpg/500px-The_Kid_%281921%29_poster.jpg"),
    genres: ["cine-mudo", "comedia", "drama"],
  },
  {
    slug: "el-maquinista-de-la-general-1926",
    name: "El maquinista de La General",
    year: 1926,
    rating: "atp",
    runtimeMinutes: 78,
    synopsis:
      "Durante la Guerra Civil estadounidense, un maquinista persigue a los espías que le robaron su querida locomotora.",
    poster: commons(
      "0/0c/The_General_%281926%29_-_Movie_Poster_2.png/500px-The_General_%281926%29_-_Movie_Poster_2.png",
    ),
    genres: ["cine-mudo", "comedia", "aventura"],
  },
  {
    slug: "el-moderno-sherlock-holmes-1924",
    name: "El moderno Sherlock Holmes",
    year: 1924,
    rating: "atp",
    runtimeMinutes: 45,
    synopsis:
      "Un proyectorista que sueña con ser detective se mete, literalmente, dentro de la película que está proyectando.",
    poster: commons("c/c1/Sherlock_jr_poster.jpg/500px-Sherlock_jr_poster.jpg"),
    genres: ["cine-mudo", "comedia"],
  },
  {
    slug: "el-hombre-mosca-1923",
    name: "El hombre mosca",
    year: 1923,
    rating: "atp",
    runtimeMinutes: 70,
    synopsis:
      "Para impresionar a su novia, un empleado de tienda termina escalando un rascacielos piso por piso.",
    poster: commons("5/5e/Safety_last_poster.jpg/500px-Safety_last_poster.jpg"),
    genres: ["cine-mudo", "comedia"],
  },
  {
    slug: "la-quimera-del-oro-1925",
    name: "La quimera del oro",
    year: 1925,
    rating: "atp",
    runtimeMinutes: 95,
    synopsis:
      "Un buscador solitario desafía el frío, el hambre y la mala suerte en plena fiebre del oro de Alaska.",
    poster: commons("4/4d/Gold_rush_poster.jpg/500px-Gold_rush_poster.jpg"),
    genres: ["cine-mudo", "comedia", "aventura"],
  },
  {
    slug: "el-heroe-del-rio-1928",
    name: "El héroe del río",
    year: 1928,
    rating: "atp",
    runtimeMinutes: 70,
    synopsis:
      "El hijo de un capitán de barco de vapor debe probar lo que vale mientras un ciclón arrasa el pueblo.",
    poster: commons("c/cf/Steamboat_bill_poster.jpg/500px-Steamboat_bill_poster.jpg"),
    genres: ["cine-mudo", "comedia"],
  },
  {
    slug: "el-ladron-de-bagdad-1924",
    name: "El ladrón de Bagdad",
    year: 1924,
    rating: "atp",
    runtimeMinutes: 140,
    synopsis:
      "Un ladrón se enamora de una princesa y emprende un viaje lleno de magia para conquistar su mano.",
    poster: commons(
      "d/de/The_Thief_of_Bagdad_%281924%29_-_film_poster.jpg/500px-The_Thief_of_Bagdad_%281924%29_-_film_poster.jpg",
    ),
    genres: ["cine-mudo", "aventura"],
  },
  {
    slug: "el-mundo-perdido-1925",
    name: "El mundo perdido",
    year: 1925,
    rating: "atp",
    runtimeMinutes: 93,
    synopsis:
      "Una expedición llega a una meseta del Amazonas donde los dinosaurios nunca se extinguieron.",
    poster: commons(
      "7/76/The_Lost_World_%281925%29_-_film_poster.jpg/500px-The_Lost_World_%281925%29_-_film_poster.jpg",
    ),
    genres: ["cine-mudo", "aventura", "ciencia-ficcion"],
  },
  {
    slug: "luna-nueva-1940",
    name: "Luna nueva",
    year: 1940,
    rating: "atp",
    runtimeMinutes: 92,
    synopsis:
      "Un editor astuto hace lo imposible para que su ex esposa, la mejor periodista del diario, no se case ni deje el oficio.",
    poster: commons(
      "2/21/His_Girl_Friday_%281940_poster%29_crop.jpg/500px-His_Girl_Friday_%281940_poster%29_crop.jpg",
    ),
    genres: ["comedia"],
  },
  {
    slug: "charada-1963",
    name: "Charada",
    year: 1963,
    rating: "13",
    runtimeMinutes: 113,
    synopsis:
      "En París, una mujer recién enviudada es perseguida por quienes buscan la fortuna que escondió su marido.",
    poster: commons("f/fd/Charade_%281963_poster%29.jpg/500px-Charade_%281963_poster%29.jpg"),
    genres: ["comedia", "policial"],
  },
  {
    slug: "metropolis-1927",
    name: "Metrópolis",
    year: 1927,
    rating: "13",
    runtimeMinutes: 153,
    synopsis:
      "En una ciudad futurista dividida entre ricos y obreros, el hijo del amo se rebela al descubrir cómo viven los de abajo.",
    poster: commons(
      "b/bf/Boris_Bilinski_%281900-1948%29_Plakat_f%C3%BCr_den_Film_Metropolis_%281%29.jpg/500px-Boris_Bilinski_%281900-1948%29_Plakat_f%C3%BCr_den_Film_Metropolis_%281%29.jpg",
    ),
    genres: ["cine-mudo", "ciencia-ficcion", "drama"],
  },
  {
    slug: "el-gabinete-del-doctor-caligari-1920",
    name: "El gabinete del doctor Caligari",
    year: 1920,
    rating: "13",
    runtimeMinutes: 76,
    synopsis:
      "Un hipnotizador de feria y su sonámbulo siembran el terror en un pueblo alemán. Una obra maestra del expresionismo.",
    poster: commons("5/52/Das_Cabinet_des_Dr._Caligari.JPG/500px-Das_Cabinet_des_Dr._Caligari.JPG"),
    genres: ["cine-mudo", "terror"],
  },
  {
    slug: "el-fantasma-de-la-opera-1925",
    name: "El fantasma de la ópera",
    year: 1925,
    rating: "13",
    runtimeMinutes: 93,
    synopsis:
      "Bajo la Ópera de París vive un genio desfigurado, obsesionado con convertir a una joven soprano en estrella.",
    poster: commons(
      "5/53/Phantom_of_the_opera_1925_poster.jpg/500px-Phantom_of_the_opera_1925_poster.jpg",
    ),
    genres: ["cine-mudo", "terror"],
  },
  {
    slug: "el-jorobado-de-notre-dame-1923",
    name: "El jorobado de Notre Dame",
    year: 1923,
    rating: "13",
    synopsis:
      "Cuasimodo, el campanero de Notre Dame, arriesga todo por proteger a Esmeralda en el París medieval.",
    poster: commons(
      "e/e0/The_Hunchback_of_Notre_Dame_%28theatrical_poster%2C_1923%29.jpg/500px-The_Hunchback_of_Notre_Dame_%28theatrical_poster%2C_1923%29.jpg",
    ),
    genres: ["cine-mudo", "drama"],
  },
  {
    slug: "el-acorazado-potemkin-1925",
    name: "El acorazado Potemkin",
    year: 1925,
    rating: "13",
    runtimeMinutes: 75,
    synopsis:
      "La tripulación de un buque de guerra ruso se amotina contra sus oficiales en 1905. Un hito del montaje.",
    poster: commons("8/85/Vintage_Potemkin.jpg/500px-Vintage_Potemkin.jpg"),
    genres: ["cine-mudo", "drama"],
  },
  {
    slug: "carnaval-de-almas-1962",
    name: "Carnaval de almas",
    year: 1962,
    rating: "13",
    runtimeMinutes: 78,
    synopsis:
      "Tras sobrevivir a un accidente, una organista es atraída por un parque de diversiones abandonado y figuras fantasmales.",
    poster: commons(
      "b/bd/Carnival_of_Souls_%281962_pressbook_cover%29.jpg/500px-Carnival_of_Souls_%281962_pressbook_cover%29.jpg",
    ),
    genres: ["terror"],
  },
  {
    slug: "plan-9-del-espacio-exterior-1957",
    name: "Plan 9 del espacio exterior",
    year: 1957,
    rating: "13",
    runtimeMinutes: 79,
    synopsis:
      "Extraterrestres resucitan a los muertos para frenar a la humanidad. Famosa como una de las peores películas de la historia.",
    poster: commons("b/bf/Plan_9_Alternative_poster.jpg/500px-Plan_9_Alternative_poster.jpg"),
    genres: ["terror", "ciencia-ficcion"],
  },
  {
    slug: "la-noche-de-los-muertos-vivientes-1968",
    name: "La noche de los muertos vivientes",
    year: 1968,
    rating: "16",
    runtimeMinutes: 96,
    synopsis:
      "Un grupo de desconocidos se atrinchera en una granja mientras los muertos vuelven a la vida. El origen del cine de zombis.",
    poster: commons(
      "a/a7/Night_Of_The_Living_Dead_%281968%29_-_Poster.jpg/500px-Night_Of_The_Living_Dead_%281968%29_-_Poster.jpg",
    ),
    genres: ["terror"],
  },
  {
    slug: "desvio-1945",
    name: "Desvío",
    year: 1945,
    rating: "13",
    runtimeMinutes: 68,
    synopsis:
      "Un pianista que cruza el país a dedo queda atrapado en una cadena de muertes y mentiras. Cine negro puro.",
    poster: commons("4/47/Detour_%28poster%29.jpg/500px-Detour_%28poster%29.jpg"),
    genres: ["policial", "drama"],
  },
  {
    slug: "con-las-horas-contadas-1950",
    name: "Con las horas contadas",
    year: 1950,
    rating: "13",
    runtimeMinutes: 83,
    synopsis:
      "Un contador descubre que fue envenenado y tiene pocas horas para encontrar a su propio asesino.",
    poster: commons("9/9e/D.O.A._%281950_poster%29.jpg/500px-D.O.A._%281950_poster%29.jpg"),
    genres: ["policial"],
  },
  {
    slug: "flash-gordon-1936",
    name: "Flash Gordon",
    year: 1936,
    rating: "atp",
    synopsis:
      "Flash Gordon, Dale Arden y el doctor Zarkov viajan al planeta Mongo para frenar al despiadado emperador Ming.",
    poster: commons("1/14/Flash_Gordon_%28serial%29.jpg/500px-Flash_Gordon_%28serial%29.jpg"),
    genres: ["ciencia-ficcion", "aventura"],
    chapters: [
      "El planeta del peligro",
      "El túnel del terror",
      "Capturados por los hombres tiburón",
      "Combate con la bestia marina",
      "El rayo destructor",
      "Tortura en llamas",
      "Destino fatal",
      "El torneo de la muerte",
      "Contra el dragón de fuego",
      "El peligro invisible",
      "En las garras del tigrón",
      "Atrapados en la torre",
      "Rumbo a la Tierra",
    ],
  },
  {
    slug: "el-reino-submarino-1936",
    name: "El reino submarino",
    year: 1936,
    rating: "atp",
    synopsis:
      "Un oficial de la Marina descubre la Atlántida bajo el océano y se enfrenta a un tirano que quiere conquistar la superficie.",
    poster: commons("b/bd/Underseakingdomserial.jpg/500px-Underseakingdomserial.jpg"),
    genres: ["ciencia-ficcion", "aventura"],
    chapters: [
      "Bajo el fondo del mar",
      "La ciudad submarina",
      "La arena de la muerte",
      "La venganza de los volkitas",
      "Prisioneros de la Atlántida",
      "Ataca el gigante de hierro",
      "La trampa submarina",
      "Dentro de la torre de metal",
      "Muerte en el aire",
      "Atlántida destruida",
      "Muerte en llamas",
      "Regreso a la superficie",
    ],
  },
];

const homeRows: { name: string; slugs: string[] }[] = [
  {
    name: "Clásicos del cine mudo",
    // Dramas and fantasy first: the comedies lead the next row, so the two don't look alike.
    slugs: sample
      .filter((t) => t.genres.includes("cine-mudo"))
      .sort((a, b) => Number(a.genres.includes("comedia")) - Number(b.genres.includes("comedia")))
      .map((t) => t.slug),
  },
  {
    name: "Para reír",
    slugs: sample.filter((t) => t.genres.includes("comedia")).map((t) => t.slug),
  },
  { name: "Seriales de aventura", slugs: ["flash-gordon-1936", "el-reino-submarino-1936"] },
  {
    name: "Noches de terror",
    slugs: sample.filter((t) => t.genres.includes("terror")).map((t) => t.slug),
  },
  {
    name: "Policiales en blanco y negro",
    slugs: sample.filter((t) => t.genres.includes("policial")).map((t) => t.slug),
  },
];

/**
 * Downloads the sample posters once, so devices load them from the dev API instead of
 * Wikimedia, which rate-limits apps that ask for many images at once (HTTP 429).
 * Returns the local URL of each poster, by slug; failed downloads keep the remote URL.
 */
async function downloadPosters(baseUrl: string): Promise<Map<string, string>> {
  await mkdir(SAMPLE_IMAGES_DIR, { recursive: true });
  const urls = new Map<string, string>();
  for (const t of sample) {
    const file = path.join(SAMPLE_IMAGES_DIR, `${t.slug}.jpg`);
    if (!existsSync(file)) {
      for (let attempt = 1; attempt <= 4; attempt++) {
        // Wikimedia asks clients to say who they are. Network errors count as a failed try.
        const res = await fetch(t.poster, {
          headers: { "User-Agent": "Mira/0.1 (dev sample catalog download)" },
        }).catch(() => null);
        if (res?.ok) {
          await writeFile(file, Buffer.from(await res.arrayBuffer()));
          break;
        }
        // 429: too many requests. Back off and try again.
        await new Promise((r) => setTimeout(r, 5000 * attempt));
      }
      // One at a time with a pause: Wikimedia limits bursts.
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (existsSync(file)) urls.set(t.slug, `${baseUrl}/${t.slug}.jpg`);
  }
  return urls;
}

export async function seed(
  databaseUrl: string,
  posters: Map<string, string> = new Map(),
): Promise<void> {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
  const db = drizzle(pool, { schema });
  try {
    await db.transaction(async (tx) => {
      const genreIds = new Map<string, string>();
      for (const [slug, name] of Object.entries(genreList)) {
        const [row] = await tx
          .insert(genres)
          .values({ slug, name })
          .onConflictDoUpdate({ target: genres.slug, set: { name } })
          .returning({ id: genres.id });
        genreIds.set(slug, row!.id);
      }

      const titleIds = new Map<string, string>();
      for (const t of sample) {
        const values = {
          kind: t.chapters ? ("series" as const) : ("movie" as const),
          slug: t.slug,
          name: t.name,
          synopsis: t.synopsis,
          year: t.year,
          rating: t.rating,
          runtimeMinutes: t.chapters ? null : (t.runtimeMinutes ?? null),
          posterUrl: posters.get(t.slug) ?? t.poster,
          backdropUrl: null,
        };
        const [row] = await tx
          .insert(titles)
          .values({ ...values, publishedAt: sql`now()` })
          .onConflictDoUpdate({
            target: titles.slug,
            set: {
              ...values,
              publishedAt: sql`coalesce(${titles.publishedAt}, now())`,
              updatedAt: sql`now()`,
            },
          })
          .returning({ id: titles.id });
        const id = row!.id;
        titleIds.set(t.slug, id);

        await tx.delete(titleGenres).where(eq(titleGenres.titleId, id));
        await tx
          .insert(titleGenres)
          .values(t.genres.map((g) => ({ titleId: id, genreId: genreIds.get(g)! })));

        if (t.chapters) {
          const [season] = await tx
            .insert(seasons)
            .values({ titleId: id, number: 1, name: "Serial completo" })
            .onConflictDoUpdate({
              target: [seasons.titleId, seasons.number],
              set: { name: "Serial completo" },
            })
            .returning({ id: seasons.id });
          await tx.delete(episodes).where(eq(episodes.seasonId, season!.id));
          await tx.insert(episodes).values(
            t.chapters.map((name, i) => ({
              seasonId: season!.id,
              number: i + 1,
              name,
              runtimeMinutes: 20,
            })),
          );
        }
      }

      // Rows are recreated by name, leaving rows created by hand untouched.
      await tx.delete(rails).where(
        inArray(
          rails.name,
          homeRows.map((r) => r.name),
        ),
      );
      for (const [position, row] of homeRows.entries()) {
        const [rail] = await tx
          .insert(rails)
          .values({ name: row.name, position, published: true })
          .returning({ id: rails.id });
        await tx.insert(railItems).values(
          row.slugs.map((slug, i) => ({
            railId: rail!.id,
            titleId: titleIds.get(slug)!,
            position: i,
          })),
        );
      }
    });
  } finally {
    await pool.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The sample catalog is for development only; refusing to run in production.");
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // Devices reach the dev API at 127.0.0.1:3000 through `adb reverse` (README, "Apps").
  const base = process.env.SAMPLE_IMAGES_URL ?? "http://127.0.0.1:3000/sample-images";
  const posters = await downloadPosters(base);
  await seed(url, posters);
  console.log(`Posters served by the dev API: ${posters.size} of ${sample.length}.`);
  console.log(`Sample catalog loaded: ${sample.length} titles, ${homeRows.length} home rows.`);
}
