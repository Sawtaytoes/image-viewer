const assert = require("node:assert/strict")
const fs = require("node:fs")
const { createRequire } = require("node:module")
const path = require("node:path")

// pnpm can restore bundled files when materializing a hoisted install, even
// after applying a deletion patch. Finish that pinned patch after installation,
// then remove empty directories that would shadow parent ESM packages.
// Only files explicitly deleted by the reviewed npm patch are eligible.
const deletedBundleFiles = new Set(
  Array.from(
    fs
      .readFileSync(
        path.join(
          __dirname,
          "../patches/npm-11.16.0-unbundle.patch",
        ),
        "utf8",
      )
      .matchAll(
        /^diff --git a\/node_modules\/(.+) b\/node_modules\/.+\ndeleted file mode /gm,
      ),
    (match) => match[1],
  ),
)
const cleanupPinnedNpmDirectories = (
  projectRoot,
  manifestPath,
) => {
  const modulesRoot = fs.realpathSync(
    path.join(projectRoot, "node_modules"),
  )
  const resolvedManifest = fs.realpathSync(manifestPath)
  const npmRoot = path.dirname(resolvedManifest)
  assert.equal(npmRoot, path.join(modulesRoot, "npm"))
  const manifest = JSON.parse(
    fs.readFileSync(resolvedManifest, "utf8"),
  )
  assert.equal(manifest.name, "npm")
  assert.equal(manifest.version, "11.16.0")
  const vendorRoot = path.join(npmRoot, "node_modules")
  if (!fs.existsSync(vendorRoot)) return 0
  const vendorStat = fs.lstatSync(vendorRoot)
  assert.equal(vendorStat.isSymbolicLink(), false)
  assert.equal(vendorStat.isDirectory(), true)
  let removed = 0
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, {
      withFileTypes: true,
    })) {
      const child = path.join(directory, entry.name)
      const stat = fs.lstatSync(child)
      if (stat.isSymbolicLink()) continue
      if (stat.isFile()) {
        const relativePath = path
          .relative(vendorRoot, child)
          .split(path.sep)
          .join("/")
        if (deletedBundleFiles.has(relativePath))
          fs.unlinkSync(child)
        continue
      }
      if (!stat.isDirectory()) continue
      visit(child)
      if (fs.readdirSync(child).length > 0) continue
      try {
        fs.rmdirSync(child)
        removed += 1
      } catch (error) {
        if (!["ENOTEMPTY", "EEXIST"].includes(error.code))
          throw error
      }
    }
  }
  visit(vendorRoot)
  return removed
}

if (require.main === module) {
  const fromRelease = createRequire(
    require.resolve("@semantic-release/npm"),
  )
  const removed = cleanupPinnedNpmDirectories(
    path.resolve(__dirname, ".."),
    fromRelease.resolve("npm/package.json"),
  )
  console.info(
    `Removed ${removed} empty npm bundle directories`,
  )
}

module.exports = { cleanupPinnedNpmDirectories }
