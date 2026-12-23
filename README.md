# Site de JellyPS3

Page de présentation de [JellyPS3](https://github.com/HulkHogan6262/JellyPS3), en français (`/`) et en anglais (`/en/`).
Site statique, sans build : Cloudflare sert `public/` tel quel.

- `public/index.html`, `public/en/index.html` : le contenu. Toute modification est à faire dans les deux.
- `public/assets/site.css`, `site.js` : le style ; la barre, l'horloge et les vagues (facultatifs, la page marche sans).
- `public/_headers` : en-têtes de sécurité et cache.
- `site-kit/` : consignes et images d'origine, non publiées.

## Voir en local

Avec Node.js 22 ou plus récent :

    npx wrangler@4 dev

## Mettre en ligne

En ligne de commande :

    npx wrangler@4 deploy

Ou depuis GitHub, dans le tableau de bord Cloudflare (Workers) : importer le dépôt, sans commande de build, avec
`npx wrangler deploy` comme commande de déploiement. Le domaine s'ajoute ensuite dans les réglages du Worker.
