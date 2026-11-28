import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

type UserRole = "farmer" | "user" | "wholesaler";

export async function ensureUserProfile(user: User) {
  const { data: existing } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) return existing;

  const rawRole = user.user_metadata?.role;
  const role: UserRole =
    rawRole === "farmer" || rawRole === "wholesaler" || rawRole === "user"
      ? rawRole
      : "farmer";
  const fullName =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()) ||
    user.email?.split("@")[0] ||
    "Farmer";

  const { data: created, error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: fullName, role }, { onConflict: "id" })
    .select("id, full_name, role")
    .single();

  if (error) throw error;
  return created;
}
