# Image Viewer

**[Install Image Viewer on Windows, Linux, or macOS →](docs/setup.md)**

Image Viewer is a touch-friendly Electron image browser. It supports folder browsing,
full-screen viewing, side-by-side folders, multi-display windows, natural filename sorting,
saved queues, and deletion through the operating system trash.

The renderer uses React and TypeScript behind an isolated Electron preload bridge. Images
stay on the local filesystem.

## Install a release

[The latest GitHub release](https://github.com/Sawtaytoes/image-viewer/releases/latest)
has a build for each desktop platform:

| Platform | Download |
| --- | --- |
| Windows | `Setup.exe` (installer) or the Windows ZIP |
| Linux | `.deb` (Debian, Ubuntu), `.rpm` (Fedora, openSUSE), or the Linux ZIP — x64 and arm64 |
| macOS | the macOS ZIP — Apple silicon (arm64) or Intel (x64) |

The macOS build is not notarized, so macOS blocks its first launch. See
[the setup guide](docs/setup.md) for that step, the portable ZIPs, the default start
directory, and source-build instructions.

## Run from source

```sh
npm install --global --force --allow-scripts=pnpm pnpm@12.9.1
pnpm install
pnpm start
```

Use `IMAGE_VIEWER_FAKE_FS=1 pnpm start` to run with invented fixture folders.

## Documentation

- [Installation and source setup](docs/setup.md)
- [Known issues](docs/known-issues.md)
- [Roadmap](docs/roadmap.md)
- [Changelog](CHANGELOG.md)
- [Decision records](docs/decisions/README.md)

Image Viewer is available under the [MIT License](LICENSE.md).
