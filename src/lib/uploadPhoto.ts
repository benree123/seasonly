import { createClient } from "@/lib/supabase/client";
import { PHOTO_BUCKET } from "@/lib/constants";

// Shrinks big phone photos (often 5–10 MB) to max 1600px so uploads are fast.
async function prepareImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file; // browser can't read this format; upload the original
  }
}

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

// Uploads a photo straight from the browser to Supabase Storage and returns its public URL.
export async function uploadPhoto(file: File, folder = ""): Promise<string> {
  const supabase = createClient();
  const image = await prepareImage(file);
  const path = `${folder ? `${folder}/` : ""}${crypto.randomUUID()}.${EXTENSIONS[image.type] ?? "jpg"}`;
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, image, { contentType: image.type || "image/jpeg" });
  if (error) throw error;
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}
