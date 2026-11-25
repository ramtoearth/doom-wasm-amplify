#!/usr/bin/env sh
set -eu

required_files="
index.html
styles.css
app.js
doom.js
doom.wasm
assets/freedoom1.wad
licenses/freedoom.txt
licenses/freedoom-credits.txt
"
max_file_bytes=104857600
expected_freedoom_sha256="7323bcc168c5a45ff10749b339960e98314740a734c30d4b9f3337001f9e703d"

for file in $required_files; do
  path="dist/$file"
  if [ ! -f "$path" ]; then
    echo "Missing release artifact: $path" >&2
    echo "Run 'make release' locally and commit the prebuilt engine files." >&2
    exit 1
  fi
done

if find dist -type f -iname '*.map' -print -quit | grep -q .; then
  echo "dist contains a debug source map. Refusing to publish it." >&2
  find dist -type f -iname '*.map' -print >&2
  exit 1
fi

unexpected_wads=$(find dist -type f -iname '*.wad' ! -path 'dist/assets/freedoom1.wad' -print)
if [ -n "$unexpected_wads" ]; then
  echo "dist contains an unapproved WAD. Refusing to publish it." >&2
  printf '%s\n' "$unexpected_wads" >&2
  exit 1
fi

sha256_file() {
  file="$1"

  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$file" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$file" | awk '{print $1}'
  else
    echo "No SHA-256 command is available." >&2
    exit 1
  fi
}

actual_freedoom_sha256=$(sha256_file dist/assets/freedoom1.wad)
if [ "$actual_freedoom_sha256" != "$expected_freedoom_sha256" ]; then
  echo "Freedoom WAD checksum does not match the reviewed 0.13.0 asset." >&2
  echo "Expected: $expected_freedoom_sha256" >&2
  echo "Actual:   $actual_freedoom_sha256" >&2
  exit 1
fi

find dist -type f -exec sh -c '
  limit="$1"
  shift
  for file do
    size=$(wc -c < "$file" | tr -d " ")
    if [ "$size" -gt "$limit" ]; then
      echo "Release file exceeds Amplify’s 100 MB limit: $file ($size bytes)" >&2
      exit 1
    fi
  done
' sh "$max_file_bytes" {} +

printf 'Verified release artifacts:\n'
find dist -type f -print | sort
