import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const outputDirectory = join(projectRoot, "dist");
const maximumFileBytes = 100 * 1024 * 1024;
const expectedFreedoomSha256 =
  "7323bcc168c5a45ff10749b339960e98314740a734c30d4b9f3337001f9e703d";

const files = [
  ["prebuilt/doom.js", "doom.js"],
  ["prebuilt/doom.wasm", "doom.wasm"],
  ["web/index.html", "index.html"],
  ["web/styles.css", "styles.css"],
  ["web/app.js", "app.js"],
  ["web/assets/freedoom1.wad", "assets/freedoom1.wad"],
  ["web/licenses/freedoom.txt", "licenses/freedoom.txt"],
  ["web/licenses/freedoom-credits.txt", "licenses/freedoom-credits.txt"],
];

function fail(message) {
  throw new Error(message);
}

function walk(directory) {
  const paths = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = join(directory, entry.name);

    if (entry.isDirectory()) {
      paths.push(...walk(entryPath));
    } else if (entry.isFile()) {
      paths.push(entryPath);
    }
  }

  return paths;
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

try {
  if (relative(projectRoot, outputDirectory) !== "dist") {
    fail(`Refusing to clean unexpected output directory: ${outputDirectory}`);
  }

  rmSync(outputDirectory, { recursive: true, force: true });

  for (const [sourceName, outputName] of files) {
    const sourcePath = join(projectRoot, sourceName);
    const outputPath = join(outputDirectory, outputName);

    mkdirSync(dirname(outputPath), { recursive: true });
    copyFileSync(sourcePath, outputPath);
  }

  const outputFiles = walk(outputDirectory);
  const relativeOutputFiles = outputFiles
    .map(path => relative(outputDirectory, path))
    .sort();

  for (const outputName of relativeOutputFiles) {
    const outputPath = join(outputDirectory, outputName);
    const lowerName = outputName.toLowerCase();

    if (lowerName.endsWith(".map")) {
      fail(`Debug source map found in release output: dist/${outputName}`);
    }

    if (lowerName.endsWith(".wad") && outputName !== "assets/freedoom1.wad") {
      fail(`Unapproved WAD found in release output: dist/${outputName}`);
    }

    const size = statSync(outputPath).size;
    if (size > maximumFileBytes) {
      fail(
        `Release file exceeds Amplify's 100 MB limit: dist/${outputName} (${size} bytes)`,
      );
    }
  }

  const freedoomPath = join(outputDirectory, "assets/freedoom1.wad");
  const actualFreedoomSha256 = sha256(freedoomPath);

  if (actualFreedoomSha256 !== expectedFreedoomSha256) {
    fail(
      `Freedoom checksum mismatch. Expected ${expectedFreedoomSha256}, received ${actualFreedoomSha256}.`,
    );
  }

  console.log("Verified release artifacts:");
  for (const outputName of relativeOutputFiles) {
    console.log(`dist/${outputName}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
