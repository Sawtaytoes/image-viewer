// The installer makers' old glob 7 callers run on glob 14 through the patches
// in patches/. glob 14 has no callback API, so each test drives the patched
// call site, not just the module load.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const { createRequire } = require("node:module")
const os = require("node:os")
const path = require("node:path")
const { test } = require("node:test")

const installerCommonRequire = createRequire(
  require.resolve("electron-installer-common"),
)
const asarRequire = createRequire(
  installerCommonRequire.resolve("@electron/asar"),
)
const rimrafRequire = createRequire(
  createRequire(require.resolve("temp")).resolve("rimraf"),
)

const isPatchedGlob = (packageRequire) => {
  const [major, minor, patch] = packageRequire(
    "glob/package.json",
  )
    .version.split(".")
    .map(Number)
  return (
    major > 15 ||
    (major === 15 && (minor > 0 || patch >= 14))
  )
}

async function withTemp(run) {
  const root = fs.mkdtempSync(
    path.join(os.tmpdir(), "glob-callers-"),
  )
  try {
    await run(root)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
}

test("each pinned caller resolves a patched glob", () => {
  assert.equal(
    installerCommonRequire(
      "electron-installer-common/package.json",
    ).version,
    "0.10.4",
  )
  assert.equal(
    asarRequire("@electron/asar/package.json").version,
    "3.4.1",
  )
  assert.equal(
    rimrafRequire("rimraf/package.json").version,
    "2.6.3",
  )
  assert.ok(isPatchedGlob(installerCommonRequire))
  assert.ok(isPatchedGlob(asarRequire))
  assert.ok(isPatchedGlob(rimrafRequire))
})

test("rimraf 2.6.3 removes a glob pattern, async and sync", () =>
  withTemp(async (root) => {
    const rimraf = rimrafRequire("rimraf")
    for (const name of ["a1", "a2", "keep"]) {
      fs.writeFileSync(path.join(root, name), name)
    }
    await new Promise((resolve, reject) =>
      rimraf(path.join(root, "a*"), (error) =>
        error ? reject(error) : resolve(),
      ),
    )
    assert.deepEqual(fs.readdirSync(root), ["keep"])
    fs.writeFileSync(path.join(root, "b1"), "b1")
    rimraf.sync(path.join(root, "b*"))
    assert.deepEqual(fs.readdirSync(root), ["keep"])
  }))

test("@electron/asar 3.4.1 packs a folder it crawls with glob", () =>
  withTemp(async (root) => {
    const asar = asarRequire("@electron/asar")
    const source = path.join(root, "app")
    fs.mkdirSync(path.join(source, "lib"), {
      recursive: true,
    })
    fs.writeFileSync(
      path.join(source, "package.json"),
      '{"name":"fixture"}',
    )
    fs.writeFileSync(path.join(source, "lib", "b.js"), "b")
    fs.writeFileSync(path.join(source, ".hidden"), "h")
    const archive = path.join(root, "app.asar")
    await asar.createPackage(source, archive)
    assert.deepEqual(
      asar
        .listPackage(archive)
        .map((entry) => entry.split(path.sep).join("/"))
        .sort(),
      ["/.hidden", "/lib", "/lib/b.js", "/package.json"],
    )
    assert.equal(
      JSON.parse(asar.extractFile(archive, "package.json"))
        .name,
      "fixture",
    )
  }))

test("electron-installer-common 0.10.4 finds files with glob", () =>
  withTemp(async (root) => {
    const { ElectronInstaller, readMetadata } =
      installerCommonRequire("electron-installer-common")
    const resources = path.join(
      root,
      "Fixture.app",
      "Contents",
      "Resources",
      "app",
    )
    fs.mkdirSync(resources, { recursive: true })
    fs.writeFileSync(
      path.join(resources, "package.json"),
      '{"name":"fixture"}',
    )
    const metadata = await readMetadata({
      src: root,
      logger: () => {},
    })
    assert.equal(metadata.name, "fixture")

    const staging = path.join(root, "staging")
    const dest = path.join(root, "dest")
    fs.mkdirSync(staging)
    fs.mkdirSync(dest)
    fs.writeFileSync(path.join(staging, "one.deb"), "1")
    fs.writeFileSync(path.join(staging, "skip.txt"), "s")
    class FixtureInstaller extends ElectronInstaller {
      get packagePattern() {
        return path.join(staging, "*.deb")
      }
    }
    const installer = new FixtureInstaller({})
    installer.options = {
      dest,
      rename: (folder, fileName) =>
        path.join(folder, fileName),
    }
    await installer.movePackage()
    assert.deepEqual(installer.options.packagePaths, [
      path.join(dest, "one.deb"),
    ])
    assert.deepEqual(fs.readdirSync(staging), ["skip.txt"])
  }))
