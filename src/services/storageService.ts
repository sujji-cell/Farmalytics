import { supabase } from "@/integrations/supabase/client";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

async function uploadImageToBucket(
  file: File,
  folder: "products" | "community",
  userId: string
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (PNG, JPG, or WEBP).");
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("Image is too large. Please choose a photo under 5 MB.");
  }

  const rawExt = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeExt = /^[a-z0-9]+$/.test(rawExt) ? rawExt : "jpg";
  const filePath = `${folder}/${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from("plant-images")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from("plant-images").getPublicUrl(filePath);
  return data.publicUrl;
}

export async function uploadProductImage(file: File, userId: string): Promise<string> {
  return uploadImageToBucket(file, "products", userId);
}

export async function uploadCommunityImage(file: File, userId: string): Promise<string> {
  return uploadImageToBucket(file, "community", userId);
}
