#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'if(Number(process.versions.node.split(".")[0])<24)throw Error("Install Node 24+")'
pnpm install --frozen-lockfile
prefix="$HOME/.local/share/smallpress-pio"
if [[ ! -x "$prefix/bin/pio" ]]; then
  python3 -m venv "$prefix"
  "$prefix/bin/pip" install platformio
fi
mkdir -p "$HOME/.local/bin"
bin="$HOME/.local/bin/smallpress"
if [[ -e "$bin" ]] && ! grep -Fq "$PWD/src/cli.ts" "$bin"; then
  echo "Refusing to replace $bin" >&2
  exit 1
fi
printf '#!/usr/bin/env bash\nexec %q %q "$@"\n' "$(command -v node)" "$PWD/src/cli.ts" > "$bin"
chmod 755 "$bin"
"$bin" gallery export
echo 'Installed. Check codex login status, then use smallpress schedule install.'
