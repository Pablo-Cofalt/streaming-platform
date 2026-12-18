import type { paths } from "./schema.js";

type Json<T> = T extends { content: { "application/json": infer B } } ? B : never;
type Ok<P extends keyof paths, M extends keyof paths[P], S extends number> = paths[P][M] extends {
  responses: infer R;
}
  ? S extends keyof R
    ? Json<R[S]>
    : never
  : never;
type Body<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  requestBody?: infer B;
}
  ? Json<NonNullable<B>>
  : never;

/** Shapes of the API, generated from apps/api/openapi.json. */
export type AuthResult = Ok<"/auth/login", "post", 200>;
export type Account = AuthResult["account"];
export type Profile = AuthResult["profiles"][number];
export type Tokens = AuthResult["tokens"];
export type DeviceSession = Ok<"/auth/sessions", "get", 200>[number];

export type SignUpBody = Body<"/auth/signup", "post">;
export type LoginBody = Body<"/auth/login", "post">;
export type DeviceInfo = LoginBody["device"];
export type CreateProfileBody = Body<"/profiles", "post">;
export type UpdateProfileBody = Body<"/profiles/{id}", "patch">;

type Query<P extends keyof paths> = paths[P] extends { get: { parameters: { query?: infer Q } } }
  ? NonNullable<Q>
  : never;

export type HomeResponse = Ok<"/catalog/home", "get", 200>;
export type Rail = HomeResponse["rails"][number];
export type TitleCard = Rail["titles"][number];
export type TitlePage = Ok<"/catalog/search", "get", 200>;
export type TitleDetail = Ok<"/catalog/titles/{id}", "get", 200>;
export type Season = TitleDetail["seasons"][number];
export type Episode = Season["episodes"][number];
export type SearchParams = Query<"/catalog/search">;
