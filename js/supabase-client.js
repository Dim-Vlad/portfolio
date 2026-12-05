/* =========================================================
   Client Supabase partagé + helpers
   ========================================================= */
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

const cfg = window.PORTFOLIO_CONFIG || {};

export const isConfigured = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);

export const supabase = isConfigured
  ? createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
  : null;

export const BUCKET = "project-images";
export const FILES_BUCKET = "project-files";

/* ---- Lecture des projets (publique) ---- */
export async function fetchProjects() {
  if (!isConfigured) {
    return (window.SEED_PROJECTS || []).map((p, i) => ({ id: "seed-" + i, ...p }));
  }
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

/* ---- Lecture d'un seul projet (page dédiée) ---- */
export async function fetchProject(id) {
  if (!isConfigured) {
    const all = await fetchProjects();
    return all.find((p) => String(p.id) === String(id)) || null;
  }
  const { data, error } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

/* ---- Écriture (admin, authentifié) ---- */
export async function saveProject(project) {
  const payload = { ...project };
  delete payload.id;
  if (project.id) {
    const { data, error } = await supabase
      .from("projects")
      .update(payload)
      .eq("id", project.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase
    .from("projects")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteProject(id) {
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) throw error;
}

/* ---- Réordonnancement : applique l'ordre de la liste d'ids ---- */
export async function saveOrder(ids) {
  const results = await Promise.all(
    ids.map((id, i) =>
      supabase.from("projects").update({ sort_order: i }).eq("id", id)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed) throw failed.error;
}

/* ---- Contenus éditables (À propos, Parcours) ---- */
export async function fetchSettings() {
  if (!isConfigured) return {};
  const { data, error } = await supabase.from("settings").select("key,value");
  if (error) throw error;
  const out = {};
  (data || []).forEach((row) => { out[row.key] = row.value; });
  return out;
}

export async function saveSetting(key, value) {
  const { error } = await supabase
    .from("settings")
    .upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw error;
}

/* ---- Upload d'une image (couverture ou galerie) ---- */
export async function uploadImage(file, folder = "covers") {
  const ext = (file.name.split(".").pop() || "png").toLowerCase();
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/* ---- Upload d'un fichier téléchargeable (.exe, .zip…) ----
   Le nom d'origine est conservé dans le chemin, et l'URL publique force
   le téléchargement (Content-Disposition: attachment) sous ce nom. */
export async function uploadDownload(file) {
  const safeName = file.name.replace(/[^\w.\-]+/g, "_");
  const path = `${Date.now()}/${safeName}`;
  const { error } = await supabase.storage.from(FILES_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type || "application/octet-stream",
  });
  if (error) throw error;
  const { data } = supabase.storage.from(FILES_BUCKET).getPublicUrl(path, { download: safeName });
  return data.publicUrl;
}
