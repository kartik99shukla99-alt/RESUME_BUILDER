import "server-only";
import { PDFParse } from "pdf-parse";

const MAX_EXTRACTED_CHARACTERS = 100_000;

export async function extractPdfText(input: Uint8Array): Promise<string> {
  const header = input instanceof Uint8Array ? Buffer.from(input.subarray(0, Math.min(input.byteLength, 1024))).toString("latin1") : "";
  if (!(input instanceof Uint8Array) || input.byteLength < 5 || !header.includes("%PDF-")) {
    throw new Error("The uploaded file is not a valid PDF.");
  }
  const parser = new PDFParse({ data: input });
  try {
    const result = await parser.getText();
    return result.text
      .replace(/\u0000/g, "")
      .replace(/\r\n?/g, "\n")
      .replace(/-\n(?=\p{Ll})/gu, "")
      .replace(/[\t ]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, MAX_EXTRACTED_CHARACTERS);
  } finally {
    await parser.destroy();
  }
}
