import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return NextResponse.json(
          { error: "No image file provided." },
          { status: 400 }
        );
      }

      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return NextResponse.json(
          {
            error:
              "Unsupported file format. Please upload JPEG, PNG, WebP, or AVIF images.",
          },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: "Image exceeds maximum 5MB file size limit." },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      // If Cloudinary credentials are configured, upload to Cloudinary
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      const apiKey = process.env.CLOUDINARY_API_KEY;
      const apiSecret = process.env.CLOUDINARY_API_SECRET;

      if (
        cloudName &&
        apiKey &&
        apiSecret &&
        cloudName !== "your-cloud-name"
      ) {
        const base64Data = `data:${file.type};base64,${buffer.toString("base64")}`;
        const timestamp = Math.round(Date.now() / 1000);
        const crypto = await import("crypto");
        const signature = crypto
          .createHash("sha1")
          .update(`folder=rento&timestamp=${timestamp}${apiSecret}`)
          .digest("hex");

        const cloudForm = new FormData();
        cloudForm.append("file", base64Data);
        cloudForm.append("api_key", apiKey);
        cloudForm.append("timestamp", String(timestamp));
        cloudForm.append("folder", "rento");
        cloudForm.append("signature", signature);

        const cloudRes = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
          { method: "POST", body: cloudForm }
        );

        if (cloudRes.ok) {
          const cloudData = await cloudRes.json();
          return NextResponse.json({
            url: cloudData.secure_url,
            publicId: cloudData.public_id,
            provider: "CLOUDINARY",
          });
        }
      }

      // Local storage in public/uploads (with data URL fallback for serverless)
      try {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const safeName = `item-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, safeName), buffer);
        return NextResponse.json({
          url: `/uploads/${safeName}`,
          provider: "LOCAL_STORAGE",
        });
      } catch {
        const base64Url = `data:${file.type};base64,${buffer.toString("base64")}`;
        return NextResponse.json({
          url: base64Url,
          provider: "INLINE_DATA_URI",
        });
      }
    }

    // JSON body URL validation
    const body = await request.json();
    const url = String(body.url || "").trim();
    if (!url || (!url.startsWith("http://") && !url.startsWith("https://") && !url.startsWith("/"))) {
      return NextResponse.json(
        { error: "Please provide a valid https:// or local image URL." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      url,
      provider: "EXTERNAL_URL",
    });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json(
      { error: "Image upload failed." },
      { status: 500 }
    );
  }
}

