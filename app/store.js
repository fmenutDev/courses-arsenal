/* Home : données et synchronisation.
   - Mode « démonstration » (pas de Supabase configuré) : tout reste dans ce navigateur.
   - Mode « partagé » : cache local + file d'attente des modifications + temps réel Supabase.
   L'application modifie directement l'objet renvoyé par Store.data() puis appelle Store.save().
   Store compare avec le dernier état connu du serveur et envoie seulement les différences.
   Pour le planning, chaque changement est aussi inscrit dans l'historique (avant / après),
   ce qui permet à son auteur de l'annuler. */
const Store = (() => {
  const CFG = window.COURSES_CONFIG || {};
  const LOCAL_KEY = 'courses-arsenal-maquette-v1';
  // Avec le faux Supabase de test, chaque onglet joue une personne différente : cache séparé par onglet.
  const NS = window.FakeSupabase ? (() => { let n = sessionStorage.getItem('fake-ns'); if (!n) { n = Math.random().toString(36).slice(2, 7); sessionStorage.setItem('fake-ns', n) } return n + ':' })() : '';
  const K = { me: NS + 'courses-me', data: NS + 'courses-data', base: NS + 'courses-base', out: NS + 'courses-outbox' };

  let mode = 'local', sb = null, me = null, gate = null, BASE = null, hooks = {}, loaded = false;
  let db = emptyDb(), base = {}, out = {}, seen = null, undoOf = null;
  let status = 'ok', flushing = false, channel = null, timer = null;

  function emptyDb() { return { articles: [], listes: [], membres: [], presences: [], modeles: [], invites: [], evenements: [], taches: [], repas: [], historique: [] } }
  function fill(d) { for (const k of Object.keys(emptyDb())) if (!Array.isArray(d[k])) d[k] = []; return d }
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch (e) { return null } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false } };
  const clone = o => JSON.parse(JSON.stringify(o));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const configured = () => !!window.FakeSupabase || !!(CFG.supabaseUrl && CFG.supabaseKey && window.supabase);
  const setStatus = s => { status = s; hooks.onStatus && hooks.onStatus() };
  const fid = () => me ? me.foyer_id : 'local';

  /* ---------- Les tables : conversion objets <-> lignes ---------- */
  const T = {
    articles: { pre: 'a', pk: ['foyer_id', 'id'], key: r => 'a:' + r.id,
      rows: () => db.articles.map(a => ({ foyer_id: fid(), id: a.id, nom: a.nom, rayon: a.rayon, position: a.position ?? 0, unite: a.unite || 'unité',
        quantite: +a.quantite || 0, priorite: a.priorite ?? 1, propose: !!a['proposé'], commentaire: a.commentaire || '', photo: a.photo || null,
        emplacement_ordre: a.emplacement_ordre ?? null })),
      from: r => ({ id: r.id, nom: r.nom, rayon: r.rayon, position: r.position, unite: r.unite, quantite: +r.quantite, priorite: r.priorite,
        'proposé': !!r.propose, commentaire: r.commentaire || '', photo: r.photo || null, emplacement_ordre: r.emplacement_ordre ?? null }),
      put(r) { upsertIn(db.articles, x => x.id === r.id, this.from(r)) },
      drop(r) { db.articles = db.articles.filter(x => x.id !== r.id) } },
    listes: { pre: 'L', pk: ['foyer_id', 'id'], key: r => 'L:' + r.id,
      rows: () => db.listes.map(l => ({ foyer_id: fid(), id: l.id, nom: l.nom, cree: l.cree, statut: l.statut, termine: l.termine || null })),
      put(r) { const l = db.listes.find(x => x.id === r.id), v = { nom: r.nom, cree: r.cree, statut: r.statut, termine: r.termine || undefined };
        if (l) Object.assign(l, v); else db.listes.push({ id: r.id, ...v, lignes: [] }) },
      drop(r) { db.listes = db.listes.filter(x => x.id !== r.id) } },
    lignes: { pre: 'l', pk: ['foyer_id', 'liste_id', 'id'], key: r => 'l:' + r.liste_id + ':' + r.id,
      rows: () => db.listes.flatMap(l => l.lignes.map(x => ({ foyer_id: fid(), liste_id: l.id, id: x.id, article: x.article || null, nom: x.nom, rayon: x.rayon,
        quantite: +x.quantite || 0, unite: x.unite || 'unité', commentaire: x.commentaire || '', coche: !!x.coche, manquant: !!x.manquant,
        coche_par: x.coche_par || null, ajoute_par: x.ajoute_par || null, ajoute: x.ajoute || null }))),
      from: r => ({ id: r.id, article: r.article, nom: r.nom, rayon: r.rayon, quantite: +r.quantite, unite: r.unite, commentaire: r.commentaire || '',
        coche: !!r.coche, manquant: !!r.manquant, coche_par: r.coche_par || null, ajoute_par: r.ajoute_par || null, ajoute: r.ajoute || null }),
      put(r) { const l = db.listes.find(x => x.id === r.liste_id); if (!l) return; upsertIn(l.lignes, x => x.id === r.id, this.from(r)); sortLignes(l) },
      drop(r) { const l = db.listes.find(x => x.id === r.liste_id); if (l) l.lignes = l.lignes.filter(x => x.id !== r.id) } },
    membres_planning: { pre: 'm', pk: ['foyer_id', 'id'], key: r => 'm:' + r.id, hist: true,
      rows: () => db.membres.map(m => ({ foyer_id: fid(), id: m.id, prenom: m.prenom, ordre: m.ordre ?? 0, actif: m.actif !== false })),
      from: r => ({ id: r.id, prenom: r.prenom, ordre: r.ordre ?? 0, actif: r.actif !== false }),
      put(r) { upsertIn(db.membres, x => x.id === r.id, this.from(r)) },
      drop(r) { db.membres = db.membres.filter(x => x.id !== r.id) } },
    presences: { pre: 'p', pk: ['foyer_id', 'membre_id', 'jour'], key: r => 'p:' + r.membre_id + ':' + r.jour, hist: true,
      rows: () => db.presences.map(p => ({ foyer_id: fid(), membre_id: p.membre, jour: p.jour, statut: p.statut,
        periodes: p.statut === 'partiel' ? [...(p.periodes || [])] : [], commentaire: p.commentaire || '' })),
      from: r => ({ membre: r.membre_id, jour: String(r.jour).slice(0, 10), statut: r.statut, periodes: r.periodes || [], commentaire: r.commentaire || '' }),
      put(r) { const o = this.from(r); upsertIn(db.presences, x => x.membre === o.membre && x.jour === o.jour, o) },
      drop(r) { const j = String(r.jour).slice(0, 10); db.presences = db.presences.filter(x => !(x.membre === r.membre_id && x.jour === j)) } },
    modeles: { pre: 'M', pk: ['foyer_id', 'membre_id', 'depuis'], key: r => 'M:' + r.membre_id + ':' + r.depuis, hist: true,
      rows: () => db.modeles.map(m => ({ foyer_id: fid(), membre_id: m.membre, depuis: m.depuis, jours: m.jours })),
      from: r => ({ membre: r.membre_id, depuis: String(r.depuis).slice(0, 10), jours: r.jours || {} }),
      put(r) { const o = this.from(r); upsertIn(db.modeles, x => x.membre === o.membre && x.depuis === o.depuis, o) },
      drop(r) { const j = String(r.depuis).slice(0, 10); db.modeles = db.modeles.filter(x => !(x.membre === r.membre_id && x.depuis === j)) } },
    invites: { pre: 'i', pk: ['foyer_id', 'jour', 'membre_id'], key: r => 'i:' + r.membre_id + ':' + r.jour, hist: true,
      rows: () => db.invites.map(v => ({ foyer_id: fid(), jour: v.jour, membre_id: v.membre, dejeuner: v.dejeuner | 0, diner: v.diner | 0, commentaire: v.commentaire || '' })),
      from: r => ({ membre: r.membre_id, jour: String(r.jour).slice(0, 10), dejeuner: r.dejeuner | 0, diner: r.diner | 0, commentaire: r.commentaire || '' }),
      put(r) { const o = this.from(r); upsertIn(db.invites, x => x.membre === o.membre && x.jour === o.jour, o) },
      drop(r) { const j = String(r.jour).slice(0, 10); db.invites = db.invites.filter(x => !(x.membre === r.membre_id && x.jour === j)) } },
    evenements: { pre: 'e', pk: ['foyer_id', 'id'], key: r => 'e:' + r.id, hist: true,
      rows: () => db.evenements.map(e => ({ foyer_id: fid(), id: e.id, titre: e.titre, categorie: e.categorie || 'autre', debut: e.debut, fin: e.fin || e.debut,
        journee: e.journee !== false, heure_debut: e.journee === false ? (e.heure_debut || null) : null, heure_fin: e.journee === false ? (e.heure_fin || null) : null,
        lieu: e.lieu || '', description: e.description || '', membres: e.membres || [], recurrence: e.recurrence || { freq: 'none' }, exceptions: e.exceptions || {} })),
      from: r => ({ id: r.id, titre: r.titre, categorie: r.categorie || 'autre', debut: String(r.debut).slice(0, 10), fin: String(r.fin || r.debut).slice(0, 10),
        journee: r.journee !== false, heure_debut: r.heure_debut || '', heure_fin: r.heure_fin || '', lieu: r.lieu || '', description: r.description || '',
        membres: r.membres || [], recurrence: r.recurrence || { freq: 'none' }, exceptions: r.exceptions || {} }),
      put(r) { upsertIn(db.evenements, x => x.id === r.id, this.from(r)) },
      drop(r) { db.evenements = db.evenements.filter(x => x.id !== r.id) } },
    taches: { pre: 't', pk: ['foyer_id', 'id'], key: r => 't:' + r.id, hist: true,
      rows: () => db.taches.map(t => ({ foyer_id: fid(), id: t.id, titre: t.titre, categorie: t.categorie || 'menage', echeance: t.debut, heure: t.heure || null,
        responsables: t.responsables || [], obligatoire: t.obligatoire !== false, urgente: !!t.urgente, description: t.description || '',
        recurrence: t.recurrence || { freq: 'none' }, exceptions: t.exceptions || {}, faits: t.faits || {} })),
      from: r => { const d = String(r.echeance).slice(0, 10); return { id: r.id, titre: r.titre, categorie: r.categorie || 'menage', debut: d, fin: d, heure: r.heure || '',
        responsables: r.responsables || [], obligatoire: r.obligatoire !== false, urgente: !!r.urgente, description: r.description || '',
        recurrence: r.recurrence || { freq: 'none' }, exceptions: r.exceptions || {}, faits: r.faits || {} } },
      put(r) { upsertIn(db.taches, x => x.id === r.id, this.from(r)) },
      drop(r) { db.taches = db.taches.filter(x => x.id !== r.id) } },
    repas: { pre: 'r', pk: ['foyer_id', 'jour', 'repas'], key: r => 'r:' + r.jour + ':' + r.repas, hist: true,
      rows: () => db.repas.map(x => ({ foyer_id: fid(), jour: x.jour, repas: x.repas, menu: x.menu || '' })),
      from: r => ({ jour: String(r.jour).slice(0, 10), repas: r.repas, menu: r.menu || '' }),
      put(r) { const o = this.from(r); upsertIn(db.repas, x => x.jour === o.jour && x.repas === o.repas, o) },
      drop(r) { const d = String(r.jour).slice(0, 10); db.repas = db.repas.filter(x => !(x.jour === d && x.repas === r.repas)) } },
    historique: { pre: 'h', pk: ['foyer_id', 'id'], key: r => 'h:' + r.id,
      rows: () => db.historique.map(h => ({ foyer_id: fid(), ...h })),
      from: r => { const { foyer_id, ...h } = r; return h },
      put(r) { upsertIn(db.historique, x => x.id === r.id, this.from(r)); db.historique.sort((a, b) => String(b.quand).localeCompare(String(a.quand))) },
      drop(r) { db.historique = db.historique.filter(x => x.id !== r.id) } }
  };
  const ORDER = ['articles', 'listes', 'lignes', 'membres_planning', 'presences', 'modeles', 'invites', 'evenements', 'taches', 'repas', 'historique'];
  const BY_PRE = Object.fromEntries(ORDER.map(t => [T[t].pre, t]));
  const tableOf = k => BY_PRE[k.split(':')[0]];
  function upsertIn(arr, f, o) { const i = arr.findIndex(f); i >= 0 ? arr[i] = o : arr.push(o) }
  function sortLignes(l) { l.lignes.sort((a, b) => String(a.ajoute || '').localeCompare(String(b.ajoute || ''))) }
  // jour/depuis arrivent du serveur sous forme « 2026-12-04 » : on garde le même format partout
  const norm = (t, r) => { const o = { ...r }; if (o.jour) o.jour = String(o.jour).slice(0, 10); if (o.depuis) o.depuis = String(o.depuis).slice(0, 10); if (o.debut) o.debut = String(o.debut).slice(0, 10); if (o.fin) o.fin = String(o.fin).slice(0, 10); if (o.echeance) o.echeance = String(o.echeance).slice(0, 10); return o };

  function rowsOf() {
    const m = new Map();
    for (const t of ORDER) for (const r of T[t].rows()) m.set(T[t].key(r), { t, row: r });
    return m;
  }
  const persist = () => { write(K.data, db); write(K.base, base); write(K.out, out) };

  /* ---------- Historique du planning ---------- */
  function snapshotHist(cur) { const s = {}; for (const [k, v] of cur) if (T[v.t].hist) s[k] = JSON.stringify(v.row); return s }
  function logHistory(cur) {
    if (!seen) { seen = snapshotHist(cur); return }
    const now = new Date().toISOString(), all = new Set([...Object.keys(seen), ...[...cur.keys()].filter(k => T[cur.get(k).t].hist)]);
    let first = null;
    for (const k of all) {
      const a = seen[k] || null, v = cur.get(k), b = v ? JSON.stringify(v.row) : null;
      if (a === b) continue;
      const strip = s => { if (!s) return null; const o = JSON.parse(s); delete o.foyer_id; return o };
      const h = { id: uid(), quand: now, auteur: (me && me.prenom) || 'Vous', auteur_id: me ? me.user_id : 'local', tbl: tableOf(k), cle: k,
        avant: strip(a), apres: strip(b), annulation_de: undoOf || null, annule_par: null };
      db.historique.unshift(h); if (!first) first = h;
    }
    if (undoOf && first) { const o = db.historique.find(x => x.id === undoOf); if (o) o.annule_par = first.id }
    undoOf = null; seen = snapshotHist(cur);
  }

  /* ---------- Envoi des modifications ---------- */
  function track(cur) {
    for (const [k, v] of cur) { const j = JSON.stringify(v.row); if (base[k] !== j && !(out[k] && out[k].j === j)) out[k] = { t: v.t, op: 'up', row: v.row, j } }
    for (const k in base) if (!cur.has(k) && !(out[k] && out[k].op === 'del')) out[k] = { t: tableOf(k), op: 'del', row: JSON.parse(base[k]) };
    for (const k in out) if (out[k].op === 'up' && !cur.has(k)) delete out[k];
    persist(); flush();
  }
  async function flush() {
    if (mode !== 'shared' || !me || flushing) return;
    if (!Object.keys(out).length) { if (status !== 'offline') setStatus('ok'); return }
    if (!navigator.onLine) { setStatus('offline'); return }
    flushing = true; setStatus('sync');
    try {
      const ops = Object.entries(out);
      for (const t of ORDER) {
        const batch = ops.filter(([, o]) => o.op === 'up' && o.t === t); if (!batch.length) continue;
        const { error } = await sb.from(t).upsert(batch.map(([, o]) => o.row), { onConflict: T[t].pk.join(',') });
        if (error) throw error;
        batch.forEach(([k, o]) => { base[k] = o.j; if (out[k] === o) delete out[k] });
      }
      for (const t of [...ORDER].reverse()) {
        for (const [k, o] of ops.filter(([, o]) => o.op === 'del' && o.t === t)) {
          let q = sb.from(t).delete(); T[t].pk.forEach(c => { q = q.eq(c, o.row[c]) });
          const { error } = await q; if (error) throw error;
          delete base[k]; if (out[k] === o) delete out[k];
        }
      }
      persist(); setStatus('ok');
    } catch (e) {
      console.warn('Synchronisation', e); persist(); setStatus(navigator.onLine ? 'error' : 'offline');
    } finally { flushing = false }
    if (Object.keys(out).length && status === 'ok') flush();
  }

  /* ---------- Réception ---------- */
  async function pull() {
    if (mode !== 'shared' || !me || !navigator.onLine) return;
    try {
      const res = await Promise.all(ORDER.map(t => {
        let q = sb.from(t).select('*').eq('foyer_id', me.foyer_id);
        if (t === 'historique') q = q.order('quand', { ascending: false }).limit(1500);
        return q;
      }));
      const err = res.find(r => r.error); if (err) throw err.error;
      const data = Object.fromEntries(ORDER.map((t, i) => [t, (res[i].data || []).map(r => norm(t, r))]));
      db.articles = data.articles.map(T.articles.from);
      db.listes = data.listes.map(r => ({ id: r.id, nom: r.nom, cree: r.cree, statut: r.statut, termine: r.termine || undefined,
        lignes: data.lignes.filter(x => x.liste_id === r.id).map(T.lignes.from) }));
      db.listes.forEach(sortLignes);
      db.membres = data.membres_planning.map(T.membres_planning.from);
      db.presences = data.presences.map(r => T.presences.from(r));
      db.modeles = data.modeles.map(r => T.modeles.from(r));
      db.invites = data.invites.map(r => T.invites.from(r));
      db.evenements = data.evenements.map(T.evenements.from);
      db.taches = data.taches.map(T.taches.from);
      db.repas = data.repas.map(T.repas.from);
      db.historique = data.historique.map(T.historique.from);
      base = {}; for (const [k, v] of rowsOf()) base[k] = JSON.stringify(v.row);
      for (const k in out) { const o = out[k]; o.op === 'up' ? T[o.t].put(norm(o.t, o.row)) : T[o.t].drop(norm(o.t, o.row)) }
      seen = snapshotHist(rowsOf());
      loaded = true;
      if (!data.articles.length && !Object.keys(out).some(k => k[0] === 'a')) { db.articles = clone(BASE.articles); track(rowsOf()) }
      else { persist(); flush() }
      hooks.onChange && hooks.onChange();
      if (status !== 'sync') setStatus(Object.keys(out).length ? status : 'ok');
    } catch (e) { console.warn('Lecture', e); setStatus(navigator.onLine ? 'error' : 'offline') }
  }
  function onRemote(t, p) {
    const ev = p.eventType, r0 = ev === 'DELETE' ? p.old : p.new;
    if (!r0 || (r0.foyer_id && r0.foyer_id !== me.foyer_id)) return;
    const r = norm(t, r0), k = T[t].key(r); if (out[k]) return;   // notre version locale en attente prime
    if (ev === 'DELETE') { T[t].drop(r); delete base[k] }
    else { T[t].put(r); const v = rowsOf().get(k); if (v) base[k] = JSON.stringify(v.row) }
    if (seen && T[t].hist) { const v = rowsOf().get(k); if (v) seen[k] = JSON.stringify(v.row); else delete seen[k] }
    persist(); hooks.onChange && hooks.onChange();
  }
  function connect() {
    if (channel) { try { sb.removeChannel(channel) } catch (e) {} }
    channel = sb.channel('foyer-' + me.foyer_id);
    ORDER.forEach(t => channel.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: 'foyer_id=eq.' + me.foyer_id }, p => onRemote(t, p)));
    channel.subscribe();
    pull();
    clearInterval(timer); timer = setInterval(() => { if (Object.keys(out).length) flush() }, 15000);
  }
  window.addEventListener('online', () => { if (mode === 'shared' && me) flush().then(pull) });
  window.addEventListener('offline', () => { if (mode === 'shared') setStatus('offline') });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mode === 'shared' && me) flush().then(pull) });

  /* ---------- Connexion ---------- */
  const rpc = async (name, args) => { const { data, error } = await sb.rpc(name, args || {}); if (error) throw error; return data };
  async function afterAuth() { const p = await rpc('mon_profil'); if (!p) { gate = 'foyer'; return } setProfile(p) }
  function setProfile(p) {
    if (me && me.foyer_id !== p.foyer_id) { Object.assign(db, emptyDb()); base = {}; out = {} }
    me = p; write(K.me, me); gate = null; connect();
  }

  return {
    async init(catalogue, h) {
      BASE = catalogue; hooks = h || {};
      if (!configured()) {
        mode = 'local'; loaded = true; const saved = read(LOCAL_KEY);
        db = fill(saved && saved.articles ? saved : clone({ articles: BASE.articles }));
        seen = snapshotHist(rowsOf());
        return;
      }
      mode = 'shared';
      sb = window.FakeSupabase ? window.FakeSupabase.createClient() : window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
      me = read(K.me); db = fill(read(K.data) || emptyDb()); base = read(K.base) || {}; out = read(K.out) || {};
      seen = snapshotHist(rowsOf());
      let session = null;
      try { session = (await sb.auth.getSession()).data.session } catch (e) {}
      if (!session) { me = null; gate = 'email'; return }
      if (!navigator.onLine && me) { gate = null; setStatus('offline'); return }
      try { await afterAuth() } catch (e) { if (me) { gate = null; connect() } else gate = 'email' }
    },
    isShared: () => mode === 'shared',
    loaded: () => loaded,
    gate: () => gate,
    data: () => db,
    save(d) {
      if (d && d !== db) Object.assign(db, d);
      fill(db);
      const cur = rowsOf(); logHistory(cur);
      if (mode === 'local') { const { rayons, ...keep } = db; return write(LOCAL_KEY, keep) }
      if (!me) return true;
      track(rowsOf()); return true;
    },
    /* Annule une entrée de l'historique : remet la valeur « avant ». Renvoie false si ce n'est pas possible. */
    canUndo(h) { return !!h && !h.annule_par && !h.annulation_de && h.auteur_id === (me ? me.user_id : 'local') },
    changedSince(h) { const v = rowsOf().get(h.cle), cur = v ? (({ foyer_id, ...o }) => o)(v.row) : null; return JSON.stringify(cur) !== JSON.stringify(h.apres) },
    undo(h) {
      if (!this.canUndo(h)) return false;
      const t = h.tbl;
      if (h.avant) T[t].put(norm(t, { ...h.avant, foyer_id: fid() })); else T[t].drop(norm(t, { ...(h.apres || {}), foyer_id: fid() }));
      undoOf = h.id; this.save(db); return true;
    },
    resetLocal() { try { localStorage.removeItem(LOCAL_KEY) } catch (e) {} db = fill(clone({ articles: BASE.articles })); seen = null },
    prenom: () => (me && me.prenom) || '',
    profile: () => me,
    pending: () => Object.keys(out).length,
    statusText() {
      if (mode === 'local') return 'Sur cet appareil';
      const n = Object.keys(out).length, w = n ? ` · ${n} modification${n > 1 ? 's' : ''} en attente` : '';
      if (status === 'offline' || !navigator.onLine) return 'Hors connexion' + w;
      if (status === 'sync') return 'Synchronisation…';
      if (status === 'error') return 'Synchronisation en échec, nouvel essai bientôt' + w;
      return n ? 'En attente d\'envoi' + w : 'À jour';
    },
    async sendCode(email) { const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } }); if (error) throw error },
    async verify(email, token) { const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' }); if (error) throw error; await afterAuth() },
    async createFoyer(prenom, nom) { setProfile(await rpc('creer_foyer', { p_prenom: prenom, p_nom: nom || 'Notre foyer' })) },
    async joinFoyer(code, prenom) { setProfile(await rpc('rejoindre_foyer', { p_code: code, p_prenom: prenom })) },
    async setPrenom(p) { me = await rpc('changer_prenom', { p_prenom: p }); write(K.me, me) },
    members: () => rpc('membres_du_foyer'),
    async syncNow() { await flush(); await pull() },
    /* Notifications : abonnement de ce téléphone */
    async pushGet(id) { const { data, error } = await sb.from('push_abonnements').select('*').eq('id', id).maybeSingle(); if (error) throw error; return data },
    async pushSave(row) { const { error } = await sb.from('push_abonnements').upsert({ ...row, foyer_id: me.foyer_id, user_id: me.user_id }, { onConflict: 'id' }); if (error) throw error },
    async pushDelete(id) { const { error } = await sb.from('push_abonnements').delete().eq('id', id); if (error) throw error },
    /* Où est mon téléphone ? */
    async telJeton() { const { data, error } = await sb.from('telephone_jeton').select('*').eq('foyer_id', me.foyer_id).maybeSingle(); if (error) throw error; return data },
    async telPositions() { const { data, error } = await sb.from('positions').select('*').eq('foyer_id', me.foyer_id).gte('quand', new Date(Date.now() - 8 * 3600 * 1000).toISOString()).order('quand', { ascending: false }); if (error) throw error; return data || [] },
    async telSetJeton(hash, par) { const { error } = await sb.from('telephone_jeton').upsert({ foyer_id: me.foyer_id, jeton_hash: hash, cree: new Date().toISOString(), cree_par: par, dernier_envoi: null }, { onConflict: 'foyer_id' }); if (error) throw error },
    async invitations() { const { data, error } = await sb.from('invitations').select('*').eq('foyer_id', me.foyer_id).order('envoye', { ascending: false }).limit(5); if (error) throw error; return data || [] },
    async inviter(email, prenom) {
      if (!navigator.onLine) throw new Error('Pas de connexion. Réessayez plus tard.');
      const { data, error } = await sb.functions.invoke('inviter', { body: { email, prenom } });
      if (error) { let m = ''; try { m = (await error.context.json()).erreur } catch (e) {} throw new Error(m || 'Envoi impossible : la fonction « inviter » est-elle installée ?') }
      return data;
    },
    async pushTest() { const { data, error } = await sb.functions.invoke('rappels', { body: { test: true } }); if (error) throw error; return data },
    async email() { try { return (await sb.auth.getSession()).data.session.user.email } catch (e) { return '' } },
    async logout() {
      try { if (channel) sb.removeChannel(channel) } catch (e) {}
      clearInterval(timer); channel = null;
      try { await sb.auth.signOut() } catch (e) {}
      Object.values(K).forEach(k => { try { localStorage.removeItem(k) } catch (e) {} });
      me = null; Object.assign(db, emptyDb()); base = {}; out = {}; seen = null; gate = 'email'; loaded = false;
    }
  };
})();
