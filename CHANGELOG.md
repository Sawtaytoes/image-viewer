# [2.20.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.19.1...v2.20.0) (2027-01-01)


### Features

* sort by most files, delete in the background, and offer updates in every open copy ([#78](https://github.com/Sawtaytoes/image-viewer/issues/78)) ([d3179fb](https://github.com/Sawtaytoes/image-viewer/commit/d3179fb1343cffc5c28d2e2302bd8c0cd21aa370))

## [2.19.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.19.0...v2.19.1) (2026-12-31)


### Bug Fixes

* **deps:** update tar, glob, minimatch, js-yaml, postcss-selector-parser, parse5, and semver ([#77](https://github.com/Sawtaytoes/image-viewer/issues/77)) ([1401268](https://github.com/Sawtaytoes/image-viewer/commit/1401268bb8415cd6e82b908eb04c97ac51c5738b))

# [2.19.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.18.4...v2.19.0) (2026-12-31)


### Features

* **icons:** adopt lucide-react iconography across Image Viewer ([#76](https://github.com/Sawtaytoes/image-viewer/issues/76)) ([56e9bb9](https://github.com/Sawtaytoes/image-viewer/commit/56e9bb9b4c951883eac6f5bfaa5470430555181f))

## [2.18.4](https://github.com/Sawtaytoes/image-viewer/compare/v2.18.3...v2.18.4) (2026-12-28)


### Bug Fixes

* keep the image when a queue is saved while its folder sorts ([#75](https://github.com/Sawtaytoes/image-viewer/issues/75)) ([bbfe41b](https://github.com/Sawtaytoes/image-viewer/commit/bbfe41b54064784bf4f8aa523f2ac9b7b8a03503))

## [2.18.3](https://github.com/Sawtaytoes/image-viewer/compare/v2.18.2...v2.18.3) (2026-12-28)


### Bug Fixes

* show a folder before its dates are read, and stop large folders freezing the window ([#74](https://github.com/Sawtaytoes/image-viewer/issues/74)) ([e5f5298](https://github.com/Sawtaytoes/image-viewer/commit/e5f52986d5c14fcd3c1114e832ed2c62428d56ce))

## [2.18.2](https://github.com/Sawtaytoes/image-viewer/compare/v2.18.1...v2.18.2) (2026-12-14)


### Bug Fixes

* retry Windows renames, apply the update restore once, and keep the queue when a save fails ([#72](https://github.com/Sawtaytoes/image-viewer/issues/72)) ([2f5fb05](https://github.com/Sawtaytoes/image-viewer/commit/2f5fb05e01eaffda8e5d484f4867e2f35c65aa94))

## [2.18.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.18.0...v2.18.1) (2026-12-14)


### Bug Fixes

* write saved queue and update restore files atomically ([#71](https://github.com/Sawtaytoes/image-viewer/issues/71)) ([a971702](https://github.com/Sawtaytoes/image-viewer/commit/a971702c2755085d2268f6f0e9a4c1cb0ab180e6))

# [2.18.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.17.4...v2.18.0) (2026-12-14)


### Features

* **update:** add Restart to update button with one-shot queue restore ([#70](https://github.com/Sawtaytoes/image-viewer/issues/70)) ([6e26306](https://github.com/Sawtaytoes/image-viewer/commit/6e263064ae426f7c365b7a8e395bf5969fae9485))

## [2.17.4](https://github.com/Sawtaytoes/image-viewer/compare/v2.17.3...v2.17.4) (2026-12-08)


### Bug Fixes

* **deps:** move the installer makers' glob 7 to glob 14.0.7 (GHSA-c6wh-w8c3-cv3g) ([#68](https://github.com/Sawtaytoes/image-viewer/issues/68)) ([d1575c8](https://github.com/Sawtaytoes/image-viewer/commit/d1575c82288a2b8e35d30dd3be5a90e263ca4e1f))

## [2.17.3](https://github.com/Sawtaytoes/image-viewer/compare/v2.17.2...v2.17.3) (2026-12-05)


### Bug Fixes

* stop background folder polling from starving image reads ([#67](https://github.com/Sawtaytoes/image-viewer/issues/67)) ([2e859b5](https://github.com/Sawtaytoes/image-viewer/commit/2e859b56c8901a28210e048170862a0624dee4a5))

## [2.17.2](https://github.com/Sawtaytoes/image-viewer/compare/v2.17.1...v2.17.2) (2026-12-03)


### Bug Fixes

* **deps:** patch security advisories and preserve archive compatibility ([#65](https://github.com/Sawtaytoes/image-viewer/issues/65)) ([dbf4079](https://github.com/Sawtaytoes/image-viewer/commit/dbf40793ded50855f0967345d4674e7849ca66ad))

## [2.17.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.17.0...v2.17.1) (2026-11-29)


### Bug Fixes

* make the Windows self-update check retry a busy index and target only the newest release ([#62](https://github.com/Sawtaytoes/image-viewer/issues/62)) ([58ef2bb](https://github.com/Sawtaytoes/image-viewer/commit/58ef2bb5a929d759a43b36d7b564502886c5a89f)), closes [#61](https://github.com/Sawtaytoes/image-viewer/issues/61)

# [2.17.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.16.0...v2.17.0) (2026-11-29)


### Features

* update the app itself from new GitHub releases on Windows ([#61](https://github.com/Sawtaytoes/image-viewer/issues/61)) ([1790ff5](https://github.com/Sawtaytoes/image-viewer/commit/1790ff515de2a40f106e883e7d333239e9ccc8b5))

# [2.16.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.15.2...v2.16.0) (2026-11-15)


### Features

* update open folders automatically and mark new entries ([#60](https://github.com/Sawtaytoes/image-viewer/issues/60)) ([5b15f84](https://github.com/Sawtaytoes/image-viewer/commit/5b15f84201c84f69b10ab2f407ae13c52be60548))

## [2.15.2](https://github.com/Sawtaytoes/image-viewer/compare/v2.15.1...v2.15.2) (2026-11-15)


### Bug Fixes

* **a11y:** make every tap surface a real button, and return the lint rules to the preset ([#59](https://github.com/Sawtaytoes/image-viewer/issues/59)) ([1415c2d](https://github.com/Sawtaytoes/image-viewer/commit/1415c2d32265c7400139df6e94cac67a867e9f9f))

## [2.15.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.15.0...v2.15.1) (2026-11-13)


### Performance Improvements

* decode HEIC in a utility process, and type-check main and preload ([#56](https://github.com/Sawtaytoes/image-viewer/issues/56)) ([d3111c0](https://github.com/Sawtaytoes/image-viewer/commit/d3111c064e19ec8445124b4b27fbdca1baecc83e))

# [2.15.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.14.1...v2.15.0) (2026-11-13)


### Features

* show what a delete removes, with progress and a Stop button ([#55](https://github.com/Sawtaytoes/image-viewer/issues/55)) ([b4540c1](https://github.com/Sawtaytoes/image-viewer/commit/b4540c13b1ccf4f787e7b361f893e4ceebd91f3f))

## [2.14.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.14.0...v2.14.1) (2026-10-23)


### Bug Fixes

* name the installed app "Image Viewer", not "Image-Viewer" ([#53](https://github.com/Sawtaytoes/image-viewer/issues/53)) ([091afec](https://github.com/Sawtaytoes/image-viewer/commit/091afecc17979b3fa165d3fb78bf87bccbc13e88))

# [2.14.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.13.0...v2.14.0) (2026-10-17)


### Features

* give the app its own icon, the red photo stack ([#52](https://github.com/Sawtaytoes/image-viewer/issues/52)) ([a819b7c](https://github.com/Sawtaytoes/image-viewer/commit/a819b7cca462fab956013ec0f950281af71e2717))

# [2.13.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.12.3...v2.13.0) (2026-10-15)


### Features

* publish Linux and macOS builds ([#51](https://github.com/Sawtaytoes/image-viewer/issues/51)) ([d3886a6](https://github.com/Sawtaytoes/image-viewer/commit/d3886a62862ed1d95ff7a5b174ddce0ef8f47f52))

## [2.12.3](https://github.com/Sawtaytoes/image-viewer/compare/v2.12.2...v2.12.3) (2026-10-05)


### Bug Fixes

* keep the gallery grid's last column inside the list; adopt playwright-config 2.1.0 ([#49](https://github.com/Sawtaytoes/image-viewer/issues/49)) ([b079ce7](https://github.com/Sawtaytoes/image-viewer/commit/b079ce71f14f78a66dc04e0a2724081d3e4f3246))

## [2.12.2](https://github.com/Sawtaytoes/image-viewer/compare/v2.12.1...v2.12.2) (2026-10-04)


### Bug Fixes

* **deps:** remediate dependency vulnerabilities ([#47](https://github.com/Sawtaytoes/image-viewer/issues/47)) ([400414a](https://github.com/Sawtaytoes/image-viewer/commit/400414ad6c3dec32e1b3eb3940f9be6663d38bc2))

## [2.12.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.12.0...v2.12.1) (2026-09-28)


### Bug Fixes

* show hover styles on a Surface with a mouse or pen ([#45](https://github.com/Sawtaytoes/image-viewer/issues/45)) ([a4105a8](https://github.com/Sawtaytoes/image-viewer/commit/a4105a8673736ec011f4f4f1742424b031835e50))

# [2.12.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.11.4...v2.12.0) (2026-09-28)


### Features

* a saved queue keeps every gallery's page and the open columns ([#44](https://github.com/Sawtaytoes/image-viewer/issues/44)) ([c84ddc0](https://github.com/Sawtaytoes/image-viewer/commit/c84ddc0f93c7882a110b8a7172d7113cd1cbb96a))

## [2.11.4](https://github.com/Sawtaytoes/image-viewer/compare/v2.11.3...v2.11.4) (2026-09-28)


### Bug Fixes

* open the column menu scrolled to the column's own folder ([#43](https://github.com/Sawtaytoes/image-viewer/issues/43)) ([a46bc5c](https://github.com/Sawtaytoes/image-viewer/commit/a46bc5c27c4c4e3ec612459099bab0f8088c6407))

## [2.11.3](https://github.com/Sawtaytoes/image-viewer/compare/v2.11.2...v2.11.3) (2026-09-28)


### Bug Fixes

* scroll only the queue tabs, and reveal the viewer bar by touch ([#42](https://github.com/Sawtaytoes/image-viewer/issues/42)) ([dd4b650](https://github.com/Sawtaytoes/image-viewer/commit/dd4b6504f4f33fd1a0c613b74092b0cbcb981e0c))

## [2.11.2](https://github.com/Sawtaytoes/image-viewer/compare/v2.11.1...v2.11.2) (2026-09-28)


### Bug Fixes

* refresh an open gallery when its folder changes on disk ([#41](https://github.com/Sawtaytoes/image-viewer/issues/41)) ([0ce97b3](https://github.com/Sawtaytoes/image-viewer/commit/0ce97b31387011d10dab908a446ed43f094bc0d3))

## [2.11.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.11.0...v2.11.1) (2026-09-19)


### Bug Fixes

* target held folders for delete ([cc80552](https://github.com/Sawtaytoes/image-viewer/commit/cc8055211b6e5d995770e224d320505ef89aabd4))

# [2.11.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.10.1...v2.11.0) (2026-09-08)


### Features

* show version from the app title ([#35](https://github.com/Sawtaytoes/image-viewer/issues/35)) ([cd56c33](https://github.com/Sawtaytoes/image-viewer/commit/cd56c33351f6d1bf1c85bf5018204d5a91b7e57c))

## [2.10.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.10.0...v2.10.1) (2026-08-24)


### Bug Fixes

* the display name is Image Viewer, no hyphen ([#30](https://github.com/Sawtaytoes/image-viewer/issues/30)) ([0874b7d](https://github.com/Sawtaytoes/image-viewer/commit/0874b7dbf94a44a456cfd6c1474bf48605dac510))

# [2.10.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.9.0...v2.10.0) (2026-08-19)


### Features

* route with react-router, history chosen per origin ([#28](https://github.com/Sawtaytoes/image-viewer/issues/28)) ([6951bcc](https://github.com/Sawtaytoes/image-viewer/commit/6951bcc01f62c53bc5a406b213be94480c0fcb24)), closes [#2](https://github.com/Sawtaytoes/image-viewer/issues/2)

# [2.9.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.8.2...v2.9.0) (2026-08-11)


### Bug Fixes

* restore the breadcrumb ancestor link affordance ([#24](https://github.com/Sawtaytoes/image-viewer/issues/24)) ([e583eea](https://github.com/Sawtaytoes/image-viewer/commit/e583eea0ae4b917752c75ff35ac0d8a7eb60ff06)), closes [#11](https://github.com/Sawtaytoes/image-viewer/issues/11)


### Features

* restore advancing image-load progress via streamed reads ([#25](https://github.com/Sawtaytoes/image-viewer/issues/25)) ([925c323](https://github.com/Sawtaytoes/image-viewer/commit/925c3230a7396a4e26d921b2e4209b0a35e49623))

## [2.8.2](https://github.com/Sawtaytoes/image-viewer/compare/v2.8.1...v2.8.2) (2026-08-11)


### Bug Fixes

* action creators stringify to their action type — the .prototype hack never did ([#22](https://github.com/Sawtaytoes/image-viewer/issues/22)) ([85bbac1](https://github.com/Sawtaytoes/image-viewer/commit/85bbac135ae23c6b032d901d5d92257099e7f7ce))

## [2.8.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.8.0...v2.8.1) (2026-08-08)


### Bug Fixes

* Escape exits fullscreen before clearing viewer columns ([#17](https://github.com/Sawtaytoes/image-viewer/issues/17)) ([836e46c](https://github.com/Sawtaytoes/image-viewer/commit/836e46ce037a7b92b136b01731685c9cbfb3baff))

# [2.8.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.7.0...v2.8.0) (2026-08-05)


### Features

* replace native sort Select with a non-native Listbox ([#14](https://github.com/Sawtaytoes/image-viewer/issues/14)) ([9925194](https://github.com/Sawtaytoes/image-viewer/commit/99251949321aadff131ab55a4fdf9bd1f2427616))
* sync the browser harness queue across tabs ([#16](https://github.com/Sawtaytoes/image-viewer/issues/16)) ([be2a831](https://github.com/Sawtaytoes/image-viewer/commit/be2a8310b5018ab7a9dfa9896f1e185c575bb0d9))
* use Dank Mono as the mono from the machine's installed copy ([#10](https://github.com/Sawtaytoes/image-viewer/issues/10)) ([fe2bdee](https://github.com/Sawtaytoes/image-viewer/commit/fe2bdee204233b1d579dd1391e5c31dae8263437))

# [2.7.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.6.3...v2.7.0) (2026-08-05)


### Bug Fixes

* viewer UI, navigation, and queue fixes ([#11](https://github.com/Sawtaytoes/image-viewer/issues/11)) ([095c08b](https://github.com/Sawtaytoes/image-viewer/commit/095c08bb08ca4ff0c9e8165186bbb296e8e3e44a))


### Features

* run the renderer in a plain browser (dev:browser) ([#12](https://github.com/Sawtaytoes/image-viewer/issues/12)) ([338bd6b](https://github.com/Sawtaytoes/image-viewer/commit/338bd6b64f953447f9ab9d95536104ec0113e08c))

## [2.6.3](https://github.com/Sawtaytoes/image-viewer/compare/v2.6.2...v2.6.3) (2026-08-05)


### Bug Fixes

* fullscreen single top bar, dev-server preamble, and Vite 8 toolchain ([#6](https://github.com/Sawtaytoes/image-viewer/issues/6)) ([64f8b0b](https://github.com/Sawtaytoes/image-viewer/commit/64f8b0b296109282bad1ec36af221a08fb15c82b))

## [2.6.2](https://github.com/Sawtaytoes/image-viewer/compare/v2.6.1...v2.6.2) (2026-08-04)


### Bug Fixes

* adopt @charcuterie/ui@2.2.0 neutral-default switcher; drop the !important hover hack ([#9](https://github.com/Sawtaytoes/image-viewer/issues/9)) ([f6505f8](https://github.com/Sawtaytoes/image-viewer/commit/f6505f8af04078bfa2ccecfa28522793422fb5f1))

## [2.6.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.6.0...v2.6.1) (2026-08-04)


### Bug Fixes

* colour-scheme button hover + focus visible in the title bar ([#8](https://github.com/Sawtaytoes/image-viewer/issues/8)) ([49b67ce](https://github.com/Sawtaytoes/image-viewer/commit/49b67ce306efcb807c73126ded7343e6a51ccd65))

# [2.6.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.5.0...v2.6.0) (2026-08-03)


### Features

* follow the OS colour scheme via an Electron nativeTheme resolver ([#5](https://github.com/Sawtaytoes/image-viewer/issues/5)) ([29d2b97](https://github.com/Sawtaytoes/image-viewer/commit/29d2b97973a79ec790f568eb5acca98d7b75c394))

# [2.5.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.4.0...v2.5.0) (2026-08-03)


### Features

* M6c — renderer to TypeScript + Tailwind, consuming @charcuterie/ui ([#4](https://github.com/Sawtaytoes/image-viewer/issues/4)) ([a288c86](https://github.com/Sawtaytoes/image-viewer/commit/a288c869e61bea043dd374c2cc28a5c46acf0869))

# [2.4.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.3.0...v2.4.0) (2026-07-23)


### Features

* fullscreen toggle button in the title bar ([7dea583](https://github.com/Sawtaytoes/image-viewer/commit/7dea583089a9ac6b63131bfcac10cb985441cd7e))

# [2.3.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.2.1...v2.3.0) (2026-07-15)


### Features

* custom title bar with queue save/load and recursive folder search ([#3](https://github.com/Sawtaytoes/image-viewer/issues/3)) ([0cb1e71](https://github.com/Sawtaytoes/image-viewer/commit/0cb1e7169f14ac3a2a5436f680b55b3213d2b259))

## [2.2.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.2.0...v2.2.1) (2026-07-13)


### Bug Fixes

* remove hardcoded 0.75 zoom that shrank UI in packaged app ([#2](https://github.com/Sawtaytoes/image-viewer/issues/2)) ([bcc0639](https://github.com/Sawtaytoes/image-viewer/commit/bcc0639aee2d80d6e8cabe1ddd1f64331b27801f))

# [2.2.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.1.1...v2.2.0) (2026-07-12)


### Bug Fixes

* brighter selection blue, visible menu X icons, and fill target monitor ([b8d84ae](https://github.com/Sawtaytoes/image-viewer/commit/b8d84aecec3b7a3a36d144cd56ff1997224774b9)), closes [#2a6f97](https://github.com/Sawtaytoes/image-viewer/issues/2a6f97) [#3d9be0](https://github.com/Sawtaytoes/image-viewer/issues/3d9be0)


### Features

* cross-window open-folder dedupe + fix identify overlay on mixed-DPI displays ([41101f3](https://github.com/Sawtaytoes/image-viewer/commit/41101f3042bf55e9fdb276264b54033db2bc1912))
* spawn viewer windows on other displays with a shared queue ([e0906d8](https://github.com/Sawtaytoes/image-viewer/commit/e0906d8478cf4d5c66060346f257085d22ece23a))

## [2.1.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.1.0...v2.1.1) (2026-07-04)


### Bug Fixes

* **release:** build Windows installers as a workflow step so releases get assets ([b924151](https://github.com/Sawtaytoes/image-viewer/commit/b92415125fadf5ad9e6c9482ab2e87c792745b15))

# [2.1.0](https://github.com/Sawtaytoes/image-viewer/compare/v2.0.2...v2.1.0) (2026-06-30)


### Bug Fixes

* **build:** emit one-word ImageViewer folder and executable names ([a37af79](https://github.com/Sawtaytoes/image-viewer/commit/a37af793c9275acec9a6a88f300027cd1c8bd535))
* **fileBrowser:** apply Source Sans Pro to sort toggle ([24ad223](https://github.com/Sawtaytoes/image-viewer/commit/24ad2238d172579282899dc97320590626b3869a))
* **viewer:** clear stuck nav-edge hover on window blur ([aaceaa2](https://github.com/Sawtaytoes/image-viewer/commit/aaceaa25819761a94415c6372860f67156c54046))


### Features

* **fileBrowser:** lazy folder thumbnails via in-view findFirstImage ([82290fb](https://github.com/Sawtaytoes/image-viewer/commit/82290fbe51ef59d10de27f9106616e8e66d2103d))
* **fileBrowser:** per-folder image-count badge ([81b553c](https://github.com/Sawtaytoes/image-viewer/commit/81b553caefc8312751f61ba47b653bbc7dc9ecc6))
* **fileBrowser:** show a loading spinner while a folder lists ([bb233ff](https://github.com/Sawtaytoes/image-viewer/commit/bb233ff866b111ede616a8c355dace7764cd4c03))
* **images:** HEIC/HEIF support via main-process JPEG transcode ([17a265f](https://github.com/Sawtaytoes/image-viewer/commit/17a265ff6a8709ab5190bf49613bfd9543a6eedd))
* **imageViewer:** delete the current image with [Delete] + confirmation ([1a6c27d](https://github.com/Sawtaytoes/image-viewer/commit/1a6c27d46a6c1cab43258ab2861cd68499349968))
* **imageViewer:** queue/gallery refinements + wheel nav (WIP) ([77a4e69](https://github.com/Sawtaytoes/image-viewer/commit/77a4e69ac1a542791e4a6384c67f80b777b6210a))
* **viewer:** cross-window resume-where-I-left-off per folder ([c840dde](https://github.com/Sawtaytoes/image-viewer/commit/c840dde1fec47a23c06aff9fd67c8e4774de9706))
* **viewer:** delete folders not images; auto-load next on empty ([b38e8f1](https://github.com/Sawtaytoes/image-viewer/commit/b38e8f18ddfcf1afa71e84b13c3388e7b056a6d5))
* **viewer:** pre-select and scroll to the next image on gallery open ([8b2e1ee](https://github.com/Sawtaytoes/image-viewer/commit/8b2e1ee3a3c4cffa1001b9e4760b120865a6f72f))
* **viewer:** resume position on every folder-open; auto-fill new columns ([19dbf38](https://github.com/Sawtaytoes/image-viewer/commit/19dbf382ad38ec18a6b3df9854915994fde9ca04))
* **viewer:** scale up the per-column menu; make folder-delete deliberate ([4c519da](https://github.com/Sawtaytoes/image-viewer/commit/4c519daf0dba6ca918eb4dc9d4d43957146cf83f))


### Reverts

* **viewer:** drop next-image gallery pre-select and scroll ([a02425e](https://github.com/Sawtaytoes/image-viewer/commit/a02425e225e8106d6434216b9bdd879d6d4da322))

## [2.0.2](https://github.com/Sawtaytoes/image-viewer/compare/v2.0.1...v2.0.2) (2026-06-19)


### Bug Fixes

* **fileBrowser:** restore instant folder listing by deferring mtime stats ([7e0f64a](https://github.com/Sawtaytoes/image-viewer/commit/7e0f64aeca2e71669e6ad5782b6b8f28a70cd3bb))

## [2.0.1](https://github.com/Sawtaytoes/image-viewer/compare/v2.0.0...v2.0.1) (2026-06-04)


### Bug Fixes

* **imageViewer:** suppress chrome reveal after a pane overlay closes ([d40e0f0](https://github.com/Sawtaytoes/image-viewer/commit/d40e0f07ae08dbdc4dcc039ab34d99413722aa89))

# [2.0.0](https://github.com/Sawtaytoes/image-viewer/compare/v1.1.0...v2.0.0) (2026-06-04)


* feat(settings)!: remember sort order per folder ([2ff84e3](https://github.com/Sawtaytoes/image-viewer/commit/2ff84e3abc8d3b06c3af85b312f3d8bd5ae0ab7c))


### Bug Fixes

* **imageLoader:** don't cancel in-flight downloads when a tile hides ([db704ab](https://github.com/Sawtaytoes/image-viewer/commit/db704ab77019116487b63ff12c83f908738f8705))
* **imageViewer:** don't reveal chrome when closing a pane's gallery ([2e9c9f0](https://github.com/Sawtaytoes/image-viewer/commit/2e9c9f0f0528e34c96ec0581c1b3df4676e3937a))
* **imageViewer:** stop fast double-tap from selecting the fullscreen image ([8e14f7a](https://github.com/Sawtaytoes/image-viewer/commit/8e14f7abcedce2adbbf8131a44f014d2f6042753))


### Features

* **workspace:** add a Clear queue button to the folder tab strip ([fcc6609](https://github.com/Sawtaytoes/image-viewer/commit/fcc6609691122c2c3dcbe81c1505a5fab25bb628))


### Performance Improvements

* **imageViewer:** keep gallery thumbnails a fixed size across panes ([8d2cc6b](https://github.com/Sawtaytoes/image-viewer/commit/8d2cc6b5d4d52d526b29620617c6bcbee79d52d9))


### BREAKING CHANGES

* the global `imageViewer.sortOrder` localStorage key is
replaced by a per-folder `imageViewer.sortOrdersByFolder` map. A previously
saved global sort preference is not migrated; folders start from the Name
default until re-toggled.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>

# [1.1.0](https://github.com/Sawtaytoes/image-viewer/compare/v1.0.0...v1.1.0) (2026-06-04)


### Bug Fixes

* **fileBrowser:** keep image cache across the sort toggle ([8262d5d](https://github.com/Sawtaytoes/image-viewer/commit/8262d5dbb7571967b0540bdaed7668da6650bc1a))
* **imageViewer:** no stray edge-hover on image open; unselectable column menu ([53589ab](https://github.com/Sawtaytoes/image-viewer/commit/53589ab6ca3f42a1d0f08c50bb0e18ff27c29799))


### Features

* **imageLoader:** refcount cached blobs so they evict on last release ([a1abb5c](https://github.com/Sawtaytoes/image-viewer/commit/a1abb5c8bd432edb7a4d3f1332111863b7ef9d0c))
* **imageViewer:** date-modified sort + Explorer-style grouping, plus edge fixes ([44c7fb4](https://github.com/Sawtaytoes/image-viewer/commit/44c7fb4249d5f5f3c070139f47f0a4b2ddff0597))
* **imageViewer:** open first folder on "Open N folders"; drop active outline; fixes ([8df853f](https://github.com/Sawtaytoes/image-viewer/commit/8df853f142f3ed9c877c5f054849d3b2afcc1867))
* **imageViewer:** side-by-side columns viewer with touch-summoned chrome ([adb2412](https://github.com/Sawtaytoes/image-viewer/commit/adb2412092efc8d12e51b22d2a1311969d0dab8f))
* **workspace:** folder queue via long-press multi-select + tab strip ([6a50744](https://github.com/Sawtaytoes/image-viewer/commit/6a50744c2b798ecfc79f9fc66588949d24d5ee51))

# 1.0.0 (2026-06-03)


### Bug Fixes

* **images:** read bytes via preload instead of safe-file-protocol ([8ed8831](https://github.com/Sawtaytoes/image-viewer/commit/8ed8831dc381863e26e0854e470b0170009541e3))
* **viewer:** fit images from intrinsic size to stop aspect-ratio drift ([9b8fb10](https://github.com/Sawtaytoes/image-viewer/commit/9b8fb105b205d7bddb9d95e44e5da389e42358be))


### Features

* configurable default start directory via IMAGE_VIEWER_DEFAULT_DIRECTORY ([1fd0d13](https://github.com/Sawtaytoes/image-viewer/commit/1fd0d1315699583817cad896f98070dd37f69678))
* **toolkit:** animate confirmation modal + add button interaction states ([9375a20](https://github.com/Sawtaytoes/image-viewer/commit/9375a209c8fcab83d9475da4499b10f35c8042f9))
