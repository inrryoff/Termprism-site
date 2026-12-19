# Termprism Site (`termprism.web.app`)

Repositório dedicado ao site oficial, simulador WebAssembly, galeria de GIFs, mural de patrocinadores, painel administrativo (`/admin`) e arquivos de mídia do projeto **[Termprism](https://github.com/inrryoff/Termprism)**.

## Estrutura

- `Termprism_site/` — site estático publicado no Firebase Hosting (`https://termprism.web.app`).
- `Termprism_site/assets/` — GIFs e imagens consumidos pelo site e pelo `README.md` do repositório principal.
- `MD_to_html/` — template (`layout.html`) e páginas Markdown (`pages/*.md`).
- `scripts/build_site.py` — transpila `MD_to_html/pages/*.md` para HTML estático e atualiza o `sitemap.xml`.
- `scripts/serve_site.py` — servidor local com URLs limpas para testar antes do push.
- `scripts/update_sponsors.py` — sincroniza apoiadores e planos do GitHub Sponsors para `sponsors.json`.

## Setup inicial após clonar / separar

1. Copie o seu `Termprism_site/auth-config.js` (com `apiKey` e `appId` públicos do Firebase Auth) usando `Termprism_site/auth-config.example.js` como referência.
2. Cadastre os secrets no repositório `inrryoff/Termprism-site`:
   - `FIREBASE_SERVICE_ACCOUNT_TERMPRISM` (deploy automático via `.github/workflows/firebase-hosting.yml`)
   - `SPONSORS_TOKEN` (leitura de patrocinadores privados/únicos no `.github/workflows/sponsors.yml`)
