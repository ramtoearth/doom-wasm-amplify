#!/usr/bin/env sh
set -eu

output_dir="dist"

# dist is generated output. Keep the guard so a future edit cannot turn this
# cleanup into an arbitrary-directory deletion.
if [ "$output_dir" != "dist" ]; then
  echo "Refusing to clean unexpected output directory: $output_dir" >&2
  exit 1
fi

if [ -d "$output_dir" ]; then
  find "$output_dir" -depth -delete
fi

mkdir -p "$output_dir/assets" "$output_dir/licenses"

cp prebuilt/doom.js prebuilt/doom.wasm "$output_dir/"
cp web/index.html web/styles.css web/app.js "$output_dir/"
cp web/assets/freedoom1.wad "$output_dir/assets/"
cp web/licenses/freedoom.txt web/licenses/freedoom-credits.txt \
  "$output_dir/licenses/"

sh ./scripts/verify-release.sh
