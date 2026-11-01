import { z } from "zod";

import { ROLES } from "./constants.js";

export const roleSchema = z.enum(ROLES);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Format email tidak valid."));

export const passwordSchema = z
  .string()
  .min(8, "Kata sandi minimal 8 karakter.");

export const nameSchema = z
  .string()
  .trim()
  .min(1, "Nama wajib diisi.")
  .max(100, "Nama maksimal 100 karakter.");

export const idSchema = z.string().trim().min(1, "ID wajib diisi.");

export const isoDateTimeSchema = z.iso.datetime({
  message: "Format waktu tidak valid (gunakan ISO 8601 UTC).",
});
