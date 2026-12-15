import { randomBytes, createHash } from "node:crypto";

const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";

export function id(prefix: string, length = 12) {
  const bytes = randomBytes(length);
  let out = "";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return `${prefix}_${out}`;
}

export function code(length = 8) {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(length);
  let out = "";
  for (const byte of bytes) out += letters[byte % letters.length];
  return out;
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const token = () => randomBytes(32).toString("base64url");
