import { limits } from "./limits.js";

/**
 * User-facing texts, in Spanish (rioplatense, like the brand). Kept in one place so
 * more languages can be added later without touching screens.
 */
export const errorCodes = [
  "INVALID_CREDENTIALS",
  "EMAIL_TAKEN",
  "UNAUTHENTICATED",
  "TOO_MANY_REQUESTS",
  "PROFILE_LIMIT",
  "LAST_PROFILE",
  "NOT_FOUND",
  "FORBIDDEN",
  "ALREADY_EXISTS",
  "VALIDATION_FAILED",
  "NETWORK",
  "UNKNOWN",
] as const;
export type ErrorCode = (typeof errorCodes)[number];

const minutes = (seconds: number) => {
  const m = Math.max(1, Math.ceil(seconds / 60));
  return m === 1 ? "1 minuto" : `${m} minutos`;
};

/** Message for an API error code. Unknown codes get a generic text, never a raw code. */
export function errorMessage(code: string, details: { retryAfterSeconds?: number } = {}): string {
  switch (code as ErrorCode) {
    case "INVALID_CREDENTIALS":
      return "El email o la contraseña no son correctos.";
    case "EMAIL_TAKEN":
      return "Ya hay una cuenta con este email. Iniciá sesión.";
    case "UNAUTHENTICATED":
      return "Tu sesión terminó. Volvé a iniciar sesión.";
    case "TOO_MANY_REQUESTS":
      return details.retryAfterSeconds
        ? `Hiciste demasiados intentos. Probá de nuevo en ${minutes(details.retryAfterSeconds)}.`
        : "Hiciste demasiados intentos. Probá de nuevo en unos minutos.";
    case "PROFILE_LIMIT":
      return `Podés tener hasta ${limits.profiles} perfiles.`;
    case "LAST_PROFILE":
      return "La cuenta necesita al menos un perfil.";
    case "NOT_FOUND":
      return "No encontramos lo que buscás.";
    case "FORBIDDEN":
      return "No tenés permiso para hacer esto.";
    case "ALREADY_EXISTS":
      return "Ya existe algo con ese nombre o dirección.";
    case "VALIDATION_FAILED":
      return "Revisá los datos ingresados.";
    case "NETWORK":
      return "No hay conexión. Revisá tu internet y probá de nuevo.";
    default:
      return "Algo salió mal. Probá de nuevo.";
  }
}
