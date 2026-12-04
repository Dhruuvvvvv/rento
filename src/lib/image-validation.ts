/**
 * Validates actual file magic bytes and returns a safe extension + canonical MIME type.
 * Prevents extension spoofing and same-origin Stored XSS (.html / .svg uploads).
 */
export function detectSafeImageType(
  buffer: Buffer
): { ext: "jpg" | "png" | "webp" | "avif"; mime: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  // AVIF: ....ftypavif or ....ftypavis
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii");
    if (brand === "avif" || brand === "avis" || brand === "mif1") {
      return { ext: "avif", mime: "image/avif" };
    }
  }

  return null;
}

/**
 * Validates that an image URL is either a safe HTTPS URL or a normalized local
 * /uploads/ or /images/ path without path traversal or dangerous schemes.
 */
export function isSafeImageUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 1000) return false;
  if (value.includes("..") || value.includes("\\") || /[\r\n\0]/.test(value)) {
    return false;
  }
  if (value.startsWith("/uploads/") || value.startsWith("/images/")) {
    return /^\/(uploads|images)\/[a-zA-Z0-9._\-/]+$/.test(value);
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
