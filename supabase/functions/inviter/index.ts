// Home : envoi d'un e-mail d'invitation à rejoindre le foyer (Supabase Edge Function « inviter »).
// Appelée par l'application (utilisateur connecté) avec {"email": "...", "prenom": "..."}.
// Secrets à définir : SMTP_USER (adresse Gmail d'envoi) et SMTP_PASS (mot de passe d'application Gmail).
import nodemailer from "npm:nodemailer@6.9.16";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const APP_URL = "https://fmenutdev.github.io/courses-arsenal/";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "Utilisez POST" }, 405);

  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await db.auth.getUser(jwt);
  if (!u || !u.user) return json({ erreur: "Connexion requise" }, 401);

  // deno-lint-ignore no-explicit-any
  const b: any = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase();
  const prenom = String(b.prenom || "").trim().slice(0, 40);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return json({ erreur: "Adresse e-mail invalide" }, 400);

  const { data: m, error: em } = await db.from("membres").select("foyer_id, prenom").eq("user_id", u.user.id).maybeSingle();
  if (em) return json({ erreur: "Lecture impossible : " + em.message }, 500);
  if (!m) return json({ erreur: "Vous ne faites partie d'aucun foyer" }, 403);
  const { data: f, error: ef } = await db.from("foyers").select("nom, code").eq("id", m.foyer_id).single();
  if (ef || !f) return json({ erreur: "Foyer introuvable" + (ef ? " : " + ef.message : "") }, 500);

  const depuis = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db.from("invitations").select("id", { count: "exact", head: true }).eq("foyer_id", m.foyer_id).gte("envoye", depuis);
  if ((count || 0) >= 10) return json({ erreur: "Limite atteinte : 10 invitations par jour" }, 429);

  const user = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  if (!user || !pass) return json({ erreur: "Envoi d'e-mails non configuré (secrets SMTP_USER et SMTP_PASS)" }, 500);

  const qui = m.prenom || "Un membre du foyer", bonjour = prenom ? `Bonjour ${prenom},` : "Bonjour,";
  const texte = `${bonjour}

${qui} vous invite à rejoindre le foyer « ${f.nom} » sur Home : le planning de la famille, les tâches, les menus et les listes de courses partagées.

1. Sur votre iPhone, ouvrez ce lien dans Safari : ${APP_URL}
2. Touchez Partager, puis « Sur l'écran d'accueil », puis « Ajouter ».
3. Ouvrez Home depuis sa nouvelle icône et saisissez cette adresse e-mail : ${email}
   Vous recevrez un code de connexion (pensez aux courriers indésirables).
4. Indiquez votre prénom et le code d'invitation du foyer : ${f.code}
   puis touchez « Rejoindre le foyer ».

À bientôt sur Home !`;
  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:16px;line-height:1.5;color:#151816;max-width:520px">
<h2 style="color:#1E7A4C;margin:0 0 12px">Home</h2>
<p>${esc(bonjour)}</p>
<p><b>${esc(qui)}</b> vous invite à rejoindre le foyer <b>« ${esc(f.nom)} »</b> sur Home : le planning de la famille, les tâches, les menus et les listes de courses partagées.</p>
<ol style="padding-left:20px">
<li>Sur votre iPhone, ouvrez ce lien dans <b>Safari</b> :<br><a href="${APP_URL}" style="color:#1E7A4C">${APP_URL}</a></li>
<li>Touchez <b>Partager</b>, puis <b>« Sur l'écran d'accueil »</b>, puis <b>Ajouter</b>.</li>
<li>Ouvrez Home depuis sa nouvelle icône et saisissez cette adresse e-mail : <b>${esc(email)}</b><br>Vous recevrez un code de connexion (pensez aux courriers indésirables).</li>
<li>Indiquez votre prénom et le code d'invitation du foyer :<br><span style="font-size:24px;letter-spacing:4px;font-weight:700">${esc(f.code)}</span><br>puis touchez <b>« Rejoindre le foyer »</b>.</li>
</ol>
<p>À bientôt sur Home !</p></div>`;

  try {
    const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
    await t.sendMail({ from: `"Home" <${user}>`, to: email, replyTo: u.user.email || undefined,
      subject: `${qui} vous invite à rejoindre Home`, text: texte, html });
  } catch (e) {
    return json({ erreur: "Envoi de l'e-mail impossible : " + String((e as Error)?.message || e).slice(0, 300) }, 502);
  }
  await db.from("invitations").insert({ foyer_id: m.foyer_id, email, prenom: prenom || null, par: m.prenom || null });
  return json({ ok: true });
});
