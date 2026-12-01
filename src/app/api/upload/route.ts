import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import crypto from "crypto";
import path from "path";
import {
  getSessionFromCookies,
  checkRateLimit,
  getClientIp,
} from "@/lib/auth";
import { detectSafeImageType } from "@/lib/image-validation";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized: Please sign in to upload images." },
        { status: 401 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`upload:${session.id}:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait a minute." },
        { status: 429 }
      );
    }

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

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: "Image exceeds maximum 5MB file size limit." },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const detected = detectSafeImageType(buffer);
      if (!detected) {
        return NextResponse.json(
          {
            error:
              "Invalid image content. Only authentic JPEG, PNG, WebP, or AVIF images are allowed.",
          },
          { status: 400 }
        );
      }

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
        const base64Data = `data:${detected.mime};base64,${buffer.toString("base64")}`;
        const timestamp = Math.round(Date.now() / 1000);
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

      // Local storage in public/uploads using verified extension only
      try {
        const safeName = `item-${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${detected.ext}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, safeName), buffer);
        return NextResponse.json({
          url: `/uploads/${safeName}`,
          provider: "LOCAL_STORAGE",
        });
      } catch {
        const base64Url = `data:${detected.mime};base64,${buffer.toString("base64")}`;
        return NextResponse.json({
          url: base64Url,
          provider: "INLINE_DATA_URI",
        });
      }
    }

    // JSON body URL validation — enforce HTTPS only (no http:// mixed content or javascript:)
    const body = await request.json();
    const url = String(body.url || "").trim();
    if (!url || (!url.startsWith("https://") && !url.startsWith("/uploads/"))) {
      return NextResponse.json(
        { error: "Please provide a valid https:// image URL." },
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
