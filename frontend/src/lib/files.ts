import { config } from "../config";

const ACCEPTED_TYPES = ["application/pdf", "text/plain"];
const ACCEPTED_EXT = /\.(pdf|txt)$/i;

export function validateMaterialFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type) && !ACCEPTED_EXT.test(file.name)) return "Please choose a PDF or plain-text (.txt) file.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > config.maxUploadBytes) return `Files must be ${Math.round(config.maxUploadBytes / 1024 / 1024)} MB or smaller.`;
  return null;
}
