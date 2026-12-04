# AURIE — Plateforme E-Commerce Premium (Huile de Coco 100% Naturelle • Bénin)

> **« AURIE, le naturel auprès de vous — la pureté de la nature dans chaque goutte »**

Plateforme e-commerce complète, sécurisée et évolutive conçue pour **AURIE** (**AJ DM SERVICES** — Cotonou, Bénin), marque spécialisée dans l’huile végétale de coco 100% naturelle (cuisine saine, soins peau, cheveux, bien-être et massage).

- **Raison sociale** : AJ DM SERVICES (AURIE)
- **IFU** : `0202214431821` • **RCCM** : `RB/COT/24 A 106337`
- **Siège** : Premier carrefour dans la von en face de la mairie de Zogbo, Îlot 2005, Parcelle C, Zogbohouè, Cotonou, Bénin
- **WhatsApp / Téléphone** : `+229 01 95 19 23 44`
- **Email** : `contact@aurie.site`

---

## 1. Architecture & Stack Technique

- **Frontend** : React 19, TypeScript, Tailwind CSS v4, Vite (code-splitting `/aurie` + chunks optimisés), React Router, Recharts, Lucide Icons
- **Backend** : Node.js, Express.js, TypeScript, Zod, Helmet, Rate Limiting, Multer (validation magic bytes), XLSX
- **Base de données** : PostgreSQL + Prisma ORM (migrations SQL versionnées + auto-initialisation sécurisée en production)
- **Paiement** : Passerelle unique **FeexPay Bénin** (MTN Mobile Money, Moov Money, Celtiis Cash) avec vérification de statut et montant auprès de l’API FeexPay
- **Alertes** : Notification email silencieuse **Resend** à chaque clic sur un bouton WhatsApp
- **Tests automatisés** : Vitest + Supertest (auth, RBAC, produits, stocks, panier, commandes, paiements FeexPay, webhooks et vérification serveur, exports, SEO, sécurité)
- **Déploiement** : Render Blueprint (`render.yaml`) & Docker Compose (`docker-compose.yml`)

### Arborescence
```
aurie/
├── backend/                # API REST Express + Prisma + Services métiers + Tests
│   ├── prisma/             # schema.prisma, migrations/, seed.ts, backup.ts
│   ├── src/
│   │   ├── bootstrap/      # seedStore.ts (catalogue officiel + auto-bootstrap prod)
│   │   ├── config/         # env.ts (validation Zod), prisma.ts
│   │   ├── middleware/     # auth (JWT/Cookie/CSRF/RBAC), upload, validate, audit, errorHandler
│   │   ├── services/       # order, stock, payment (FeexPay/COD), email (Resend), invoice, export, whatsapp
│   │   └── routes/         # auth, storefront, orders, payments, seo, admin/*
│   └── tests/              # Suite Vitest complète
├── frontend/               # Boutique publique + Espace Administrateur (/aurie)
│   ├── public/images/aurie/# Photographies officielles AURIE
│   └── src/                # Contexts, composants, pages publiques & pages /aurie (lazy-loaded)
├── scripts/                # PostgreSQL local autonome
├── render.yaml             # Blueprint Render prêt pour la production
├── docker-compose.yml      # Stack complète PostgreSQL + API + Nginx
└── .env.example            # Modèle complet des variables d’environnement
```

---

## 2. Fonctionnalités Clés

### Boutique Publique (Mobile-First & SEO Bénin)
- **Accueil immersif** : visuels officiels AURIE, formats phares (250 ml à 1 300 F, 500 ml à 2 500 F, 1 L à 4 500 F, 1ère pression vierge, Pack Trio), bienfaits & usages (cuisine, peau, cheveux, massage), galerie visuelle, avis clients.
- **Catalogue (`/boutique`)** : catégories, recherche, tri par prix/nouveautés, filtre « En stock uniquement ».
- **Fiche produit (`/produit/:slug`)** : galerie photos, sélection des formats/variantes, prix en FCFA, stock temps réel, ajout au panier, **commande directe**, **commande WhatsApp**, avis clients.
- **Panier & Tiroir Panier** : persistance `localStorage`, livraison à partir de 500 FCFA, estimateur de zones au Bénin.
- **Commande (`/commander`)** : formulaire complet (téléphone béninois `+229`, ville, quartier dont Zogbo/Zogbohouè, adresse, code promo `BIENVENUE10` / `AURIE500`), numéro unique (`AUR-YYYYMMDD-XXXX`), calcul serveur autoritaire.
- **Suivi de commande (`/suivi`)** : vérification par numéro de commande + téléphone, frise de progression et facture imprimable (avec IFU & RCCM).
- **Pages complètes** : À propos (`/a-propos`), Contact (`/contact`), FAQ (`/faq`), CGV (`/cgv`), Confidentialité (`/confidentialite`), Livraison & Retours (`/livraison-retours`).
- **WhatsApp Business + Alerte Resend** : bouton flottant & commande directe WhatsApp, avec notification email silencieuse envoyée via Resend côté serveur.

### Paiement Mobile Money — FeexPay Bénin
- Opérateurs pris en charge : **MTN Mobile Money**, **Moov Money**, **Celtiis Cash** via `backend/src/services/payment/providers/feexpay.provider.ts`.
- Le formulaire distingue le paiement électronique (choix MTN, Moov ou Celtiis et numéro Mobile Money) du paiement à la livraison.
- **Sécurité stricte** :
  - Aucun paiement n’est jamais confirmé sur la seule réponse du navigateur ou le seul contenu du webhook.
  - Les webhooks FeexPay live sont revérifiés directement auprès de l’API FeexPay (statut et montant) avant toute confirmation; aucun secret webhook partagé n’est à saisir.
  - Dans le tableau FeexPay, choisissez la sécurité **Simple** et les événements `transaction.successful` et `transaction.failed`. Le serveur confirme les événements en relisant la transaction via l’API FeexPay.
  - Protection anti-doublon (`idempotencyKey` unique + blocage si déjà payé).
  - Gestion atomique des stocks : réservation à la commande, déduction définitive au paiement vérifié, restitution automatique en cas d’échec ou d’annulation.

### Espace Administrateur (`/aurie`)
- Accès protégé sous **`/aurie`** (`robots.txt` bloque son indexation) avec initialisation unique **Super Admin** en production (aucun mot de passe par défaut).
- **Tableau de bord** : CA total, ventes du jour/mois, commandes en attente, clients, panier moyen, graphiques Recharts, top produits, alertes stock.
- **Produits & Catégories** : CRUD complet, upload sécurisé d’images, formats/variantes, prix FCFA, activation/désactivation.
- **Commandes** : recherche, filtres, statuts (`Nouvelle`, `Confirmée`, `En préparation`, `Expédiée`, `Livrée`, `Annulée`), impression de facture, **export CSV et Excel (.xlsx)**.
- **Stock & Clients** : historique complet des mouvements, ajustements manuels, fiches clients et notes internes.
- **Marketing & Paramètres** : codes promo, zones/frais de livraison Bénin, modération des avis, messages contact, état des passerelles FeexPay & Resend, journal d’audit, **téléchargement sauvegarde DB (.json)**.

---

## 3. Démarrage Rapide en Local

### Option A — PostgreSQL local inclus (sans installer PostgreSQL)
1. Copier `.env.example` vers `backend/.env` et renseigner `ADMIN_INITIAL_PASSWORD` (minimum 8 caractères pour le seed local).
2. Installer les dépendances :
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
3. Démarrer PostgreSQL local dans un terminal :
   ```bash
   npm run db:local
   ```
4. Appliquer les migrations et synchroniser le catalogue officiel AURIE :
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
5. Lancer le backend (port `4000`) et le frontend (port `5173`) :
   ```bash
   # Terminal 1
   npm run dev:backend
   # Terminal 2
   npm run dev:frontend
   ```
- Boutique publique : `http://localhost:5173`
- Administration : `http://localhost:5173/aurie`

### Option B — Docker Compose
```bash
docker compose up --build -d
```
Application disponible sur `http://localhost:8080` (administration sur `http://localhost:8080/aurie`).

---

## 4. Tests Automatisés & Build

```bash
# Build complet (backend + frontend)
npm run build

# Suite de tests Vitest + Supertest (nécessite PostgreSQL démarré)
npm test
```

---

## 5. Connexion FeexPay & Resend en Production

### FeexPay Bénin (MTN MoMo, Moov Money, Celtiis Cash)
1. Créez / connectez votre boutique marchand sur [FeexPay](https://feexpay.me).
2. Configurez l’URL de webhook FeexPay vers :
   `https://<votre-api-render>/api/payments/webhook/feexpay`
3. Renseignez dans les variables d’environnement du backend :
   - `PAYMENT_MODE=live`
   - `PAYMENT_DEFAULT_PROVIDER=feexpay`
   - `FEEXPAY_ENV=live`
   - `FEEXPAY_API_KEY=<votre_cle_api_feexpay>`
   - `FEEXPAY_SHOP_ID=<votre_shop_id_feexpay>`

### Resend (alertes de commande et boutons WhatsApp)
1. Créez une clé API sur [Resend](https://resend.com).
2. Renseignez :
   - `RESEND_API_KEY=re_...`
   - `RESEND_FROM_EMAIL="AURIE Alertes <contact@votre-domaine-verifie.com>"`
   - `PERSONAL_ALERT_EMAIL="contact@aurie.site"`

Une nouvelle commande envoie au destinataire configuré le numéro de commande, les coordonnées du client, l’adresse de livraison et le détail des articles. Un clic WhatsApp envoie également une alerte. Resend ne traite pas et ne confirme pas les paiements FeexPay. En production, le domaine de l’expéditeur doit être vérifié dans Resend; `onboarding@resend.dev` est réservé aux essais limités.

L’état exact de connexion de **FeexPay** et **Resend** est visible dans **`/aurie/settings`**.

---

## 6. Déploiement en Production sur Render

1. Poussez ce dépôt Git sur GitHub ou GitLab.
2. Sur [Render](https://render.com), cliquez sur **New → Blueprint** et sélectionnez le dépôt (`render.yaml` crée automatiquement `aurie-db`, `aurie-api` et `aurie-web`).
3. Renseignez les variables `sync: false` dans Render :
   - **Backend (`aurie-api`)** :
     - `APP_URL` : `https://<votre-frontend>.onrender.com` (ou votre domaine personnalisé)
     - `API_URL` : `https://<votre-api>.onrender.com`
     - `CORS_ORIGIN` : `https://<votre-frontend>.onrender.com`
     - `FEEXPAY_API_KEY`, `FEEXPAY_SHOP_ID`
     - `RESEND_API_KEY` (secret Resend)
     - `RESEND_FROM_EMAIL` (adresse d’un domaine vérifié dans Resend)
   - **Frontend (`aurie-web`)** :
     - `VITE_API_URL` : `https://<votre-api>.onrender.com/api`
     - `VITE_SITE_URL` : `https://<votre-frontend>.onrender.com`
4. Au premier démarrage de `aurie-api`, les migrations Prisma sont appliquées et le catalogue officiel AURIE (produits, catégories, zones de livraison, paramètres AJ DM SERVICES, codes promo) est **initialisé automatiquement** si la base est vide.
5. Rendez-vous sur `https://<votre-site>/aurie/login` pour créer votre compte **Super Admin** unique.

> **Note sur les images téléversées en production (Render Free)** : les images statiques officielles dans `frontend/public/images/aurie/` sont servies de façon permanente par le CDN Render. Si vous téléversez ultérieurement de nouvelles images depuis `/aurie/products`, pensez à attacher un Render Persistent Disk sur `/app/uploads` (ou un stockage objet S3/Cloudinary) car le disque du plan gratuit est éphémère au redémarrage.

---

## 7. Sauvegardes Base de Données

- **Depuis l’administration** : `/aurie/settings` → *Télécharger sauvegarde DB (.json)*.
- **En ligne de commande** : `npm run db:backup` (génère un snapshot JSON dans `backups/`).
