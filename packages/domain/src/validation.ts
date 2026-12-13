import { AVATAR_PATTERN, limits } from "./limits.js";

/**
 * Form checks with the same rules as the API, so apps can show the problem while the
 * user types instead of after a round trip. Each returns a message, or null when valid.
 */

// Pragmatic check: something@something.tld, no spaces. The API has the final word.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function validateEmail(email: string): string | null {
  const value = normalizeEmail(email);
  if (!value) return "Ingresá tu email.";
  if (value.length > limits.email.max || !EMAIL.test(value)) return "Ingresá un email válido.";
  return null;
}

export function validatePassword(password: string, email = ""): string | null {
  if (password.length < limits.password.min) {
    return `Usá al menos ${limits.password.min} caracteres.`;
  }
  if (password.length > limits.password.max) {
    return `Usá como máximo ${limits.password.max} caracteres.`;
  }
  if (email && password.toLowerCase() === normalizeEmail(email)) {
    return "La contraseña no puede ser tu email.";
  }
  return null;
}

export function validateProfileName(name: string): string | null {
  const value = name.trim();
  if (!value) return "Ingresá un nombre.";
  if (value.length > limits.profileName.max) {
    return `Usá como máximo ${limits.profileName.max} caracteres.`;
  }
  return null;
}

export const isValidAvatar = (avatar: string) => AVATAR_PATTERN.test(avatar);
