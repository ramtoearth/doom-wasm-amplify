# Doom in C, WebAssembly, and AWS Amplify

A playable Doom-compatible game compiled from C to WebAssembly and delivered as
a static AWS Amplify app.
## Deploy

Prerequisites:

- AWS CLI v2 with `aws amplifygen3 help` available
- AWS credentials for the project’s selected Region

Clone the repository with its C engine submodule, verify the committed release,
and deploy to the default `preview` environment:

```sh
git clone --recurse-submodules <repository-url>
cd Amplify
./scripts/verify-release.sh
aws amplifygen3 deploy
```

Deploy the same release to `production`:

```sh
aws amplifygen3 deploy --env production
```

The first deployment creates the Amplify app. `amplify.jsonc` defines `dist/` as
the static output directory.

## Run locally

```sh
make serve
```

Open <http://127.0.0.1:8080> and press **Start game**.

## Rebuild the WebAssembly release

Install Emscripten, then regenerate and verify the committed files in `dist/`:

```sh
brew install emscripten
make release
./scripts/verify-release.sh
```

Commit changes in `dist/` together with their source changes.

## Clean up AWS resources

Deleting the app permanently removes its environments and deployments:

```sh
aws amplifygen3 app delete --app doom-wasm --yes
```

See [implementation notes](docs/implementation.md) and
[licensing](docs/licensing.md) for project-specific details.
