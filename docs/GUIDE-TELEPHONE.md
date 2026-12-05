# Installer « Où est mon téléphone ? » sur l'iPhone

À faire **une seule fois**, sur l'iPhone à suivre, avec l'application **Raccourcis** (préinstallée ; sinon gratuite sur l'App Store).
Durée : environ 30 minutes. Les noms des boutons peuvent varier légèrement selon la version d'iOS (17 ou plus récent conseillé).

Avant de commencer, dans Home : **Réglages → Où est mon téléphone ? → Créer le jeton du raccourci**. Gardez l'écran ouvert : vous aurez besoin de **l'adresse d'envoi** et du **jeton** (boutons « Copier »).

---

## 1. Autoriser la position pour Raccourcis

Réglages de l'iPhone → **Confidentialité et sécurité → Service de localisation → Raccourcis** → choisissez **« Lorsque l'app est active »** (ou **« Toujours »** si proposé) et activez **Position exacte**.

## 2. Créer le raccourci « Home position »

Raccourcis → onglet **Raccourcis** → **+**. Renommez-le **Home position** (touchez le nom en haut). Ajoutez ces actions, dans l'ordre (champ « Rechercher des actions ») :

1. **Obtenir la position actuelle**.
2. **Obtenir le niveau de batterie**.
3. **Obtenir le contenu de l'URL** :
   - URL : collez **l'adresse d'envoi** copiée dans Home ;
   - touchez **Afficher plus** → **Méthode : POST** ;
   - **En-têtes** : ajoutez `Content-Type` = `application/json` ;
   - **Corps de la requête : JSON**, puis ajoutez 5 champs :

     | Clé | Type | Valeur |
     |---|---|---|
     | `jeton` | Texte | collez le **jeton** copié dans Home |
     | `lat` | Nombre | variable *Position actuelle* → touchez-la → **Latitude** |
     | `lon` | Nombre | variable *Position actuelle* → **Longitude** |
     | `batterie` | Nombre | variable *Niveau de batterie* |
     | `motif` | Texte | variable **Entrée du raccourci** |

Touchez **OK**. Essai : lancez le raccourci (▶︎) ; dans Home, « Actualiser » doit montrer une position « Envoi manuel » (si *Entrée du raccourci* est vide, le motif sera « manuel »).

## 3. Les automatisations (envoi automatique)

Raccourcis → onglet **Automatisation** → **+**. Pour **chacune** ci-dessous :
- choisissez le déclencheur, puis **Exécuter immédiatement** et **désactivez « Notifier lors de l'exécution »** ;
- **Suivant** → **Nouvelle automatisation vide** → action **Exécuter le raccourci** → **Home position** ;
- touchez la flèche ou **Afficher plus** → **Entrée** : tapez le **mot du motif** indiqué.

| Déclencheur | Réglage | Motif |
|---|---|---|
| **Heure de la journée** | 07:00, quotidien — puis **une automatisation par heure jusqu'à 23:00** (17 au total) | `heure` |
| **App** | cochez Messages, WhatsApp, Safari, YouTube, Le Monde, Belote → **Est ouverte** | `appli` |
| **Quitter** | Lieu : **Domicile** (votre adresse) | `depart` |
| **Arriver** | Lieu : **Domicile** | `arrivee` |
| **Chargeur** | **Est déconnecté** | `chargeur` |
| **CarPlay** (ou **Bluetooth** → l'appareil de la voiture) | **Se connecte** | `voiture` |
| **Niveau de batterie** | **Descend en dessous de 10 %** | `batterie 10` |
| **Niveau de batterie** | **Descend en dessous de 5 %** | `batterie 5` |
| **Niveau de batterie** | **Descend en dessous de 2 %** | `batterie 2` |

Astuce pour les 17 heures : créez la première, puis pour les suivantes changez seulement l'heure.

## 4. Le SMS « ZYPAN » qui fait parler le téléphone

### 4a. Le raccourci « ZYPAN »
Raccourcis → **+** → nommez-le **ZYPAN**. Actions :
1. **Exécuter le raccourci** → **Home position**, Entrée : `zypan`.
2. **Régler le volume** → **100 %**.
3. **Répéter** → **6 fois**, et à l'intérieur :
   - **Régler la lampe torche** → **Activer** ;
   - **Énoncer le texte** → « Je suis ici. Je suis ici. » ;
   - **Régler la lampe torche** → **Désactiver**.
4. **Obtenir la position actuelle**.
5. **Obtenir l'URL de Plans** (à partir de la *Position actuelle*).
6. **Obtenir les détails des messages** → **Expéditeur** (à partir de l'*Entrée du raccourci*).
7. **Envoyer un message** : texte « Mon téléphone est ici : » suivi de la variable *URL de Plans* ; destinataire : la variable *Expéditeur*. Ouvrez **Afficher plus** et désactivez **Afficher lors de l'exécution**.

### 4b. L'automatisation
Automatisation → **+** → **Message** → **Le message contient** : `ZYPAN` ; **Expéditeur** : n'importe qui → **Exécuter immédiatement** → action **Exécuter le raccourci** → **ZYPAN** (l'entrée est le message reçu).

**Essai** : depuis un autre téléphone, envoyez un SMS contenant ZYPAN. Votre iPhone doit parler, clignoter et répondre avec un lien Plans. **Vérifiez en mode silencieux** que la voix s'entend.

---

## 5. Vérifier

Dans Home → Réglages → Où est mon téléphone ? : « dernier envoi il y a … » doit se mettre à jour, et la trace se remplir au fil de la journée.

## En cas de souci

| Symptôme | Que faire |
|---|---|
| « Jeton inconnu ou remplacé » | Le jeton a été remplacé dans Home : recollez le nouveau dans *Home position* |
| « Position invalide » | Vérifiez que `lat` et `lon` sont de type **Nombre** et pointent sur Latitude / Longitude |
| L'automatisation demande une confirmation | Vérifiez « Exécuter immédiatement » ; certaines versions d'iOS l'imposent pour Quitter / Arriver |
| Pas de voix en silencieux | Vérifiez « Régler le volume » à 100 % ; testez sans casque ni enceinte Bluetooth connectés |
| Pas de position récente | Les envois « appli » sont ignorés s'il y a une position de moins de 15 minutes : c'est normal |

**Changer le mot ZYPAN** : modifiez le texte dans l'automatisation « Message ».
**Arrêter le suivi** : supprimez les automatisations, ou remplacez le jeton dans Home (les envois seront alors refusés).
