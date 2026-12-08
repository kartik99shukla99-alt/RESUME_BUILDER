import "server-only";
import mammoth from "mammoth";

const MAX_EXTRACTED_CHARACTERS = 100_000;

export async function extractDocxText(input: Uint8Array): Promise<string> {
  if (!(input instanceof Uint8Array) || input.byteLength < 4 || input[0] !== 0x50 || input[1] !== 0x4b) {
    throw new Error("The uploaded file is not a valid DOCX document.");
  }
  const result = await mammoth.extractRawText({ buffer: Buffer.from(input) });
  return result.value
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\t ]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARACTERS);
}
