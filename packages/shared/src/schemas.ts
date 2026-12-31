import { z } from "zod";
import { matchConfig, netConfig, roomConfig } from "./config.ts";
import { dutyIds } from "./content/duties.ts";
import { lookIds } from "./content/looks.ts";
import { professionIds } from "./content/professions.ts";

import { bossPowers } from "./protocol.ts";

/** Runtime checks for everything a client can send. Separate entry point, so the client does not bundle zod. */

// Control, invisible and text-direction characters could be used to imitate another player's name.
const name = z.string().max(100)
  .transform((s) => s.normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1).max(roomConfig.nameLength));
const slot = z.int().min(0).max(14);
const chat = z.string().max(400)
  .transform((s) => s.normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1).max(matchConfig.meeting.chatLength));
const profession = z.enum(professionIds).nullable();
const look = z.enum(lookIds).default("default");
const taskId = z.int().min(0).max(1000);
const answer = z.string().max(200);
const unit = z.number().min(-1).max(1);

export const schemas = {
  "room:create": z.strictObject({ name, look }),
  "room:join": z.strictObject({ name, look, code: z.string().max(20).transform((s) => s.trim().toUpperCase()) }),
  "room:leave": z.strictObject({}),
  "room:ready": z.strictObject({ ready: z.boolean() }),
  "room:settings": z.strictObject({
    spies: z.int().min(1).max(3).nullable().optional(),
    bossPower: z.enum(bossPowers).optional(),
  }),
  "room:kick": z.strictObject({ playerId: z.uuid() }),
  "room:start": z.strictObject({}),
  "room:cancel": z.strictObject({}),
  "room:loaded": z.strictObject({}),
  "room:chat": z.strictObject({ text: chat }),
  "room:profession": z.strictObject({ real: profession.optional(), claimed: profession.optional() }),
  "room:duty": z.strictObject({ duty: z.enum(dutyIds) }),
  "task:open": z.strictObject({ taskId }),
  "task:close": z.strictObject({}),
  "task:draft": z.strictObject({ taskId, step: z.int().min(0).max(10), answer }),
  "task:submit": z.strictObject({ taskId, step: z.int().min(0).max(10), answer, fake: z.boolean().optional() }),
  spectate: z.strictObject({ slot }),
  "power:switch": z.strictObject({ id: z.int().min(0).max(50) }),
  "skill:use": z.strictObject({ camera: z.int().min(0).max(50).optional() }),
  "awaken:use": z.strictObject({ target: z.int().min(0).max(100).optional() }),
  "duty:use": z.strictObject({}),
  "cctv:watch": z.strictObject({ camera: z.int().min(0).max(50).nullable() }),
  "spy:act": z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("mark"), slot }), z.strictObject({ kind: z.literal("jam") }), z.strictObject({ kind: z.literal("blackout") }), z.strictObject({ kind: z.literal("cover") }), z.strictObject({ kind: z.literal("sever") }), z.strictObject({ kind: z.literal("incident") }), z.strictObject({ kind: z.literal("release") }),
  ]),
  "meeting:call": z.strictObject({}),
  "meeting:vote": z.strictObject({ slot: slot.nullable() }),
  "match:chat": z.strictObject({ text: chat }),
  "net:ping": z.strictObject({}),
  input: z.array(z.strictObject({
    seq: z.int().min(0),
    moveX: unit,
    moveZ: unit,
    yaw: z.number().min(-1000).max(1000),
    pitch: z.number().min(-1.6).max(1.6),
    buttons: z.int().min(0).max(127),
  })).min(1).max(netConfig.maxInputsPerMessage),
};
