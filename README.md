# AfriPay

Application de transferts d'argent entre pays africains.

## Stack

- Next.js 14 / React 18 / TypeScript
- Déploiement cible : Vercel

## Endpoints

- `GET /api/health` — contrôle de disponibilité de l'application.
- `POST /api/saspay/webhook` — point de réception réservé aux notifications SasPay.

## Sécurité du webhook

Le webhook répond volontairement `503` tant que le contrat exact de notification du compte marchand SasPay n'a pas été confirmé, que la signature n'est pas vérifiée côté serveur et que la persistance transactionnelle n'est pas disponible. Ne jamais considérer un paiement comme réussi à partir du seul retour navigateur ou d'un corps JSON non authentifié.

Avant activation, obtenir auprès de SasPay :

1. La documentation API correspondant exactement au compte marchand et au produit utilisé (le lien de paiement seul ne suffit pas).
2. Le format et l'emplacement de la signature du webhook, l'algorithme, l'encodage et les règles de canonicalisation.
3. Les événements et statuts définitifs, ainsi que la politique de nouvelles tentatives.
4. Les identifiants/clefs marchands nécessaires, à stocker uniquement dans les variables d'environnement Vercel.
5. La confirmation des fonctions de décaissement vers les portefeuilles des bénéficiaires : encaisser un paiement n'implique pas qu'un payout soit disponible.

Une base de données transactionnelle et une stratégie d'idempotence sont également nécessaires avant de confirmer les transferts.

## Développement

```bash
npm install
npm run dev
```
