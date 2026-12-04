# Planning familial — cadrage

> Ajout du planning familial à Courses Arsenal.
> Source fonctionnelle : spécification d'Appli Home (`Documents/Dev/Appli Home/CLAUDE.md`, §5, §6, §7, §10, §11),
> **adaptée** aux choix ci-dessous. Statut : **en cours de cadrage** (questionnaire du 04/12/2026).

## 1. Décisions (questionnaire du 04/12/2026)

| # | Sujet | Décision |
|---|---|---|
| PL1 | Où | Dans **Courses Arsenal** (même application, même foyer Supabase). Appli Home n'est pas utilisée. |
| PL2 | Contenu | Présences et absences, invités et accompagnants, tâches et responsabilités, repas, événements familiaux. |
| PL3 | Vue principale | **Semaine, une ligne par membre**, plus une zone commune (repas, événements). |
| PL4 | Semaine habituelle | **Oui** : modèle hebdomadaire des présences, seules les exceptions se saisissent. |
| PL5 | Récurrence | **Oui dès le départ** (événements et tâches). |
| PL6 | Droits | **Aucun profil Parent / Enfant** : tout le monde peut tout faire. Les règles d'Appli Home liées aux parents (arbitrage, « À traiter », droits Enfant) ne sont pas reprises. |
| PL7 | Membres | Claire, Franck, Édouard, Pauline (orthographe à confirmer). |
| PL8 | Connexion | **Code par e-mail**, comme aujourd'hui. |
| PL9 | Lien avec les courses | **Aucun pour l'instant.** |
| PL10 | Notifications | **Sur le téléphone** (notifications push de l'application installée). |
| PL11 | Historique | **Complet, avec annulation** : qui, quand, avant, après ; annuler sa modification sans effacer la trace. |
| PL12 | Priorité | Commencer par les **présences**. |
| PL13 | Interface | **Simple, optimisée pour iPhone.** |

## 2. Découpage proposé

Chaque étape se termine par une version en ligne, testée, que vous validez avant la suivante.

| Étape | Contenu |
|---|---|
| **P1 — Présences** | Membres du planning, statuts et périodes, vue semaine une ligne par membre, saisie rapide, modèle de semaine habituelle avec date d'effet, commentaires. Historique et annulation (socle réutilisé ensuite). |
| P2 — Invités | Accompagnants habituels et ponctuels, nombre de convives du déjeuner et du dîner dans la zone commune. |
| P3 — Événements | Catégories, journée entière ou horaires, membres concernés, récurrence (occurrence / suivantes / série), vacances = absences automatiques avec détection des conflits. |
| P4 — Tâches | Tâches individuelles ou collectives, échéances, récurrence, statut à faire / en retard / terminée, report et échange (sans arbitrage parental). |
| P5 — Repas | Déjeuner et dîner de la semaine, affichés dans la zone commune avec les convives. |
| P6 — Notifications | Push sur iPhone (application installée, iOS 16.4 ou plus) : rappels de tâches et d'événements, changements du planning. |

## 3. Règles de présence proposées (reprises d'Appli Home, à valider)

- **Statuts** : Présent (toute la journée), Absent, Présence partielle, et **Non renseigné** quand il n'y a ni saisie ni modèle.
- **Périodes** d'une présence partielle (au moins une) : Matin, Après-midi, Déjeuner, Dîner, Nuit.
- **Repas** : on compte au déjeuner si Présent ou partiel avec « Déjeuner » ; idem pour le dîner.
- **Modèle** : un statut par membre et par jour de la semaine ; un changement prend effet à une date choisie (jamais dans le passé) ; les saisies déjà faites pour des jours futurs sont conservées ; « Revenir au modèle » efface une exception.
- **Commentaire** libre sur une journée.

## 4. Précisions (second questionnaire, 04/12/2026)

| # | Sujet | Décision |
|---|---|---|
| PL14 | Barre du bas | **3 onglets : Planning · Courses · Réglages.** Courses regroupe Listes, Liste type, Magasin et Imprimer (sélecteur en haut de l'écran). |
| PL15 | Nom et icône | L'application s'appelle **Home**, nouvelle icône (maison). L'adresse web ne change pas. |
| PL16 | Membres du planning | **Liste gérée dans Réglages**, indépendante des comptes (une personne sans téléphone a sa ligne). Au départ : Claire, Franck, Edouard, Pauline. Retirer un membre le masque sans effacer son historique. |
| PL17 | Règles de présence | **Validées telles quelles** (§3). |
| PL18 | Premier jour | **Lundi.** |
| PL19 | Annulation | **Seulement par l'auteur** de la modification, avec confirmation ; l'annulation est elle-même historisée, la trace initiale reste. Si la valeur a été changée depuis par quelqu'un d'autre, l'application prévient avant d'annuler. |

## 5. Invités (étape P2, 04/12/2026)

| # | Sujet | Décision |
|---|---|---|
| PL20 | Rattachement | Invités **d'un membre** (ses accompagnants) **et invités du foyer**, rattachés à personne. |
| PL21 | Nombre habituel | **Aucun** : on saisit les invités seulement quand il y en a. |
| PL22 | Repas | Nombre **au déjeuner et au dîner séparément**. |
| PL23 | Calcul des convives | Membres présents au repas + leurs invités (seulement si le membre est présent à ce repas) + invités du foyer. Les « non renseignés » sont affichés à part. |

Saisie : les invités d'un membre dans sa case du jour ; les invités du foyer en touchant le nombre de convives (fenêtre « Repas » qui détaille qui est là).

## 6. Événements (étape P3, 04/12/2026)

| # | Sujet | Décision |
|---|---|---|
| PL24 | Retouches P1/P2 | Case « Partiel » : « Déj », « Dîn » ou les deux selon les périodes ; plus de « +N? » sous les convives ; semaine habituelle déplacée dans Réglages. |
| PL25 | Catégories | Liste d'Appli Home, une couleur chacune : anniversaire, rendez-vous médical, activité sportive, école, sortie et loisirs, travail, vacances et déplacement, visite et invitation, autre. |
| PL26 | Affichage | Ligne « Évén. » sous les membres (un repère de couleur par événement), liste « Événements de la semaine » sous la grille, « + » en haut pour ajouter. |
| PL31 | Retouches | Historique déplacé dans Réglages ; texte d'aide sous la grille supprimé. |
| PL27 | Vacances | **Simple rappel visuel** : elles ne changent pas les présences. |
| PL28 | Rappels | Reportés à l'étape 6 (notifications). |
| PL29 | Répétition | Jamais, chaque jour, chaque semaine (jours au choix), toutes les 2 semaines, chaque mois, chaque année ; date de fin facultative. Un anniversaire se répète chaque année par défaut. |
| PL30 | Modifier ou supprimer une répétition | Choix : ce jour seulement, ce jour et les suivants, toute la série. Les dates passées ne changent jamais. |

## 7. Tâches (étape P4, 04/12/2026)

| # | Sujet | Décision |
|---|---|---|
| PL32 | Affichage | Pastille bleue (rouge si en retard) dans la case du membre ; elle ouvre l'écran **Tâches** filtré sur ce membre et ce jour. Bouton « Tâches » en haut du planning avec le nombre en retard ou du jour. |
| PL33 | Écran Tâches | Filtre par membre ou « À attribuer », « À faire » (retards + 15 jours) / « Terminées » (30 derniers jours), groupes En retard / Aujourd'hui / Demain / jours suivants. On coche directement dans la liste. |
| PL34 | Tâche collective | Chaque participant coche sa part ; terminée quand tous l'ont fait (qui et quand sont gardés). |
| PL35 | Report, échange | Directement en modifiant la date ou les personnes ; tracé dans l'historique. Pour une tâche répétée : ce jour, les suivants ou toute la série. |
| PL36 | Catégories | Ménage et entretien, Courses, Cuisine, Linge, Vie quotidienne, Organisation familiale. |
| PL38 | Onglet | **Tâches devient un onglet** : Planning · Tâches · Courses · Réglages. Le nombre de tâches du jour et en retard s'affiche en rouge sur l'onglet. La pastille d'une case ouvre l'onglet Tâches filtré. |
| PL37 | Autres règles | Sans personne désignée = « À attribuer ». Obligatoire ou facultative (une facultative n'est jamais en retard). Urgence manuelle. Heure limite facultative. |

## 8. Repas (étape P5, 04/12/2026)

| # | Sujet | Décision |
|---|---|---|
| PL39 | Contenu | **Le menu seulement** (texte libre), pour le déjeuner et le dîner. |
| PL40 | Saisie et affichage | Dans la fenêtre **Repas** (toucher le nombre de convives) ; un point vert sous le nombre quand un menu est saisi ; liste « Repas de la semaine » sous la grille, jour par jour avec les convives. |
| PL43 | Retouches | **Onglet Menus** dédié (Planning · Tâches · Menus · Courses · Réglages) : la semaine jour par jour, déjeuner et dîner avec le nombre de convives, on touche pour saisir. La fenêtre Repas du planning ne garde que les convives et les invités du foyer. Légende du planning supprimée. |
| PL41 | Menus habituels | Non pour l'instant. |
| PL42 | Lien courses | Aucun pour l'instant (PL9). |

## 9. Notifications (étape P6, 04/12/2026)

| # | Sujet | Décision |
|---|---|---|
| PL44 | Contenu | **Rappels de tâches seulement** : la veille à 19 h ; le jour même 1 h avant l'heure limite (ou 8 h sans heure) ; chaque matin à 9 h tant qu'une tâche obligatoire est en retard. Horaires modifiables plus tard. |
| PL45 | Destinataires | Seulement les personnes chargées de la tâche (chaque téléphone indique « Je suis … » dans Réglages). Une tâche cochée n'envoie plus de rappel. |
| PL46 | Plage silencieuse | Par téléphone, 22 h – 7 h par défaut ; les rappels attendent la fin de la plage. |
| PL47 | Préférences | Par téléphone, dans Réglages : veille, jour même, retards ; notification d'essai ; désactivation. |
| PL48 | Technique | Notifications web (application installée sur l'écran d'accueil, iOS 16.4 ou plus). Fonction Supabase « rappels » appelée toutes les 15 minutes. |

Historique : il couvre le planning (présences, semaine habituelle, membres). Les courses gardent leur suivi simple (« pris par … », « ajouté par … »).
