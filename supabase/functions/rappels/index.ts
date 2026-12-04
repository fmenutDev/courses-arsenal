// Home : fonction d'envoi des rappels de tâches (Supabase Edge Function « rappels »).
// - Appelée toutes les 15 minutes par une tâche programmée (pg_cron), avec l'en-tête x-cron-secret.
// - Appelée par l'application avec {"test": true} pour envoyer une notification d'essai à l'utilisateur connecté.
// Secrets à définir : VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT, CRON_SECRET.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const TZ = "Europe/Paris";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

/* ---------- Dates (heure de Paris) ---------- */
const pad = (n: number) => String(n).padStart(2, "0");
function maintenant() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}
const parseD = (s: string) => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)) };
const isoD = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addD = (s: string, n: number) => { const d = parseD(s); d.setUTCDate(d.getUTCDate() + n); return isoD(d) };
const diffD = (a: string, b: string) => Math.round((parseD(b).getTime() - parseD(a).getTime()) / 864e5);
const dowOf = (s: string) => (parseD(s).getUTCDay() + 6) % 7 + 1;
const mondayOf = (s: string) => addD(s, -((parseD(s).getUTCDay() + 6) % 7));
const minutes = (jour: string, hm: string) => { const [h, m] = hm.split(":").map(Number); return parseD(jour).getTime() / 6e4 + h * 60 + m };
const jourCourt = (s: string) => parseD(s).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/* ---------- Répétitions (même calcul que l'application) ---------- */
// deno-lint-ignore no-explicit-any
type Any = any;
function occurrences(ev: Any, from: string, to: string) {
  const r = ev.recurrence || { freq: "none" }, res: Any[] = [];
  const push = (d: string) => { const ex = (ev.exceptions || {})[d]; if (ex === "annule") return; if (d < from || d > to) return;
    res.push({ date: d, o: ex && typeof ex === "object" ? { ...ev, ...ex } : ev }) };
  if (!r.freq || r.freq === "none") { push(ev.debut); return res }
  const until = r.jusqu && r.jusqu < to ? r.jusqu : to, start = from, iv = Math.max(1, (r.interval | 0) || 1);
  if (until < ev.debut) return res;
  if (r.freq === "daily") { const k = Math.max(0, Math.ceil(diffD(ev.debut, start) / iv)); for (let d = addD(ev.debut, k * iv); d <= until; d = addD(d, iv)) push(d) }
  else if (r.freq === "weekly") { const js = r.jours && r.jours.length ? r.jours : [dowOf(ev.debut)], w0 = mondayOf(ev.debut);
    for (let w = mondayOf(start < ev.debut ? ev.debut : start); w <= until; w = addD(w, 7)) { if ((diffD(w0, w) / 7) % iv) continue;
      for (const j of [...js].sort()) { const d = addD(w, j - 1); if (d >= ev.debut && d <= until && d >= start) push(d) } } }
  else if (r.freq === "monthly" || r.freq === "yearly") { const b = parseD(ev.debut), day = b.getUTCDate(); const s0 = parseD(start < ev.debut ? ev.debut : start);
    let y = s0.getUTCFullYear(), m = r.freq === "yearly" ? b.getUTCMonth() : s0.getUTCMonth();
    for (let n = 0; n < 600; n++) { const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), d = isoD(new Date(Date.UTC(y, m, Math.min(day, last)))); if (d > until) break;
      const steps = r.freq === "yearly" ? y - b.getUTCFullYear() : (y - b.getUTCFullYear()) * 12 + m - b.getUTCMonth();
      if (d >= ev.debut && d >= start && steps % iv === 0) push(d);
      if (r.freq === "yearly") y++; else { m++; if (m > 11) { m = 0; y++ } } } }
  return res;
}
function tacheObj(r: Any) { const d = String(r.echeance).slice(0, 10); return { ...r, debut: d, fin: d } }
function tOcc(t: Any, from: string, to: string) {
  return occurrences(t, addD(from, -90), addD(to, 90)).map((oc) => ({ ...oc, jour: oc.o.date || oc.date })).filter((oc) => oc.jour >= from && oc.jour <= to);
}
const silence = (hm: string, p: Any) => { const a = p.silence_debut || "22:00", b = p.silence_fin || "07:00"; if (a === b) return false; return a > b ? (hm >= a || hm < b) : (hm >= a && hm < b) };

/* ---------- Envoi ---------- */
const erreurs: string[] = [];
async function envoyer(sub: Any, titre: string, corps: string, tag: string) {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ title: titre, body: corps, tag, url: "./" }), { TTL: 6 * 3600 });
    return true;
  } catch (e: Any) {
    if (e && (e.statusCode === 404 || e.statusCode === 410)) await db.from("push_abonnements").delete().eq("id", sub.id);
    const msg = `${(e && e.statusCode) || ""} ${(e && (e.body || e.message)) || e}`.trim().slice(0, 300);
    erreurs.push(msg); console.warn("Envoi impossible", msg);
    return false;
  }
}

async function rappels() {
  const now = maintenant(), nowMin = minutes(now.jour, now.hm), demain = addD(now.jour, 1);
  const { data: subs } = await db.from("push_abonnements").select("*").not("membre_id", "is", null);
  if (!subs || !subs.length) return { envoyes: 0 };
  const foyers = [...new Set(subs.map((s: Any) => s.foyer_id))];
  const { data: taches } = await db.from("taches").select("*").in("foyer_id", foyers);
  const { data: deja } = await db.from("push_envois").select("cle").gte("envoye", new Date(Date.now() - 4 * 864e5).toISOString());
  const envoyes = new Set((deja || []).map((x: Any) => x.cle));
  let n = 0;
  for (const t0 of taches || []) {
    const t = tacheObj(t0);
    for (const oc of tOcc(t, addD(now.jour, -30), demain)) {
      const o = oc.o, faits = (t.faits || {})[oc.date] || {};
      for (const m of (o.responsables || [])) {
        if (faits[m]) continue;
        const moments: [string, number, string][] = [];
        moments.push(["veille", minutes(addD(oc.jour, -1), "19:00"), `Demain : ${o.titre}`]);
        if (o.heure) { const hm = o.heure.slice(0, 5); moments.push(["jour", minutes(oc.jour, hm) - 60, `À ${hm.replace(":", " h ")} : ${o.titre}`]) }
        else moments.push(["jour", minutes(oc.jour, "08:00"), `Aujourd'hui : ${o.titre}`]);
        if (o.obligatoire !== false && oc.jour < now.jour) moments.push(["retard", minutes(now.jour, "09:00"), `En retard : ${o.titre} (prévue ${jourCourt(oc.jour)})`]);
        for (const [type, quand, texte] of moments) {
          if (quand > nowMin || quand < nowMin - 12 * 60) continue;
          for (const s of subs.filter((x: Any) => x.foyer_id === t.foyer_id && x.membre_id === m)) {
            const p = s.prefs || {};
            if (p[type] === false || silence(now.hm, p)) continue;
            const cle = `${t.id}|${oc.date}|${type}|${s.id}|${type === "retard" ? now.jour : ""}`;
            if (envoyes.has(cle)) continue;
            if (await envoyer(s, "Home · Tâches", texte, `${t.id}-${oc.date}`)) n++;
            envoyes.add(cle);
            await db.from("push_envois").insert({ cle, foyer_id: t.foyer_id });
          }
        }
      }
    }
  }
  await db.from("push_envois").delete().lt("envoye", new Date(Date.now() - 7 * 864e5).toISOString());
  return { envoyes: n };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const body = await req.json().catch(() => ({}));
  if (body && body.test) {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data } = await db.auth.getUser(jwt);
    if (!data || !data.user) return json({ erreur: "Connexion requise" }, 401);
    const { data: subs, error } = await db.from("push_abonnements").select("*").eq("user_id", data.user.id);
    if (error) return json({ envoyes: 0, abonnements: 0, erreurs: ["lecture : " + error.message] });
    erreurs.length = 0; let n = 0;
    for (const s of subs || []) if (await envoyer(s, "Home", "Les notifications fonctionnent sur ce téléphone.", "test")) n++;
    return json({ envoyes: n, abonnements: (subs || []).length, erreurs });
  }
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return json({ erreur: "Non autorisé" }, 401);
  return json(await rappels());
});
