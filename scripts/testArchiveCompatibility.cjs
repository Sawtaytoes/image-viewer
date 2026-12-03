const assert = require("node:assert/strict")
const {
  execFile,
  execFileSync,
} = require("node:child_process")
const { createHash } = require("node:crypto")
const { once } = require("node:events")
const { createServer } = require("node:http")
const fs = require("node:fs/promises")
const { createRequire } = require("node:module")
const os = require("node:os")
const path = require("node:path")
const { test } = require("node:test")
const { promisify } = require("node:util")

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
const execAsync = promisify(execFile)
const tar = npmRequire("tar")
const pacote = npmRequire("pacote")
const digest = (data) =>
  `sha512-${createHash("sha512").update(data).digest("base64")}`

async function withTemp(run) {
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "archive-security-"),
  )
  try {
    await run(root)
  } finally {
    await fs.rm(root, { recursive: true })
  }
}

async function withServer(handler, run) {
  const server = createServer(handler)
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  try {
    await run(`http://127.0.0.1:${server.address().port}`)
  } finally {
    server.closeAllConnections()
    await new Promise((resolve, reject) =>
      server.close((error) =>
        error ? reject(error) : resolve(),
      ),
    )
  }
}

async function makeSource(
  root,
  name = "source",
  content = "archive fixture\n",
) {
  const source = path.join(root, name)
  await fs.mkdir(source, { recursive: true })
  await fs.writeFile(
    path.join(source, "package.json"),
    JSON.stringify({
      name: "archive-compat-fixture",
      version: "1.0.0",
      bin: { fixture: "bin.js", nested: "lib/cli.js" },
    }),
  )
  await fs.writeFile(
    path.join(source, "fixture.txt"),
    content,
  )
  await fs.writeFile(
    path.join(source, "bin.js"),
    "console.log('fixture')\n",
    { mode: 0o644 },
  )
  await fs.mkdir(path.join(source, "lib"), {
    recursive: true,
  })
  await fs.writeFile(
    path.join(source, "lib/cli.js"),
    "console.log('nested')\n",
    { mode: 0o644 },
  )
  return source
}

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

for (const bigint of [false, true]) {
  test(`pack keeps executable bins and repeatable metadata with bigint=${bigint}`, async () =>
    withTemp(async (root) => {
      const source = await makeSource(root)
      const manifest = {
        ...JSON.parse(
          await fs.readFile(
            path.join(source, "package.json"),
          ),
        ),
        _resolved: source,
      }
      const options = {
        ...pacote.DirFetcher.tarCreateOptions(manifest),
        bigint,
      }
      const first =
        await require("node:stream/consumers").buffer(
          tar.c(options, [
            "package.json",
            "bin.js",
            "lib/cli.js",
          ]),
        )
      const second =
        await require("node:stream/consumers").buffer(
          tar.c(options, [
            "package.json",
            "bin.js",
            "lib/cli.js",
          ]),
        )
      assert.deepEqual(first, second)
      const entries = []
      await tar.t({
        input: first,
        onentry: (entry) =>
          entries.push({
            path: entry.path,
            mode: entry.mode,
            mtime: entry.mtime,
          }),
      })
      const bin = entries.find(
        (entry) => entry.path === "package/bin.js",
      )
      assert.equal(bin.mode & 0o111, 0o111)
      assert.equal(
        entries.find(
          (entry) => entry.path === "package/lib/cli.js",
        ).mode & 0o111,
        0o111,
      )
      assert.equal(
        bin.mtime.toISOString(),
        "1985-10-26T08:15:00.000Z",
      )
    }))
}

for (const first of ["git", "npm"]) {
  test(`extraction preserves ignores and refuses links and traversal (${first} first)`, async () =>
    withTemp(async (root) => {
      const archive = path.join(
        __dirname,
        "fixtures",
        `package-ignores-${first}-first.tgz`,
      )
      for (const allowGitIgnore of [false, true]) {
        const destination = path.join(
          root,
          String(allowGitIgnore),
        )
        const result = await pacote.extract(
          archive,
          destination,
          {
            offline: true,
            cache: path.join(root, "cache"),
            allowGitIgnore,
          },
        )
        assert.equal(
          await fs.readFile(
            path.join(destination, ".npmignore"),
            "utf8",
          ),
          "from .npmignore\n",
        )
        if (allowGitIgnore)
          assert.equal(
            await fs.readFile(
              path.join(destination, ".gitignore"),
              "utf8",
            ),
            "from .gitignore\n",
          )
        else
          await assert.rejects(
            fs.stat(path.join(destination, ".gitignore")),
            { code: "ENOENT" },
          )
        for (const missing of ["link", "hardlink"])
          await assert.rejects(
            fs.lstat(path.join(destination, missing)),
            { code: "ENOENT" },
          )
        await assert.rejects(
          fs.stat(path.join(root, "escape.txt")),
          { code: "ENOENT" },
        )
        assert.ok(result.integrity?.startsWith("sha512-"))
        // FileFetcher reads the extracted manifest and fixes bin modes afterward.
        if (process.platform !== "win32")
          assert.equal(
            (
              await fs.stat(
                path.join(destination, "bin.js"),
              )
            ).mode & 0o111,
            0o111,
          )
      }
      const fetcher = new pacote.FileFetcher(archive, {
        offline: true,
        cache: path.join(root, "cache"),
      })
      fetcher.package = {
        name: "archive-compat-fixture",
        bin: { fixture: "bin.js" },
      }
      const known = path.join(root, "known-manifest")
      await fetcher.extract(known)
      if (process.platform !== "win32")
        assert.equal(
          (await fs.stat(path.join(known, "bin.js"))).mode &
            0o111,
          0o111,
        )
    }))
}

for (const isCached of [false, true]) {
  test(`extraction waits for all bytes and integrity, cache=${isCached}`, async () =>
    withTemp(async (root) => {
      const source = await makeSource(root)
      const archivePath = path.join(root, "package.tgz")
      await tar.c(
        {
          cwd: source,
          file: archivePath,
          prefix: "package/",
        },
        ["package.json", "fixture.txt"],
      )
      const archive = await fs.readFile(archivePath)
      const trailer = Buffer.alloc(65536)
      const complete = Buffer.concat([archive, trailer])
      let isInterrupted = false
      await withServer(
        (_request, response) => {
          response.write(archive)
          setTimeout(
            () =>
              isInterrupted
                ? response.destroy()
                : response.end(trailer),
            30,
          )
        },
        async (url) => {
          const options = {
            cache: isCached
              ? path.join(root, "cache")
              : undefined,
            preferOnline: true,
            retry: { retries: 0 },
          }
          const extract = async (name, integrity) => {
            const fetcher = new pacote.RemoteFetcher(
              `${url}/package.tgz`,
              { ...options, integrity },
            )
            fetcher.cache = path.join(root, "cache")
            return fetcher.extract(path.join(root, name))
          }
          const result = await extract(
            "valid",
            digest(complete),
          )
          assert.equal(result.integrity, digest(complete))
          await assert.rejects(
            extract("wrong", digest(Buffer.from("wrong"))),
            (error) => error.code === "EINTEGRITY",
          )
          isInterrupted = true
          await assert.rejects(
            extract("interrupted", digest(complete)),
          )
        },
      )
    }))
}

test("npm staged download reads valid manifests and rejects missing or invalid manifests", async () =>
  withTemp(async (root) => {
    const source = await makeSource(root)
    const archivePath = path.join(root, "stage.tgz")
    const stageId = "12345678-1234-4234-8234-123456789abc"
    for (const kind of ["valid", "missing", "invalid"]) {
      if (kind === "invalid")
        await fs.writeFile(
          path.join(source, "package.json"),
          "{invalid json",
        )
      await tar.c(
        {
          cwd: source,
          file: archivePath,
          prefix: "package/",
          gzip: true,
        },
        kind === "missing"
          ? ["fixture.txt"]
          : ["package.json", "fixture.txt"],
      )
      const data = await fs.readFile(archivePath)
      await withServer(
        (request, response) => {
          if (request.url === `/-/stage/${stageId}/tarball`)
            response.end(data)
          else {
            response.statusCode = 404
            response.end()
          }
        },
        async (url) => {
          const args = [
            npmCli,
            "stage",
            "download",
            stageId,
            "--registry",
            url,
            "--json",
            "--cache",
            path.join(root, "cache"),
          ]
          if (kind === "valid") {
            await execAsync(process.execPath, args, {
              cwd: root,
            })
            assert.deepEqual(
              await fs.readFile(
                path.join(
                  root,
                  `archive-compat-fixture-1.0.0-${stageId}.tgz`,
                ),
              ),
              data,
            )
          } else
            await assert.rejects(
              execAsync(process.execPath, args, {
                cwd: root,
              }),
            )
        },
      )
    }
  }))

test("libnpmdiff preserves directory and installed-package contents, modes, filters, and BOM", async () =>
  withTemp(async (root) => {
    const first = await makeSource(
      root,
      "first",
      "\ufeffbefore\n",
    )
    const second = await makeSource(
      root,
      "node_modules/archive-compat-fixture",
      "\ufeffafter\n",
    )
    const diff = npmRequire("libnpmdiff")
    const options = {
      offline: true,
      cache: path.join(root, "cache"),
      where: root,
    }
    const patch = await diff([first, second], options)
    assert.match(patch, /-\ufeffbefore/)
    assert.match(patch, /\+\ufeffafter/)
    assert.equal(await diff([first, first], options), "")
    assert.equal(
      await diff([first, second], {
        ...options,
        diffNameOnly: true,
      }),
      "fixture.txt",
    )
    assert.equal(
      await diff([first, second], {
        ...options,
        diffFiles: ["bin.js"],
      }),
      "",
    )
    assert.match(
      await diff([first, second], {
        ...options,
        diffFiles: ["*.txt"],
      }),
      /fixture.txt/,
    )
    const unpack = require(
      path.join(
        path.dirname(
          npmRequire.resolve("libnpmdiff/package.json"),
        ),
        "lib/untar.js",
      ),
    )
    for (const source of [first, second])
      await fs.mkdir(path.join(source, "lib"), {
        recursive: true,
      })
    await fs.writeFile(
      path.join(first, "lib/sub.txt"),
      "before\n",
    )
    await fs.writeFile(
      path.join(second, "lib/sub.txt"),
      "after\n",
    )
    const folder = await diff([first, second], {
      ...options,
      diffFiles: ["lib"],
    })
    assert.match(folder, /lib\/sub.txt/)
    assert.doesNotMatch(folder, /fixture.txt/)
    const modeArchives = []
    for (const mode of [0o644, 0o755]) {
      modeArchives.push(
        await require("node:stream/consumers").buffer(
          tar.c(
            {
              cwd: first,
              prefix: "package/",
              onWriteEntry: (entry) => {
                entry.mode = mode
              },
            },
            ["fixture.txt"],
          ),
        ),
      )
    }
    const entries = await unpack(
      modeArchives.map((item, index) => ({
        prefix: index ? "b/" : "a/",
        item,
      })),
    )
    const format = require(
      path.join(
        path.dirname(
          npmRequire.resolve("libnpmdiff/package.json"),
        ),
        "lib/format-diff.js",
      ),
    )
    const modePatch = await format({
      ...entries,
      versions: { a: "1", b: "1" },
    })
    assert.match(modePatch, /old mode 100644/)
    assert.match(modePatch, /new mode 100755/)
    await assert.rejects(
      unpack([
        {
          prefix: "a/",
          item: Buffer.from("corrupt archive"),
        },
      ]),
    )
  }))
