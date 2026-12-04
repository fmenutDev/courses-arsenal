/* Configuration de Courses Arsenal.
   Laisser vide : l'application fonctionne en mode démonstration, sur cet appareil uniquement.
   - supabaseUrl : « Project URL » du projet Supabase
   - supabaseKey : la clé publique (« Publishable » ou « anon public »).
     Elle est faite pour être publique : la protection des données vient des règles
     de sécurité du fichier supabase/schema.sql. Ne jamais mettre ici la clé secrète. */
window.COURSES_CONFIG = {
  supabaseUrl: 'https://okqporasfbhqumxkpuxm.supabase.co',
  supabaseKey: 'sb_publishable_-Wn9tIyDwRKEUVnAbKCqvg_C3Nfasbt',
  // Clé publique d'envoi des notifications (la clé privée reste dans Supabase)
  vapidPublic: 'BD6KJyQUV1vWy8L5G0jPGyeJINlVehkIk1g615j1aCMIjZXCDvwwbpNmmOV_Hi7sBHpOvZBEBWOzdW9MtKaotFg'
};
