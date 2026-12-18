import { fileURLToPath } from "node:url";

/** Posters of the dev sample catalog, downloaded by the seed and served by the dev API. */
export const SAMPLE_IMAGES_DIR = fileURLToPath(new URL("../../.sample-images/", import.meta.url));
