# « Où est mon téléphone ? » — cadrage (exploration)

> Statut : **développé le 05/12/2026** (questionnaires du même jour). Guide d installation iPhone : [GUIDE-TELEPHONE.md](GUIDE-TELEPHONE.md).
> But : retrouver l'iPhone de Franck quand il est perdu, à la maison ou à l'extérieur.

## 1. Besoins exprimés

- Localiser donne une position **imprécise à la maison**, son **son ne s'entend pas assez**, il faut **un autre appareil Apple** sous la main, il n'y a **pas d'historique**, et le téléphone est **souvent déchargé**.
- Perdu **à la maison comme à l'extérieur** ; souvent en **silencieux ou Concentration**.
- Appareils disponibles pour chercher : un autre iPhone de la famille, un iPad, un ordinateur. Partage familial Apple : **oui**.
- **Seulement le téléphone de Franck.**

## 2. Ce qu'une application web peut faire ou non sur iPhone

| Besoin | Home (application web) | Solution retenue |
|---|---|---|
| Position en arrière-plan | Impossible (seulement quand Home est ouverte) | Application **Raccourcis** d'Apple, qui envoie la position à Home |
| Sonner fort en silencieux | Impossible (notification simple) | Raccourci déclenché par **SMS** : le téléphone parle à voix haute |
| Recherche Bluetooth | Impossible (Safari n'y a pas accès, iOS limite aussi les applications natives) | Non retenu |

## 3. Décisions

| # | Sujet | Décision |
|---|---|---|
| T1 | Téléphones concernés | Seulement celui de Franck. |
| T2 | Historique | **8 heures.** Chaque position est effacée 8 h après son envoi. |
| T3 | Qui voit la position | **Tout le foyer** (toute personne connectée à Home). |
| T4 | Emplacement | Une entrée **« Où est mon téléphone ? »** dans **Réglages**. |
| T5 | Fréquence | **Toutes les 30 minutes de 7 h à 23 h** (voir le point ouvert O1). |
| T6 | Autres envois | **Départ et arrivée à la maison**, **chargeur débranché**, **connexion à la voiture** (Bluetooth ou CarPlay). |
| T7 | Batterie faible | Envoi de la position aux seuils **10 %, 5 % et 2 %**. Personne n'est prévenu. |
| T9 | Fréquence (tranche O1) | **Toutes les heures de 7 h à 23 h** (17 automatisations) **+ à l'ouverture d'applis** : Messages, WhatsApp, Safari, YouTube, Le Monde, Belote — une seule automatisation « App » pour toutes. Un envoi « appli » est ignoré s'il y a déjà une position de moins de 15 minutes ; les envois liés aux événements passent toujours. |
| T8 | SMS qui fait parler le téléphone | **Oui.** Mot convenu : **ZYPAN**. Déclenchable par **n'importe quel numéro** qui connaît le mot. |

## 4. Fonctionnement prévu

### Sur l'iPhone (installation guidée, une fois)
- Un raccourci **« Home position »** : lit la position, la précision et le niveau de batterie, puis les envoie à Home avec un **jeton personnel** (et le motif de l'envoi).
- Des **automatisations** Raccourcis, réglées pour s'exécuter **sans demander de confirmation** :
  - heures fixes (T5), départ/arrivée maison, chargeur débranché, voiture connectée, batterie sous 10 %, 5 % et 2 % ;
  - **SMS contenant « ZYPAN »** : volume au maximum, « Je suis ici » dit à voix haute plusieurs fois, lampe qui clignote, position envoyée à Home **et renvoyée par SMS** à l'expéditeur (lien Plans).

### Dans Home (Réglages → Où est mon téléphone ?)
- **Carte** avec la dernière position, l'heure, la batterie, la précision et le motif de l'envoi.
- **Trace des 8 dernières heures**, point par point.
- Boutons **Itinéraire** (ouvre Plans), **Faire sonner** (ouvre icloud.com/find) et un rappel : « Envoyez ZYPAN par SMS au téléphone ».
- Gestion du **jeton** de l'iPhone : créer, voir l'état du dernier envoi, révoquer.

### Côté Supabase
- Une table des positions (effacement automatique au-delà de 8 h) et une table du jeton (stocké sous forme protégée).
- Une petite fonction « position » qui reçoit les envois du raccourci et vérifie le jeton.
- Mise en place guidée comme pour les notifications : un script SQL, une fonction à coller.

## 5. Points ouverts à trancher

| # | Sujet | Détail | Proposition |
|---|---|---|---|
| ~~O1~~ | Fréquence de 30 min — **tranché (T9)** | Raccourcis n'a pas de « toutes les 30 minutes » : il faut **une automatisation par horaire**, soit **33** pour 7 h – 23 h. C'est long à créer (environ 20 minutes de plus). | Toutes les heures (17 automatisations), complétées par un envoi **à l'ouverture de quelques applis courantes** (Messages, Safari…), ce qui donne des points fréquents quand le téléphone est utilisé. Ou garder 33 automatisations. |
| O2 | Mot convenu « ZYPAN » | Toute personne qui le connaît reçoit la position par SMS. | Ne le partager qu'avec les proches ; il pourra être changé à tout moment. |
| O3 | Son en silencieux | La lecture à voix haute passe par le volume « média », normalement audible en silencieux. | **À vérifier lors de l'installation** sur votre iPhone. |
| O4 | Exécution sans confirmation | iOS récent permet de lancer ces automatisations sans confirmation ; selon la version, certaines (départ/arrivée) peuvent demander une validation. | À vérifier lors de l'installation ; repli sur les autres déclencheurs si besoin. |
| O5 | Carte | Afficher une vraie carte (fond OpenStreetMap) ou une liste avec liens vers Plans. | Une carte, plus parlante. |

## 6. Gratuit et immédiat (sans développement)

- Activer **« Envoyer la dernière position »** : Réglages → votre nom → Localiser → Localiser mon iPhone.
- Depuis l'ordinateur : **icloud.com/find** → Faire sonner (fonctionne en silencieux).
- Depuis l'iPhone ou l'iPad d'un proche : app **Localiser → Appareils** (Partage familial).
