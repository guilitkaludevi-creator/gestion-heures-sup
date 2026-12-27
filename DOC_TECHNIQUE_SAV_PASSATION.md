# Documentation Technique, SAV & Passation — ChronoGlace (Heures Sup & Export Octime)

> **Version du document :** 1.0 — Décembre 2026  
> **Application :** ChronoGlace · Créneaux Heures Sup & Export Octime  
> **URL de production :** https://heures-sup-bce94.web.app  
> **Auteur / Référent initial :** Guilit KALUSEVI — `guilitkaludevi@gmail.com` · [LinkedIn](https://www.linkedin.com/in/guilit-kalusevi/)

---

## 1. Fiche d'identité

| Élément | Valeur |
| :--- | :--- |
| **Nom de l'application** | ChronoGlace — Créneaux Heures Sup & Export Octime |
| **Nom du package (`package.json`)** | `gestion-heures-sup` (v`1.0.0`, ESM `"type": "module"`) |
| **URL de production (Firebase Hosting)** | `https://heures-sup-bce94.web.app` |
| **Projet Firebase** | `heures-sup-bce94` |
| **Base Firestore** | `heures-sup-db` (**Enterprise Edition**) |
| **Région GCP / Firestore** | `europe-west9` (Paris) |
| **Authentification** | Firebase Auth Email/Password (réservé aux administrateurs habilités ; aucune inscription publique) |
| **Stack Front-end** | React `19.2.0`, TypeScript `5.8.0`, Vite `7.0.0`, Lucide React `1.0.1` |
| **Export RH / Paie** | `exceljs` `4.4.0` (classeur `.xlsx` à 2 onglets importable Octime) |
| **SDK Backend client** | Firebase JS SDK `13.4.0` |
| **Cloud Function (optionnelle / Blaze)** | `functions/src/index.ts` → `sendQueuedMail` (Node / `nodemailer`, écoute `mail/{mailId}` sur `heures-sup-db`, région `europe-west9`) |
| **Design System** | Apple Liquid Glass (Yadokari 0.1) + Bento KPI (Admin Dashboard V45) + Mobile-Native (`100dvh`, `safe-area-inset-*`, `viewport-fit=cover`, `prefers-reduced-motion`, `prefers-reduced-transparency`) |
| **Service Worker (`sw.js`)** | Absent (aucun cache SW ; revalidation directe via Firebase Hosting + Firestore temps réel) |
| **Dépôt Git local** | Non initialisé (à créer dans le GitHub privé DSI — voir Section 7) |
| **Périmètre métier** | Publication de créneaux d'heures supplémentaires (AS, IDE, AES, AMP, Éducateur), candidatures sans compte, contrôle des quotas & roulement 6 semaines (A→F), signature d'engagement 2h, double revalidation après réalisation, gestion des non-présentations (no-show), archivage et extraction Excel RH Octime |
| **Public cible** | **Soignants (sans compte)** sur smartphone en fin de garde ; **Encadrement / Paie / GTA (Admin authentifié)** |
| **Contact initial (passation)** | Guilit KALUSEVI — `guilitkaludevi@gmail.com` — https://www.linkedin.com/in/guilit-kalusevi/ |

---

## 2. Architecture & Arborescence

### 2.1 Vue d'ensemble logique

```text
[Collaborateur Soignant (sans compte)] ──┐
                                         ├──> [Firebase Hosting: heures-sup-bce94.web.app (SPA dist/)]
[Admin Encadrement / GTA (Auth Email)]  ─┘         │
                                                   ├──> [Firebase Auth (Email/Password + whitelist)]
                                                   ├──> [Cloud Firestore Enterprise: heures-sup-db (europe-west9)]
                                                   │       ├─ overtimeOffers
                                                   │       ├─ offerApplications
                                                   │       ├─ overtimeRequests
                                                   │       ├─ notifications
                                                   │       ├─ settings/offerRules
                                                   │       ├─ planningConfig/rotation2027
                                                   │       ├─ staffDirectory
                                                   │       └─ mail ──> (Cloud Function v2 sendQueuedMail si forfait Blaze)
                                                   └──> [Export local navigateur ExcelJS -> Heures_Sup_Octime_RH_*.xlsx]
```

### 2.2 Arborescence réelle du projet

```text
gestion-heures-sup/
├── .firebaserc                      # Projet par défaut: heures-sup-bce94
├── firebase.json                    # Config Hosting (public: dist, SPA rewrite), Firestore (heures-sup-db), Auth
├── firestore.rules                  # Règles de sécurité Firestore (876 lignes — NE PAS MODIFIER SANS AUDIT)
├── firestore.indexes.json           # 3 index composites (overtimeRequests, notifications, offerApplications)
├── index.html                       # Point d'entrée HTML + métadonnées mobile-native (viewport-fit=cover, dual theme-color)
├── package.json                     # Dépendances & scripts (dev, build, preview, typecheck)
├── tsconfig.json                    # Configuration TypeScript stricte
├── vite.config.ts                   # Build Vite (target es2022, manualChunks: excel / firebase)
├── e2e_octime.spec.js               # Test E2E Playwright sur le flux Octime
├── functions/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       └── index.ts                 # Cloud Function v2 sendQueuedMail (SMTP via secret SMTP_PASS)
└── src/
    ├── main.tsx                     # Bootstrap React 19
    ├── App.tsx                      # Orchestration vues, Auth, listeners temps réel, toasts & modales
    ├── vite-env.d.ts
    ├── styles/
    │   └── liquid-glass.css         # Système CSS complet Apple Liquid Glass + Bento KPI + Mobile-Native + Motion
    ├── types/
    │   └── overtime.ts              # Contrats TypeScript de toutes les collections Firestore
    ├── data/
    │   └── planningSeed.ts          # Données initiales extraites des plannings Excel 2027 (cycle 6 sem. A→F)
    ├── services/
    │   ├── firebase.ts              # Init Firebase App, Auth (fr), Firestore (`heures-sup-db`), whitelist Admins
    │   └── overtimeService.ts       # Couche métier CRUD, transactions, batchs, notifications, pipeline Octime
    ├── hooks/
    │   ├── useDialogControl.ts      # Contrôle accessible des <dialog> natifs
    │   ├── useLocalTracker.ts       # Persistance locale du profil soignant & IDs suivis (localStorage)
    │   └── useSlidingIndicator.ts   # Indicateur pilule glissante sur nav desktop & sous-onglets
    ├── utils/
    │   ├── browserNotifications.ts  # Notifications navigateur + carillon audio doux
    │   ├── excelExport.ts           # Génération ExcelJS (2 onglets : Détail 18 col. + Synthèse par agent)
    │   ├── planning.ts              # Calculs roulement 6 semaines (A→F), chevauchements & cumuls hebdo/mensuels
    │   ├── quota.ts                 # Évaluation éligibilité (quotas mensuels, plafond 48h, no-shows, délai 2h)
    │   ├── status.ts                # Libellés, tons & statuts métier (corps de métier, offres, demandes)
    │   └── time.ts                  # Formatage dates/heures FR, clés employé normalisées, durées hh:mm & décimales
    └── components/
        ├── HeaderBar.tsx            # Barre flottante glass + navigation segmentée desktop
        ├── MobileTabBar.tsx         # Dock mobile flottant (safe-area-inset-bottom)
        ├── InteractionPolish.tsx    # Spotlight curseur desktop, tilt cartes, magnetic CTA, IntersectionObserver reveals
        ├── EmployeeOffersPanel.tsx  # Catalogue créneaux ouverts filtrable par corps de métier
        ├── EmployeeTrackerPanel.tsx # Suivi confidentiel personnel (nom/prénom ou code HS-xxxx) & revalidation
        ├── OfferApplyDialog.tsx     # Modale de candidature sans compte avec vérification éligibilité
        ├── EngagementBubble.tsx     # Bulle flottante d'alerte signature 2h
        ├── EngagementDialog.tsx     # Modale d'engagement + canvas de signature tactile
        ├── RevalidationDialog.tsx   # Revalidation heures effectuées (Salarié & Admin)
        ├── RequestCard.tsx          # Carte dossier 4 étapes + actions contextuelles
        ├── AdminWorkspace.tsx       # File de revalidations, filtres, no-show, archivage en masse
        ├── AdminOffersPanel.tsx     # Publication offres multi-corps, examen candidatures, attribution
        ├── DuplicateOfferDialog.tsx # Duplication multi-dates d'une offre existante
        ├── AdminExcelPanel.tsx      # Interface d'extraction Excel Octime RH + KPI Bento
        ├── AdminSettingsPanel.tsx   # Annuaire pros, matrice planning 6 semaines, règles/quotas, file e-mails
        ├── AdminDecisionDialog.tsx  # Modale refus, signalement no-show ou suppression
        ├── AdminLoginDialog.tsx     # Connexion Admin Firebase Email/Password + réinit mot de passe
        ├── AdminPasswordDialog.tsx  # Changement mot de passe Admin
        ├── NotificationCenterDialog.tsx # Centre de notifications temps réel (Admin vs Collaborateur)
        └── InfoTip.tsx              # Infobulles glass accessibles (i)
```

### 2.3 Découpage des bundles Vite (`vite.config.ts`)
- `index-*.js` : cœur React & composants UI (~443 Ko brut / ~127 Ko gzip)
- `firebase-*.js` : SDK Firebase Auth + Firestore (~586 Ko brut / ~177 Ko gzip)
- `excel-*.js` : librairie `exceljs` chargée à la demande (dynamic import lors de l'export, ~937 Ko brut / ~271 Ko gzip)
- `excelExport-*.js` : template de génération des 2 feuilles Excel (~7,6 Ko brut)

---

## 3. Modèle Firestore (`heures-sup-db`), Auth & RBAC

> Source de vérité exacte : `firestore.rules` (876 lignes) et `src/services/firebase.ts`.

### 3.1 Authentification & Liste blanche RBAC (`isAdmin()`)

Le RBAC est **strictement dérivé de l'adresse e-mail du token Firebase Auth** (`request.auth.token.email.lower()`) dans `firestore.rules` **et** dupliqué côté interface dans `AUTHORIZED_ADMIN_EMAILS` (`src/services/firebase.ts`).

**Comptes administrateurs autorisés actuellement (8 comptes) :**
- `guilit.kaludevi@gmail.com` *(à retirer/remplacer lors de la passation — voir Section 7)*
- `<admin-autorise>@etablissement.exemple`
- `<admin-autorise>@etablissement.exemple`
- `<admin-autorise>@etablissement.exemple`
- `<admin-autorise>@etablissement.exemple`
- `<admin-autorise>@etablissement.exemple`
- `<admin-autorise>@etablissement.exemple`
- `<admin-autorise>@etablissement.exemple`

> **Important :** `email_verified` n'est pas exigé dans `isAdmin()` car il n'existe aucun formulaire d'inscription publique. Les comptes sont provisionnés manuellement dans Firebase Console → Authentication.

### 3.2 Collections Firestore & règles de sécurité

Toute collection non listée ci-dessous est bloquée par la règle catch-all : `match /{document=**} { allow read, write: if false; }`.

| Collection | Lecture (`read`) | Création (`create`) | Mise à jour (`update`) | Suppression (`delete`) |
| :--- | :--- | :--- | :--- | :--- |
| **`overtimeOffers/{offerId}`** | Public (`true`) | Admin uniquement (`status == 'open'`, `filledCount == 0`) | Admin uniquement (`createdAt`, `refCode`, `createdByEmail` immuables) | Admin uniquement |
| **`offerApplications/{applicationId}`** | Public (`true`) | Public si offre ouverte, `status == 'pending'`, `corpsMetier` compatible avec l'offre (`offerMatchesApplication`) | Admin uniquement (`pending` → `accepted` ou `rejected` ; champs identité/offre immuables) | Admin uniquement |
| **`overtimeRequests/{requestId}`** | Public (`true`) | Admin uniquement (`origin == 'admin_offer'`, `status == 'pre_approved'`) — **création directe par salarié désactivée** | Admin **ou** Salarié uniquement pour : (1) `isEmployeeRevalidationUpdate()` (confirmation heures réelles), (2) `isEmployeeEngagementSignUpdate()` (signature d'engagement 2h) | Admin uniquement |
| **`notifications/{notificationId}`** | Admin **ou** si `recipientRole == 'employee'` | Collaborateur : vers `admin` uniquement (`EMPLOYEE_CONFIRMED`, `NEW_CANDIDACY`, `ENGAGEMENT_SIGNED`). Admin : vers `employee` uniquement (8 types d'événements) | Passage `isRead: false → true` uniquement (`readAt == request.time`), Admin ou cible `employee` | Admin ou cible `employee` |
| **`settings/{settingId}`** (`offerRules`) | Public (`true`) | Admin uniquement sur `settingId == 'offerRules'` | Admin uniquement sur `settingId == 'offerRules'` | Interdite (`false`) |
| **`planningConfig/{docId}`** (`rotation2027`) | Public (`true`) | Admin uniquement sur `docId == 'rotation2027'` | Admin uniquement sur `docId == 'rotation2027'` | Interdite (`false`) |
| **`staffDirectory/{staffId}`** | Public (`true`) | Admin uniquement | Admin uniquement | Admin uniquement |
| **`mail/{mailId}`** | Admin uniquement | Admin **ou** Collaborateur uniquement pour `eventType == 'ENGAGEMENT_SIGNED'` (`deliveryState == 'QUEUED'`) | Admin **ou** transition `QUEUED → SENT_WEBHOOK` uniquement | Admin uniquement |

### 3.3 Champs clés & contraintes métier principales

1. **`overtimeRequests`** (22 champs requis + 3 optionnels : `engagement`, `noShow`, `archive`) :
   - `corpsMetier` : `'AS' | 'IDE' | 'AES' | 'AMP' | 'Educateur' | 'Autre'`
   - `status` : `'pending_prevalidation' | 'pre_approved' | 'rejected' | 'employee_confirmed' | 'admin_pre_revalidated' | 'validated_for_octime' | 'no_show'`
   - Durées bornées : `0 < durationMinutes <= 1080` (18h max), `0 < durationHours <= 18`.
   - `engagement.signatureData` : chaîne base64 / data URL max `24 500` octets.
   - **Règle d'archivage :** un dossier ne peut être archivé (`archive.archived == true`) que si `status == 'validated_for_octime'`.
2. **`overtimeOffers`** (17 requis + 2 optionnels : `targetCorps`, `archived`) :
   - `spotsCount` : entier `1..20`, `filledCount` : `0..spotsCount`.
   - `corpsMetier` : `'AS' | 'IDE' | 'AS_IDE' | 'AES' | 'AMP' | 'Educateur' | 'Multi' | 'Tous'`.
   - `targetCorps` (optionnel) : liste `1..5` parmi `['AS', 'IDE', 'AES', 'AMP', 'Educateur']`.
3. **`settings/offerRules`** (8 clés exactes) :
   - `maxSlotsPerMonth` (`1..31`, défaut `3`)
   - `weeklyMaxTotalHours` (`20..80`, défaut `48`)
   - `monthlyMaxOvertimeHours` (`0..200`, défaut `40`)
   - `engagementDeadlineHours` (`0.5..48`, défaut `2`)
   - `maxNoShowsBeforeBlock` (`1..20`, défaut `2`)
   - `emailWebhookUrl` (`0..500`, relais webhook optionnel si sans forfait Blaze)
4. **`planningConfig/rotation2027`** (5 clés exactes) :
   - `anchorMondayIso` : `'2027-01-04'` (lundi de semaine A du cycle de 6 semaines A→F)
   - `shifts` : map des codes horaires (`M1`, `M2`, `M3`, `NT`, `RH`, etc., max 50)
   - `rotations` : liste des lignes de roulement (max 100)

### 3.4 Index composites (`firestore.indexes.json`)
- `overtimeRequests` : `monthKey ASC`, `plannedDate DESC`
- `notifications` : `recipientRole ASC`, `createdAt DESC`
- `offerApplications` : `offerId ASC`, `createdAt DESC`

### 3.5 Note sécurité / confidentialité (RGPD / LPD)
Les règles `allow read: if true` sur `overtimeRequests`, `overtimeOffers`, `offerApplications` et `staffDirectory` sont **intentionnelles** pour permettre aux soignants d'utiliser l'application **sans compte ni authentification**. L'interface (`EmployeeTrackerPanel`) masque toutefois strictement les dossiers des autres agents côté client (filtrage par identité locale, `employeeKey` ou `refCode` exact). En cas d'exigence DSI renforcée (exposition directe API Firestore), il faudra envisager une migration vers Firebase Auth / SSO OIDC (Microsoft Entra ID / Google Workspace) ou des Cloud Functions proxys.

---

## 4. Build & Déploiement (Hosting seul)

### 4.1 Prérequis poste de build
- Node.js **>= 20** & npm
- Accès au projet Firebase `heures-sup-bce94` (rôle Éditeur ou Firebase Hosting Admin)
- Authentification CLI : `npx firebase-tools login`

### 4.2 Variables d'environnement (optionnelles)
Des valeurs de repli (`import.meta.env.VITE_FIREBASE_* || '...'`) sont présentes dans `src/services/firebase.ts`. Pour surcharger proprement via `.env.local` (non commité) :
```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=heures-sup-bce94.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=heures-sup-bce94
VITE_FIREBASE_STORAGE_BUCKET=heures-sup-bce94.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
```

### 4.3 Commandes de build & validation locale
Sous Windows PowerShell 5.1 (utiliser `;`, jamais `&&`) :
```powershell
Set-Location "C:\chemin\vers\gestion-heures-sup"
npm install
npm run typecheck
npm run build
```
- `npm run build` exécute `tsc --noEmit && vite build` et génère le dossier `dist/`.
- Prévisualisation locale : `npm run preview`.

### 4.4 Déploiement en production — **HOSTING UNIQUEMENT**
> **RÈGLE CRITIQUE DE SÉCURITÉ :** ne **jamais** exécuter `firebase deploy` sans `--only hosting`, et ne **jamais** déployer `firestore` sans validation préalable de l'équipe technique (risque d'écraser des règles ou index en production).

```powershell
npx firebase-tools deploy --only hosting --project heures-sup-bce94
```

### 4.5 Vérification post-déploiement
1. Ouvrir `https://heures-sup-bce94.web.app` (avec rafraîchissement forcé `Ctrl+Shift+R`).
2. Vérifier en console navigateur : 0 erreur JS, 0 erreur réseau Firestore.
3. Vérifier sur smartphone (390×844) : absence de débordement horizontal, dock flottant glass lisible, barre de statut adaptée (`theme-color`), modale de connexion lisible et inputs ≥ 16px (sans zoom auto iOS).
4. En Admin : tester l'ouverture des onglets `Déposer / Candidats`, `Revalidations`, `Octime`, `Paramétrage`.

---

## 5. Maintenance préventive (MCO) & Sauvegardes

### 5.1 Fréquence recommandée

| Tâche | Fréquence | Responsable | Commande / Emplacement |
| :--- | :--- | :--- | :--- |
| **Archivage des dossiers validés Octime** | Mensuelle (après import paie) | Encadrement / GTA | Onglet **Octime** → *Archiver validés* ou **Revalidations** → *Tout archiver* |
| **Export de sauvegarde Firestore (JSON / GCS)** | Mensuelle / avant toute évol. | DSI / Admin Cloud | Console GCP / `gcloud firestore export` sur `heures-sup-db` |
| **Revue de la liste blanche Admin** | À chaque arrivée / départ | DSI | `firestore.rules` + `src/services/firebase.ts` + Firebase Auth |
| **Revue des règles de quotas & seuil no-show** | Trimestrielle | Encadrement / RH | Onglet **Paramétrage** → *Règles & Quotas* (`settings/offerRules`) |
| **Mise à jour de l'annuaire & roulements** | À chaque changement d'équipe / année | Encadrement | Onglet **Paramétrage** → *Pros & Équipes* / *Planning 6 sem.* |
| **Surveillance de la file e-mails (`mail`)** | Hebdomadaire (si utilisée) | Admin / DSI | Onglet **Paramétrage** → *File d'e-mails* (détecter les `ERROR`) |
| **Contrôle des dépendances npm (`npm audit`)** | Trimestrielle | DSI / Dev | `npm audit --omit=dev` |
| **Sauvegarde code source (GitHub privé)** | À chaque livraison | DSI / Dev | Dépôt privé DSI (à initialiser — Section 7) |

### 5.2 Export de sauvegarde manuelle Firestore
Si la facturation GCP / Blaze et un bucket Cloud Storage sont actifs :
```powershell
gcloud firestore export gs://<BUCKET-SAUVEGARDE-DSI>/heures-sup-db/$(Get-Date -Format 'yyyy-MM-dd') `
  --database=heures-sup-db `
  --project=heures-sup-bce94
```
En complément, l'export mensuel **Octime `.xlsx`** (périmètre *« Tous les dossiers »*, case *« Inclure les créneaux déjà archivés »* cochée) constitue une archive métier directement exploitable par la Paie/RH.

### 5.3 Évolution de l'année de roulement (`planningConfig/rotation2027`)
À chaque bascule annuelle, vérifier `CYCLE_ANCHOR_MONDAY_ISO` (`2027-01-04` pour 2027, correspondant au lundi de Semaine A). Ne pas écraser l'annuaire existant si des modifications manuelles ont été faites : privilégier l'édition via l'onglet **Paramétrage**.

---

## 6. Runbook de dépannage SAV — Top 8 incidents

### Incident 1 : L'export Excel Octime (`.xlsx`) est vide ou des créneaux manquent
- **Symptômes :** Le tableau de l'onglet **Octime** affiche 0 ligne ou un total inférieur aux attentes.
- **Causes probables :**
  1. Filtre période (`selectedMonth`) ou périmètre (`validated_for_octime`) trop restrictif.
  2. Les créneaux n'ont pas encore reçu la **double revalidation** (Salarié + Admin).
  3. Les créneaux sont déjà **archivés** (`includeArchived` décoché).
  4. Requête pipeline serveur en échec ou index composite en cours de construction.
- **Actions :**
  1. Vérifier le sélecteur **Période** (`Toutes les périodes` pour tester) et le **Périmètre** (`Tous les créneaux attribués / validés`).
  2. Cocher **Inclure les créneaux déjà archivés** si l'export porte sur un mois clôturé.
  3. Vérifier dans **Revalidations** que chaque fiche concernée est au statut *Prête Octime* (étapes 3 et 4 vertes).
  4. Cliquer sur **Actualiser Pipeline** ; si un message d'erreur apparaît, l'application bascule automatiquement sur le flux temps réel local.

### Incident 2 : Un soignant est bloqué au moment de candidater (« Quota atteint » / « Conflit planning »)
- **Symptômes :** Bouton *Candidater* désactivé ou alerte rouge dans `OfferApplyDialog`.
- **Causes possibles (dans l'ordre évalué par `evaluateProEligibility`) :**
  1. Candidature déjà envoyée/retenue sur cette offre (doublon).
  2. Seuil de **non-présentations actives** atteint (défaut : `2`, `maxNoShowsBeforeBlock`).
  3. Plafond **mensuel de créneaux** atteint (défaut : `3`, `maxSlotsPerMonth`).
  4. **Chevauchement horaire** avec un poste prévu dans le roulement 6 semaines (A→F).
  5. Plafond **hebdomadaire total** dépassé (défaut : `48h/sem`, planning + heures sup).
  6. Plafond **mensuel d'heures sup** dépassé (défaut : `40h/mois`).
  7. Incompatibilité de **corps de métier** (`corpsMismatch`).
- **Actions :**
  1. Lire la raison exacte affichée en rouge sur la carte ou la modale.
  2. Si erreur de **no-show** : onglet **Paramétrage** → *Pros & Équipes* → *Excuser les no-shows* (fonction `forgiveEmployeeNoShows`).
  3. Si changement de **roulement** : corriger la ligne de roulement (`rotationLineId`) du professionnel dans *Pros & Équipes*.
  4. Si besoin dérogatoire global : ajuster temporairement les seuils dans **Paramétrage** → *Règles & Quotas* (`settings/offerRules`).

### Incident 3 : Un administrateur ne peut pas se connecter ou est immédiatement déconnecté (« Compte non autorisé »)
- **Symptômes :** Toast rouge *« Cette adresse n’est pas déclarée comme administrateur ChronoGlace »* ou `auth/wrong-password`.
- **Cause :** L'e-mail n'est présent que dans Firebase Auth mais absent de **l'une des deux** listes blanches (`src/services/firebase.ts` ET `firestore.rules`).
- **Actions :**
  1. Vérifier que le compte existe dans Firebase Console → Authentication (Email/Password).
  2. Vérifier l'orthographe exacte (minuscules) dans `AUTHORIZED_ADMIN_EMAILS` (`src/services/firebase.ts`) **et** dans la fonction `isAdmin()` de `firestore.rules`.
  3. En cas de mot de passe oublié : utiliser le bouton **Définir / oublier mot de passe ?** de la modale `AdminLoginDialog`.
  4. Si modification de `src/services/firebase.ts`, rebuilder et redéployer Hosting. **Toute modification de `firestore.rules` doit être validée et déployée séparément par un administrateur Firebase.**

### Incident 4 : Erreur `permission-denied` Firestore lors d'une action
- **Symptômes :** Bandeau rouge `Connexion Firestore interrompue (permission-denied)` ou toast d'erreur.
- **Causes probables :**
  1. Session Admin expirée ou e-mail non autorisé dans `isAdmin()`.
  2. Un document envoyé dépasse une contrainte de `firestore.rules` (ex. commentaire > 350 car., motif > 520 car., durée > 18h / 1080 min, signature > 24 500 octets).
  3. Tentative d'archiver un dossier dont le statut n'est pas `validated_for_octime`.
  4. Tentative d'écrire dans une collection ou avec une clé non autorisée (`hasExactKeys`).
- **Actions :**
  1. Reconnecter le compte Admin.
  2. Vérifier les longueurs de texte, dates au format `YYYY-MM-DD`, heures au format `HH:MM`.
  3. Pour archiver un dossier, effectuer d'abord la double revalidation (Salarié + Admin).

### Incident 5 : Délai d'engagement 2h expiré — créneau bloqué
- **Symptômes :** Le soignant voit *« Délai 2h expiré — contacter responsable »* ; la signature est refusée ou l'offre reste pleine.
- **Actions :**
  1. Côté Admin, ouvrir l'onglet **Revalidations**.
  2. Repérer la carte portant le badge rouge *Délai 2h expiré*.
  3. Cliquer sur **Libérer créneau (2h expirées)** (`releaseExpiredEngagementSlot`).
  4. Le dossier est libéré et l'offre est automatiquement rouverte aux candidatures.

### Incident 6 : Le soignant ne voit plus ses dossiers dans « Suivi & Revalidation »
- **Symptômes :** L'écran affiche *« Accès strictement personnel et confidentiel »* ou liste vide.
- **Cause :** Le navigateur/smartphone a été vidé (navigation privée, changement d'appareil ou purge du `localStorage`).
- **Actions :**
  1. Dans **Suivi & Revalidation**, saisir le **Nom** et le **Prénom** exacts (ou le **code référence** `HS-xxxx`) puis valider.
  2. Le profil et le suivi sont instantanément rechargés et remémorisés localement.
  3. Si le dossier n'apparaît pas : vérifier en Admin l'onglet **Revalidations** → filtre **Actives** / **Archives** pour confirmer la bonne orthographe de `nom` / `prenom` (`employeeKey`).

### Incident 7 : Les e-mails (`mail`) restent bloqués à `QUEUED`
- **Symptômes :** Les documents s'accumulent dans **Paramétrage** → *File d'e-mails* avec l'état `QUEUED`.
- **Cause :** La Cloud Function v2 `sendQueuedMail` (`functions/src/index.ts`) nécessite :
  1. Le **forfait Blaze** sur Firebase `heures-sup-bce94`.
  2. Le déploiement de la fonction dans `europe-west9`.
  3. Les variables d'environnement SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_FROM`) et le secret Firebase (`SMTP_PASS`).
  4. À défaut, le champ `emailWebhookUrl` renseigné dans `settings/offerRules`.
- **Actions :**
  1. Vérifier dans Firebase Console → Billing & Functions le statut du forfait et des secrets.
  2. Vérifier les logs Cloud Functions (`sendQueuedMail`) en cas de statut `ERROR`.
  3. Rappel : même sans envoi e-mail, les **notifications temps réel in-app** (cloche + toasts + carillon) restent 100% opérationnelles.

### Incident 8 : Interface figée, ancien style ou erreur réseau après déploiement
- **Symptômes :** Un poste ou smartphone affiche encore une ancienne version visuelle ou échoue au chargement d'un chunk JS (`ChunkLoadError`).
- **Cause :** Cache navigateur HTTP agressif après mise à jour des hashes Vite dans `dist/assets/`.
- **Actions :**
  1. Forcer un rechargement complet (`Ctrl+F5` / `Cmd+Shift+R` sur desktop ; fermer/rouvrir l'onglet ou vider le cache du site sur iOS/Android).
  2. Vérifier qu'aucun proxy/pare-feu hospitalier ne bloque `*.web.app`, `*.googleapis.com`, `*.firebaseio.com` ou `fonts.googleapis.com`.
  3. Vérifier l'état du dernier déploiement Hosting dans Firebase Console → Hosting.

---

## 7. Checklist de passation post-départ

À exécuter de façon ordonnée par la DSI / le repreneur lors du transfert de responsabilité :

- [ ] **1. Initialisation d'un dépôt GitHub privé DSI** *(actuellement aucun `.git` local)*
  - Créer le dépôt privé `fondation-sjd/chronoglace-heures-sup` (ou organisation DSI équivalente).
  - Vérifier le `.gitignore` (exclure `node_modules/`, `dist/`, `.env*`, `.firebase/`, `test-results/`).
  - Réaliser le commit initial et protéger la branche `main` (PR obligatoire).
- [ ] **2. Transfert de propriété Firebase & GCP (`heures-sup-bce94`)**
  - Ajouter le compte propriétaire DSI en rôle **Owner** sur Firebase / Google Cloud (`heures-sup-bce94`).
  - Rattacher la facturation DSI (si activation du forfait Blaze pour la Cloud Function `sendQueuedMail`).
  - Retirer les accès IAM personnels de l'ancien mainteneur (`guilit.kaludevi@gmail.com`) **après** validation complète par le repreneur.
- [ ] **3. Rotation de la liste blanche Admin**
  - Mettre à jour `AUTHORIZED_ADMIN_EMAILS` dans `src/services/firebase.ts`.
  - Mettre à jour `isAdmin()` dans `firestore.rules` (en retirant l'ancien e-mail personnel et en ajoutant le nouveau référent DSI/GTA).
  - Désactiver ou supprimer le compte Firebase Auth sortant.
  - Redéployer Hosting (`--only hosting`) et faire auditer/déployer `firestore.rules` par l'administrateur Firebase habilité.
- [ ] **4. Revue secrets & configuration e-mail**
  - Vérifier la rotation du secret `SMTP_PASS` si la Cloud Function `sendQueuedMail` est activée.
  - Vérifier/mettre à jour `emailWebhookUrl` dans **Paramétrage → Règles & Quotas** si un webhook externe (Power Automate, n8n, Make, etc.) est utilisé.
- [ ] **5. Sauvegarde initiale de passation**
  - Exporter un classeur Excel complet (`Toutes les périodes`, `Tous les dossiers`, archives incluses) et l'archiver sur le serveur RH/DSI.
  - Planifier un export Firestore périodique (`heures-sup-db`).
- [ ] **6. Validation fonctionnelle en binôme avec l'encadrement / GTA**
  - Publier un créneau test → candidater depuis un smartphone (sans compte) → accepter côté Admin → signer l'engagement 2h → revalider Salarié + Admin → exporter `.xlsx` Octime → supprimer le créneau test.
- [ ] **7. Validation des documents & procédures RGPD / LPD**
  - Confirmer la conformité de la conservation des données nominatives (`overtimeRequests`, `staffDirectory`, signatures d'engagement) et décider d'une éventuelle bascule vers SSO institutionnel pour la lecture des collections.
- [ ] **8. Mise à jour du contact de support interne**
  - Documenter le nouveau référent MCO/SAV dans le portail DSI interne.

---

### Contact de référence (passation)
**Guilit KALUSEVI**  
E-mail : `guilitkaludevi@gmail.com`  
LinkedIn : https://www.linkedin.com/in/guilit-kalusevi/
