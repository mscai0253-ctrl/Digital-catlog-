import path from "node:path";

export function getSessionSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET environment variable must be set and at least 32 characters long."
    );
  }
  return new TextEncoder().encode(secret);
}

export function getUploadStorageDir(): string {
  const configured = process.env.UPLOAD_STORAGE_DIR || "./storage";
  return path.resolve(process.cwd(), configured);
}
