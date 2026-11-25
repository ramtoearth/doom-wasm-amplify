# Implementation notes

## Runtime path

```text
Amplify CDN -> freedoom1.wad -> JavaScript Uint8Array
             -> Emscripten /game.wad -> Doom C engine
             -> SDL2 -> HTML canvas and browser audio
```

`vendor/doomgeneric` pins the C engine. `src/platform/doomgeneric_web.c`
implements its browser platform interface with a checked SDL software renderer
and streaming texture. Emscripten emits `doom.js` and `doom.wasm`.

The bundled WAD is the default. The optional file picker produces the same byte
array from a local WAD before C starts.

## Build and release

- `make debug` includes assertions and source maps.
- `make release` produces optimized `prebuilt/doom.js` and
  `prebuilt/doom.wasm`, then assembles `dist/`.
- Amplify uploads the tracked `prebuilt/` and `web/` inputs. Its build runs
  `scripts/build-static-site.mjs` to create and verify `dist/` using only
  Node.js standard modules.
- The build checks required files, size limits, debug maps, unexpected WADs,
  and the reviewed Freedoom checksum.

MIDI music is disabled because no Timidity soundfont is packaged. SDL sound
effects remain enabled.
