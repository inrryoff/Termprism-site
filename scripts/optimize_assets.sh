#!/usr/bin/env bash
set -euo pipefail

# Reduz o peso dos GIFs e imagens em Termprism_site/assets/,
# publica no Firebase Hosting termprism-assets.web.app (--deploy)
# e opcionalmente remove a cópia pesada do repositório público (--clean).
#
# Uso:
#   bash scripts/optimize_assets.sh                 # só otimiza localmente
#   bash scripts/optimize_assets.sh --deploy        # otimiza + deploy em termprism-assets
#   bash scripts/optimize_assets.sh --deploy --clean # otimiza + deploy + remove GIFs locais

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ASSETS_DIR="$ROOT/Termprism_site/assets"
DO_DEPLOY=0
DO_CLEAN=0

for arg in "$@"; do
  case "$arg" in
    --deploy) DO_DEPLOY=1 ;;
    --clean) DO_CLEAN=1 ;;
    -h|--help)
      echo "Uso: bash $0 [--deploy] [--clean]"
      exit 0
      ;;
  esac
done

if [[ ! -d "$ASSETS_DIR" ]]; then
  echo "Pasta não encontrada: $ASSETS_DIR" >&2
  exit 1
fi

before_kb=$(du -sk "$ASSETS_DIR" | awk '{print $1}')
echo "Tamanho inicial de Termprism_site/assets/: $((before_kb / 1024)) MB (${before_kb} KB)"

# 1) Otimiza GIFs (gifsicle se disponível; senão ffmpeg com paleta otimizada)
if command -v gifsicle >/dev/null 2>&1; then
  echo "Otimizando GIFs com gifsicle (-O3 --lossy=80 --colors 64)..."
  find "$ASSETS_DIR/gifs" -type f -name '*.gif' 2>/dev/null | while IFS= read -r gif; do
    tmp="${gif}.opt.gif"
    gifsicle -O3 --lossy=80 --colors 64 "$gif" -o "$tmp"
    old_sz=$(stat -c%s "$gif" 2>/dev/null || wc -c < "$gif")
    new_sz=$(stat -c%s "$tmp" 2>/dev/null || wc -c < "$tmp")
    if (( new_sz < old_sz )); then
      mv "$tmp" "$gif"
      echo "  $(basename "$gif"): $((old_sz / 1024))KB -> $((new_sz / 1024))KB"
    else
      rm -f "$tmp"
    fi
  done
elif command -v ffmpeg >/dev/null 2>&1; then
  echo "Otimizando GIFs com ffmpeg (paleta 64 cores, 12 fps)..."
  find "$ASSETS_DIR/gifs" -type f -name '*.gif' 2>/dev/null | while IFS= read -r gif; do
    tmp="${gif}.opt.gif"
    pal="${gif}.pal.png"
    ffmpeg -loglevel error -y -i "$gif" \
      -vf "fps=12,palettegen=max_colors=64:stats_mode=diff" "$pal"
    ffmpeg -loglevel error -y -i "$gif" -i "$pal" \
      -lavfi "fps=12 [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" \
      "$tmp"
    rm -f "$pal"
    old_sz=$(stat -c%s "$gif" 2>/dev/null || wc -c < "$gif")
    new_sz=$(stat -c%s "$tmp" 2>/dev/null || wc -c < "$tmp")
    if (( new_sz < old_sz )); then
      mv "$tmp" "$gif"
      echo "  $(basename "$gif"): $((old_sz / 1024))KB -> $((new_sz / 1024))KB"
    else
      rm -f "$tmp"
    fi
  done
else
  echo "Aviso: instale gifsicle (recomendado) ou ffmpeg para comprimir GIFs." >&2
fi

# 2) Reotimiza hero-prism.webp se cwebp estiver disponível
if command -v cwebp >/dev/null 2>&1 && [[ -f "$ASSETS_DIR/hero-prism.jpg" ]]; then
  tmp_webp="$ASSETS_DIR/hero-prism.opt.webp"
  cwebp -quiet -q 72 -m 6 "$ASSETS_DIR/hero-prism.jpg" -o "$tmp_webp"
  old_sz=$(stat -c%s "$ASSETS_DIR/hero-prism.webp" 2>/dev/null || echo 999999999)
  new_sz=$(stat -c%s "$tmp_webp" 2>/dev/null || echo 999999999)
  if (( new_sz < old_sz )); then
    mv "$tmp_webp" "$ASSETS_DIR/hero-prism.webp"
    echo "  hero-prism.webp: $((old_sz / 1024))KB -> $((new_sz / 1024))KB"
  else
    rm -f "$tmp_webp"
  fi
fi

after_kb=$(du -sk "$ASSETS_DIR" | awk '{print $1}')
echo "Tamanho final de Termprism_site/assets/: $((after_kb / 1024)) MB (${after_kb} KB)"

# 3) Deploy opcional para termprism-assets.web.app
if (( DO_DEPLOY == 1 )); then
  echo "Publicando mídias em termprism-assets.web.app..."
  (cd "$ROOT/Termprism_site" && firebase deploy --config "$ROOT/firebase.assets.json" --only hosting:termprism-assets)
fi

# 4) Limpeza opcional dos GIFs pesados do repositório público
if (( DO_CLEAN == 1 )); then
  echo "Removendo cópia local duplicada de GIFs (mantendo apenas favicons e ícones)..."
  rm -rf "$ASSETS_DIR/gifs" "$ASSETS_DIR/hero-prism.jpg" "$ASSETS_DIR/hero-prism.webp"
  echo "Pronto! Mantenha os arquivos no site termprism-assets.web.app e faça commit da remoção."
fi
