// Home : réception des positions envoyées par le raccourci de l'iPhone (Supabase Edge Function « position »).
// Corps attendu (JSON) : {"jeton": "...", "lat": 48.8, "lon": 2.3, "batterie": 54, "motif": "heure"}
// - Le jeton est comparé à son empreinte enregistrée depuis Home (Réglages → Où est mon téléphone ?).
// - Un envoi « appli » est ignoré s'il existe déjà une position de moins de 15 minutes.
// - Les positions de plus de 8 heures sont effacées à chaque envoi.
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const nombre = (v: unknown) => { const n = parseFloat(String(v ?? "").replace(",", ".").replace(/[^0-9.eE+\-]/g, "")); return Number.isFinite(n) ? n : NaN };
async function empreinte(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erreur: "Utilisez POST" }, 405);
  // deno-lint-ignore no-explicit-any
  const b: any = await req.json().catch(() => ({}));
  const jeton = String(b.jeton || "").trim();
  if (jeton.length < 20) return json({ erreur: "Jeton manquant" }, 401);
  const { data: j, error } = await db.from("telephone_jeton").select("foyer_id").eq("jeton_hash", await empreinte(jeton)).maybeSingle();
  if (error) return json({ erreur: "Lecture impossible : " + error.message }, 500);
  if (!j) return json({ erreur: "Jeton inconnu ou remplacé" }, 401);

  const lat = nombre(b.lat), lon = nombre(b.lon);
  if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) return json({ erreur: "Position invalide", recu: { lat: b.lat, lon: b.lon } }, 400);
  const bat = nombre(b.batterie), batterie = Number.isFinite(bat) ? Math.round(bat <= 1 && bat > 0 ? bat * 100 : bat) : null;
  const motif = String(b.motif || "manuel").trim().toLowerCase().slice(0, 40) || "manuel";
  const now = Date.now();

  if (motif === "appli") {
    const { data: der } = await db.from("positions").select("quand").eq("foyer_id", j.foyer_id).order("quand", { ascending: false }).limit(1);
    if (der && der[0] && now - new Date(der[0].quand).getTime() < 15 * 60 * 1000) return json({ ok: true, ignore: "position récente" });
  }
  const ins = await db.from("positions").insert({ foyer_id: j.foyer_id, lat, lon, batterie, motif });
  if (ins.error) return json({ erreur: "Enregistrement impossible : " + ins.error.message }, 500);
  await db.from("positions").delete().eq("foyer_id", j.foyer_id).lt("quand", new Date(now - 8 * 3600 * 1000).toISOString());
  await db.from("telephone_jeton").update({ dernier_envoi: new Date(now).toISOString() }).eq("foyer_id", j.foyer_id);
  return json({ ok: true });
});
