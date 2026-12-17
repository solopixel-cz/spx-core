import { z } from "zod";
import { timestampSchema } from "./timestamp";

/** Nejvýš lidí v týmu kanceláře (členové s vizitkou i ruční). */
export const TEAM_MAX_MEMBERS = 60;
/** Fotka člena: velikost souboru a typy. */
export const TEAM_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const TEAM_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Id ručního člena: nanoid z formuláře, je i v cestě fotky ve Storage. */
export const manualMemberIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,40}$/, "Neplatné id člena");

/** Id klienta v požadavku (ředitel nebo člen s vizitkou). */
export const teamClientIdSchema = z.string().min(1).max(128).regex(/^[^/]+$/, "Neplatné id klienta");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Nejvýš ${max} znaků`)
    .nullish()
    .transform((v) => v || undefined);

/** Člen týmu bez vizitky (`clients.team.manual`). */
export const manualMemberSchema = z.object({
  id: manualMemberIdSchema,
  name: z.string().trim().min(1, "Vyplňte jméno").max(120, "Nejvýš 120 znaků"),
  role: optionalText(120),
  photoUrl: z
    .url()
    .max(1000)
    .nullish()
    .transform((v) => v || undefined),
  phone: optionalText(40),
  email: optionalText(120).refine((v) => !v || z.email().safeParse(v).success, "Zadejte platný e-mail"),
});

export type ManualMember = z.output<typeof manualMemberSchema>;

/** PUT /api/clients/[id]/team */
export const officeTeamInputSchema = z.object({
  name: optionalText(120),
  order: z.array(teamClientIdSchema).max(TEAM_MAX_MEMBERS, `V týmu může být nejvýš ${TEAM_MAX_MEMBERS} lidí`),
  manual: z.array(manualMemberSchema).max(TEAM_MAX_MEMBERS, `V týmu může být nejvýš ${TEAM_MAX_MEMBERS} lidí`),
});

export type OfficeTeamInput = z.output<typeof officeTeamInputSchema>;

/** `clients.team`: existuje jen u ředitele kanceláře. */
export const officeTeamSchema = z.object({
  name: z.string().optional(),
  order: z.array(z.string()),
  manual: z.array(manualMemberSchema),
  photos: z.record(z.string(), z.string()).optional(), // clientId → fotka jen na web místo fotky z vizitky
  updatedAt: timestampSchema,
  updatedBy: z.string(),
});
