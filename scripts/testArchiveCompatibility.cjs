const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const fs = require("node:fs/promises")
const { createRequire } = require("node:module")
const os = require("node:os")
const path = require("node:path")
const { test } = require("node:test")

const releaseRequire = createRequire(
  require.resolve("@semantic-release/npm"),
)
const npmManifest = releaseRequire.resolve(
  "npm/package.json",
)
const npmRequire = createRequire(npmManifest)
const npmCli = path.join(
  path.dirname(npmManifest),
  "bin/npm-cli.js",
)

test("release npm can pack and pacote can extract archives", async () => {
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "archive-compat-"),
  )
  try {
    const source = path.join(root, "source")
    const destination = path.join(root, "extracted")
    await fs.mkdir(source)
    await fs.writeFile(
      path.join(source, "package.json"),
      JSON.stringify({
        name: "archive-compat-fixture",
        version: "1.0.0",
      }),
    )
    await fs.writeFile(
      path.join(source, "fixture.txt"),
      "archive fixture\n",
    )
    const output = execFileSync(
      process.execPath,
      [
        npmCli,
        "pack",
        "--offline",
        "--ignore-scripts",
        "--json",
      ],
      { cwd: source, encoding: "utf8" },
    )
    const [{ filename }] = JSON.parse(output)
    await npmRequire("pacote").extract(
      path.join(source, filename),
      destination,
      {
        offline: true,
      },
    )
    assert.equal(
      await fs.readFile(
        path.join(destination, "fixture.txt"),
        "utf8",
      ),
      "archive fixture\n",
    )
  } finally {
    await fs.rm(root, { recursive: true, force: true })
  }
})
