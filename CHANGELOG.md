# Changelog

## [0.14.1](https://github.com/hesedcasa/conni/compare/v0.14.0...v0.14.1) (2026-12-23)


### 🛠️ Fixes

* **e2e:** move fixture helpers to v2 API after v1 REST removal ([#207](https://github.com/hesedcasa/conni/issues/207)) ([d71ef5e](https://github.com/hesedcasa/conni/commit/d71ef5efa076713e1c4a4b2dbbacd65b9fa4f4b8))

## [0.14.0](https://github.com/hesedcasa/conni/compare/v0.13.0...v0.14.0) (2026-10-18)


### 🎉 Features

* **content:** read comment text from a file instead of argv ([#163](https://github.com/hesedcasa/conni/issues/163)) ([9e5846d](https://github.com/hesedcasa/conni/commit/9e5846d05c9256740528b39672e1c4200bdda294))


### 🛠️ Fixes

* **cli:** pin missing-profile exit code in BaseCommand.catch() ([#166](https://github.com/hesedcasa/conni/issues/166)) ([a2fb146](https://github.com/hesedcasa/conni/commit/a2fb146f056fbab6f8dd5503ee01a7d40e2afaed))

## [0.13.0](https://github.com/hesedcasa/conni/compare/v0.12.0...v0.13.0) (2026-10-13)


### 🎉 Features

* **conni:** fetch footer-comment replies recursively in comment-list ([#160](https://github.com/hesedcasa/conni/issues/160)) ([3490d18](https://github.com/hesedcasa/conni/commit/3490d18e95abf8292b8e7a4cd392ecd03923f672))

## [0.12.0](https://github.com/hesedcasa/conni/compare/v0.11.3...v0.12.0) (2026-10-13)


### 🎉 Features

* **content:** add comment-list command for page footer comments ([#157](https://github.com/hesedcasa/conni/issues/157)) ([2d89ea6](https://github.com/hesedcasa/conni/commit/2d89ea64dcbc9f54cd5247060a6b812b7ea446de))

## [0.11.3](https://github.com/hesedcasa/conni/compare/v0.11.2...v0.11.3) (2026-10-05)


### 🛠️ Fixes

* **ci:** bring the e2e workflow and script in line with the other plugins ([#150](https://github.com/hesedcasa/conni/issues/150)) ([028de54](https://github.com/hesedcasa/conni/commit/028de544bb4ad8e573361a2c667454c1ec42ffc5))
* **ci:** keep install-time edits and the client secret away from credentials ([#147](https://github.com/hesedcasa/conni/issues/147)) ([e64db8e](https://github.com/hesedcasa/conni/commit/e64db8e58c7b76f05a011e305da703b97b13bd88))

## [0.11.2](https://github.com/hesedcasa/conni/compare/v0.11.1...v0.11.2) (2026-09-15)


### 🛠️ Fixes

* restore error detail and comment reads after confluence.js 3.x migration ([#133](https://github.com/hesedcasa/conni/issues/133)) ([8ba7bb5](https://github.com/hesedcasa/conni/commit/8ba7bb5f80b58c354eee8e06f411542cf4cef032))

## [0.11.1](https://github.com/hesedcasa/conni/compare/v0.11.0...v0.11.1) (2026-09-03)


### 🛠️ Fixes

* surface real Confluence API errors and fix attachment download path ([#122](https://github.com/hesedcasa/conni/issues/122)) ([10e2e19](https://github.com/hesedcasa/conni/commit/10e2e1997773c35d2e32d13ea2080824b81cfc05))


### 📄 Documentation

* update CLAUDE.md for plugin-lib architecture ([cef9b71](https://github.com/hesedcasa/conni/commit/cef9b710d341c4d846e688b074109e051fafc79b))

## [0.11.0](https://github.com/hesedcasa/conni/compare/v0.10.1...v0.11.0) (2026-08-18)


### 🎉 Features

* add commands to add, list, and remove content labels ([#111](https://github.com/hesedcasa/conni/issues/111)) ([336cc57](https://github.com/hesedcasa/conni/commit/336cc57cc9e7a12fbde0416f3b4ebbcbb61371c7))

## [0.10.1](https://github.com/hesedcasa/conni/compare/v0.10.0...v0.10.1) (2026-08-12)


### 🛠️ Fixes

* preserve single newlines as line breaks in markdown to ADF conversion ([#105](https://github.com/hesedcasa/conni/issues/105)) ([89ebff0](https://github.com/hesedcasa/conni/commit/89ebff0f292ebdde3d2334d75a4803cb93f2da37))

## [0.10.0](https://github.com/hesedcasa/conni/compare/v0.9.3...v0.10.0) (2026-07-30)


### 🎉 Features

* add HTTP/HTTPS proxy support for Confluence API client ([#99](https://github.com/hesedcasa/conni/issues/99)) ([9c783da](https://github.com/hesedcasa/conni/commit/9c783da56f60b165399f2be40fd57eae2291e82b))

## [0.9.3](https://github.com/hesedcasa/conni/compare/v0.9.2...v0.9.3) (2026-06-26)


### ♻️ Chores

* rename get commands to index and update topic descriptions ([#88](https://github.com/hesedcasa/conni/issues/88)) ([e906996](https://github.com/hesedcasa/conni/commit/e906996e16c36e815c83e9e4a9f9144ce7a845f4))

## [0.9.2](https://github.com/hesedcasa/conni/compare/v0.9.1...v0.9.2) (2026-06-25)


### ♻️ Chores

* introduce BaseCommand to centralize run() return and JSON ([#86](https://github.com/hesedcasa/conni/issues/86)) ([15a070d](https://github.com/hesedcasa/conni/commit/15a070dbfe946a281ebd757af5cc5d2b8fa73fc1))

## [0.9.1](https://github.com/hesedcasa/conni/compare/v0.9.0...v0.9.1) (2026-06-15)


### 🛠️ Fixes

* pass conni-config.json filename to createProfileManager in all commands ([c54af41](https://github.com/hesedcasa/conni/commit/c54af415730fc3ad06199ebceb97982c05242665))

## [0.9.0](https://github.com/hesedcasa/conni/compare/v0.8.0...v0.9.0) (2026-06-04)


### 🎉 Features

* upgrade @hesed/plugin-lib to 0.9.0 and pass configFile to auth commands ([f7d3e7f](https://github.com/hesedcasa/conni/commit/f7d3e7f6cc3f73e4b0fe6eb63abd94f1cceb329b))

## [0.8.0](https://github.com/hesedcasa/conni/compare/v0.7.2...v0.8.0) (2026-05-27)


### 🎉 Features

* add auth delete command ([#67](https://github.com/hesedcasa/conni/issues/67)) ([775a4e0](https://github.com/hesedcasa/conni/commit/775a4e07081ddbecf0d21fcdd2e37b3d7deaa457))


### ♻️ Chores

* migrate auth commands and format to @hesed/plugin-lib ([#66](https://github.com/hesedcasa/conni/issues/66)) ([89e5841](https://github.com/hesedcasa/conni/commit/89e5841a5504b76ebb7635d1f8c7c03be43d87c7))

## [0.7.2](https://github.com/hesedcasa/conni/compare/v0.7.1...v0.7.2) (2026-05-14)


### 🛠️ Fixes

* use outputJSON instead of writeJSON to ensure parent directories exist ([#59](https://github.com/hesedcasa/conni/issues/59)) ([41fa41e](https://github.com/hesedcasa/conni/commit/41fa41e6cee9d4bb8d88d6f19c81c0387f2740ff))

## [0.7.1](https://github.com/hesedcasa/conni/compare/v0.7.0...v0.7.1) (2026-05-10)


### 🛠️ Fixes

* improve auth commands validation and config handling ([#53](https://github.com/hesedcasa/conni/issues/53)) ([17a2e70](https://github.com/hesedcasa/conni/commit/17a2e7059d31fc83a07f9a3074d939f62386f0ef))
* improve auth commands validation and config handling ([#55](https://github.com/hesedcasa/conni/issues/55)) ([f62f2d0](https://github.com/hesedcasa/conni/commit/f62f2d08ef48dfd4f72cd40558dbdf483b7dab86))

## [0.7.0](https://github.com/hesedcasa/conni/compare/v0.6.1...v0.7.0) (2026-05-10)


### 🎉 Features

* support OAuth2 access token authentication ([#51](https://github.com/hesedcasa/conni/issues/51)) ([2441f67](https://github.com/hesedcasa/conni/commit/2441f6795fb418df48928be6ce2a23794b34857c))

## [0.6.1](https://github.com/hesedcasa/conni/compare/v0.6.0...v0.6.1) (2026-05-10)


### 🛠️ Fixes

* apply --full-width flag in content update command ([#49](https://github.com/hesedcasa/conni/issues/49)) ([55c50e1](https://github.com/hesedcasa/conni/commit/55c50e1b1826eb9661203af2f6523c0dc2767ac4))

## [0.6.0](https://github.com/hesedcasa/conni/compare/v0.5.0...v0.6.0) (2026-05-09)


### 🎉 Features

* add multi-profile authentication support ([#47](https://github.com/hesedcasa/conni/issues/47)) ([bccf088](https://github.com/hesedcasa/conni/commit/bccf088ce55bb9d4219745a093e600a0be07eb5c))

## [0.5.0](https://github.com/hesedcasa/conni/compare/v0.4.0...v0.5.0) (2026-05-09)


### 🎉 Features

* add full-width, storage representation, and [@file](https://github.com/file) syntax to content create ([#45](https://github.com/hesedcasa/conni/issues/45)) ([585cd29](https://github.com/hesedcasa/conni/commit/585cd2983aa508ea3e30bbdf7ed58a42e30777e6))

## [0.4.0](https://github.com/hesedcasa/conni/compare/v0.3.1...v0.4.0) (2026-04-07)


### 🎉 Features

* add --attach flag for inline media upload on page create ([#27](https://github.com/hesedcasa/conni/issues/27)) ([ec3e3b3](https://github.com/hesedcasa/conni/commit/ec3e3b31ffaeb30ce07b8203de4dba38e049502c))

## [0.3.1](https://github.com/hesedcasa/conni/compare/v0.3.0...v0.3.1) (2026-04-07)


### 📄 Documentation

* update README with optional auth flags and platform info ([#25](https://github.com/hesedcasa/conni/issues/25)) ([4c744f4](https://github.com/hesedcasa/conni/commit/4c744f4d8db75fe7b247e3a6040fb2d7e415c94f))

## [0.3.0](https://github.com/hesedcasa/conni/compare/v0.2.1...v0.3.0) (2026-04-06)


### 🎉 Features

* add parentId example and fix ancestors field in create command ([#23](https://github.com/hesedcasa/conni/issues/23)) ([6042f3a](https://github.com/hesedcasa/conni/commit/6042f3a7587040b00ce000303a51a5ffab783b2f))

## [0.2.1](https://github.com/hesedcasa/conni/compare/v0.2.0...v0.2.1) (2026-03-04)


### 🛠️ Fixes

* remove unused oclif plugin ([69dbf6d](https://github.com/hesedcasa/conni/commit/69dbf6d55a639c6f81a2dff715913e54d8cd1541))

## [0.2.0](https://github.com/hesedcasa/conni/compare/v0.1.0...v0.2.0) (2026-03-02)


### 🎉 Features

* initial commit ([195f896](https://github.com/hesedcasa/conni/commit/195f8961c2885d4141f72cad94ae9dea9b44db77))


### 📄 Documentation

* update CLAUDE.md and add Apache LICENSE ([#2](https://github.com/hesedcasa/conni/issues/2)) ([b261483](https://github.com/hesedcasa/conni/commit/b261483da95b858a4068f0a574ff7fa1e58de74d))

## Changelog


All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
