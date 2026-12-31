# Changelog

## [0.14.0](https://github.com/Garulf/gale/compare/gale-v0.13.0...gale-v0.14.0) (2026-12-31)


### Features

* **ui:** find fans faster and inspect sensor history from the dashboard ([#60](https://github.com/Garulf/gale/issues/60)) ([549cc25](https://github.com/Garulf/gale/commit/549cc25912201e299c04b5f63f3f1efb5aceb547))

## [0.13.0](https://github.com/Garulf/gale/compare/gale-v0.12.0...gale-v0.13.0) (2026-12-28)


### Features

* **cli:** add gale mcp, an MCP server for the daemon API ([#59](https://github.com/Garulf/gale/issues/59)) ([8bcf69f](https://github.com/Garulf/gale/commit/8bcf69f549cf2d4522adc491887175588370ec56))
* show the daemon's version in the UI instead of building it in ([8122dff](https://github.com/Garulf/gale/commit/8122dff6e4c4e1569b37f5ae857522c4ef2b031c))
* **ui:** design pass for contrast, phones, warnings and dashboard states ([0cf0542](https://github.com/Garulf/gale/commit/0cf05429e42f678321be3b14ad5c39cc900d9f28))
* **ui:** expand config.toml and compact the phone temperature cards ([80ece12](https://github.com/Garulf/gale/commit/80ece1295b9d2bc4918ba6cbde7862116933f2b7))
* **ui:** fit the graph to phones and point warnings at the broken curve ([e7d8123](https://github.com/Garulf/gale/commit/e7d8123d2d37d35723ffc890fab058f0da215d24))
* **ui:** keep curve editor labels and points readable at any width ([5f18b64](https://github.com/Garulf/gale/commit/5f18b6443de1627328e58bd55839941baac0b5ba))
* **ui:** make curves keyboard-reachable and separate profile deletion from switching ([ec34530](https://github.com/Garulf/gale/commit/ec345302b351dc77023063721172f76b3bd6de22))
* **ui:** show honest dashboard states and fit the cards to phones and wide screens ([7cc93a4](https://github.com/Garulf/gale/commit/7cc93a46b5bdc87173572c5ec0bd74ad6a8f2505))
* **ui:** wire ports by tapping on touch screens and quiet the overview ([ddd9e4c](https://github.com/Garulf/gale/commit/ddd9e4c868f26eef221ca76d42906ccdbf70612f))


### Bug Fixes

* **corsair:** iterate Commander Core temperature ports directly ([695e9d8](https://github.com/Garulf/gale/commit/695e9d822f390bf210b9c2b4a2ec0a6b0808b061))
* **corsair:** reread Commander Pro polls that come back out of phase ([75dfeb9](https://github.com/Garulf/gale/commit/75dfeb9357af7d61b066fe0288c830e98c536d3a))
* **corsair:** reread Commander Pro polls that come back out of phase ([f59203a](https://github.com/Garulf/gale/commit/f59203a2ddb6b01e015df4d623815e9ebb01c45d)), closes [#45](https://github.com/Garulf/gale/issues/45)
* get CI green again and stop baking the version into the UI bundle ([fbc1a97](https://github.com/Garulf/gale/commit/fbc1a97d529bbffe53f9b41ab422bee4e3d3274b))
* **hwmon:** take a fan back when its driver resets it to automatic ([fc9414e](https://github.com/Garulf/gale/commit/fc9414e96081b2d5102767528570dd9026f504f0))
* **hwmon:** take a fan back when its driver resets it to automatic ([8a35b6c](https://github.com/Garulf/gale/commit/8a35b6c823c76f99cb8b50eb98f163eb1b4d224b))
* **ui:** date readings by arrival and tell connecting apart from a lost daemon ([cb6fcbc](https://github.com/Garulf/gale/commit/cb6fcbc2eb2a5802ceb1da21573577503d58d3ad))
* **ui:** fit group strips into view along with the members ([f8221b2](https://github.com/Garulf/gale/commit/f8221b205b5ba9ac9e65f994bfbfe1e1b6d6faaa))
* **ui:** keep the selected path in view and make the graph usable from the keyboard ([ab15e7f](https://github.com/Garulf/gale/commit/ab15e7f0533127cd9c13788393551b61286a7936))
* **ui:** meet contrast targets in both themes and draw a visible focus ring ([a6962a4](https://github.com/Garulf/gale/commit/a6962a488d86421b630bc29261fd7412f710647b))
* **ui:** reveal the selected path after the inspector has finished opening ([1c1e9da](https://github.com/Garulf/gale/commit/1c1e9da1a5f89c7a934dc41602de016793f5ab5f))

## [0.12.0](https://github.com/Garulf/gale/compare/gale-v0.11.2...gale-v0.12.0) (2026-10-23)


### Features

* add a Nix flake with a package and NixOS module ([#51](https://github.com/Garulf/gale/issues/51)) ([4f89bdb](https://github.com/Garulf/gale/commit/4f89bdba4675550893e7b47884f7feacd0f5bc1a))
* **cpu:** name AMD package power cpu/amd/power on Linux ([1eaab4a](https://github.com/Garulf/gale/commit/1eaab4a53d19f4b0d07a78796af7c16e08a7779f))
* **hwmon:** report Windows ids for known chips so profiles work on both OSes ([ca06ff2](https://github.com/Garulf/gale/commit/ca06ff2b4ef19e339ad43cea4fc6fdf66d16acf5))
* **ui:** scale the layout with the window on large screens ([#49](https://github.com/Garulf/gale/issues/49)) ([e76259a](https://github.com/Garulf/gale/commit/e76259a1f03ef5b73d919f8b1a744def020b1924))


### Bug Fixes

* **hwmon:** match the kernel's ASUS EC labels and keep claims across id changes ([255becb](https://github.com/Garulf/gale/commit/255becbd1c12800c6550c66884ba29bcd427ec51))
* **linux:** keep the kernel Corsair hwmon chips out when the HID backend owns the device ([3c24d68](https://github.com/Garulf/gale/commit/3c24d68657dac6127187904c67a43589f8585495))

## [0.11.2](https://github.com/Garulf/gale/compare/gale-v0.11.1...gale-v0.11.2) (2026-09-10)


### Bug Fixes

* **ui:** keep group input/output strips fixed on the canvas ([2b02db5](https://github.com/Garulf/gale/commit/2b02db5514f423ea442cc406324edc768e55a0ee))

## [0.11.1](https://github.com/Garulf/gale/compare/gale-v0.11.0...gale-v0.11.1) (2026-09-10)


### Bug Fixes

* **gale-hw-asus-ec:** remove duplicate board table entries ([53f7e01](https://github.com/Garulf/gale/commit/53f7e01a6f72c9f53dddfb2eccaa8b20bde6c2a1))
* **gale-hw-cpu:** report a live clock on non-English Windows and non-PDH platforms ([5e0df41](https://github.com/Garulf/gale/commit/5e0df419779742f601970d97a30a998d0ffe68ea))
* surface previously silently-swallowed errors ([a15c8b3](https://github.com/Garulf/gale/commit/a15c8b3d7143ab9b55fb72bb5eb62552ec390945))

## [0.11.0](https://github.com/Garulf/gale/compare/gale-v0.10.0...gale-v0.11.0) (2026-09-09)


### Features

* **ui:** draw every curve chart on the observed axis and label hysteresis with the sensor unit ([fba205f](https://github.com/Garulf/gale/commit/fba205fc3d97e8b77532281b125de17d092d33fa))
* **ui:** fit the curve axis to observed values with nice ceilings ([a2a7d33](https://github.com/Garulf/gale/commit/a2a7d33b8b026462c7fc61b77d50e5b1be02c3ac))
* **ui:** fit the curve axis to the observed range ([0110770](https://github.com/Garulf/gale/commit/01107709ec0ed728412c658497ca348e01f56154))
* **ui:** take a fitted axis in the point curve editor and stop clamping typed x values ([2ac2a78](https://github.com/Garulf/gale/commit/2ac2a789878cfe16e7c4159e4bf68e52a6471ac3))


### Bug Fixes

* report a live cpu/clock on Windows ([#46](https://github.com/Garulf/gale/issues/46)) ([f824b62](https://github.com/Garulf/gale/commit/f824b621fba6324c4f677483b2993aaafd600de0))
* **ui:** finer axis ceilings, sticky axis growth and one unit table for curve charts ([7c534b9](https://github.com/Garulf/gale/commit/7c534b9458cabc2c744f7b318ee5df2704324725))

## [0.10.0](https://github.com/Garulf/gale/compare/gale-v0.9.0...gale-v0.10.0) (2026-09-07)


### Features

* **amdcpu:** report cpu package power from the energy msrs ([3811e1a](https://github.com/Garulf/gale/commit/3811e1ad82533e51476dcedd452dc20ed1b4fee4))
* **cpu:** read cpu usage, clock and package power ([e98ae7b](https://github.com/Garulf/gale/commit/e98ae7bf9342099e73118f1ae8b586c491be3730))
* **config:** declare group input and output ports ([bf730a0](https://github.com/Garulf/gale/commit/bf730a0))
* **ui:** round-trip declared group ports through the config ([c898af4](https://github.com/Garulf/gale/commit/c898af4))
* **ui:** project declared group ports as Inputs and Outputs nodes ([8c86065](https://github.com/Garulf/gale/commit/8c86065))
* **ui:** dock group Inputs and Outputs strips at the viewport edges ([8ed725f](https://github.com/Garulf/gale/commit/8ed725f))
* **ui:** list a group's effective ports in the node panel ([dc76c55](https://github.com/Garulf/gale/commit/dc76c55))
* **hw:** add a shared counter rate helper ([8fe1a64](https://github.com/Garulf/gale/commit/8fe1a64174bf019264b65958907bf6ca8e0dafe9))


### Bug Fixes

* **amdcpu:** reject a bogus energy unit instead of inflating watts ([a22d9c5](https://github.com/Garulf/gale/commit/a22d9c5b440e9de34abd29a02548a57d8b7cecf1))
* **cpu:** correct the jiffy total, rapl zone and processor count ([0b2af89](https://github.com/Garulf/gale/commit/0b2af8910ea7c4fa49eb0058ee9423401ee04c11))
* **ui:** keep declared group ports in step with membership ([77651cb](https://github.com/Garulf/gale/commit/77651cb))
* **ui:** validate a replaced boundary source and tidy the group port edges ([235d275](https://github.com/Garulf/gale/commit/235d275))
* **hw:** take the counter modulus and clamp implausible wattage ([20feedb](https://github.com/Garulf/gale/commit/20feedb142fd08c6fcbeb2479dbe892e6a600e52))

## [0.9.0](https://github.com/Garulf/gale/compare/gale-v0.8.0...gale-v0.9.0) (2026-09-07)


### Features

* **daemon:** warn when a virtual sensor mixes input kinds ([74a0348](https://github.com/Garulf/gale/commit/74a0348ed6f76440a749873017d2aabfe6e75f64))
* **dashboard:** metrics section for usage, clock, memory and power readings ([d47d96f](https://github.com/Garulf/gale/commit/d47d96fae580a7a7f29d9a83cfe71e9e90a91c45))
* **hw:** add percent, clock, memory, power and state sensor kinds ([48b9359](https://github.com/Garulf/gale/commit/48b93590e33a98b9d41fccaa9e43686d804966ca))
* **mqtt:** units and device classes for the new sensor kinds ([20f21fa](https://github.com/Garulf/gale/commit/20f21fa3118c8c626a9f23ec5797e3de2ba2a4d2))
* **nvidia:** expose utilisation, VRAM, clocks, power and P-state as sensors ([20b3151](https://github.com/Garulf/gale/commit/20b315126e109aa46c753f6be40f86b9b914ceaa))
* **ui:** kind-aware curve axis, node chart and edge labels ([442666b](https://github.com/Garulf/gale/commit/442666b8e2aa9776ade3757611e42d937adaa446))
* **ui:** units, curve-input rule and axis domains for the new sensor kinds ([f5845a5](https://github.com/Garulf/gale/commit/f5845a5bb3d9b4ad0073b51c53ee1b1cc858b53f))


### Bug Fixes

* keep temperature visible, scale dashboard curves and virtual sensors by kind ([758a09a](https://github.com/Garulf/gale/commit/758a09ae875fe56dd2c94fc4743a643b07906740))

## [0.8.0](https://github.com/Garulf/gale/compare/gale-v0.7.0...gale-v0.8.0) (2026-09-07)


### Features

* **controls:** add a per-control max duty ceiling ([01513c6](https://github.com/Garulf/gale/commit/01513c6cc2c693737a50bb0cd545948bfd3a0562))
* **controls:** detect a fan's min, start and stop duty from its tach ([8e0c0ea](https://github.com/Garulf/gale/commit/8e0c0eae7e2c80e68ed272d9caffa209847c84f8))
* **dashboard:** show the duty slider only while a fan is in manual ([f2b6bf0](https://github.com/Garulf/gale/commit/f2b6bf072a7da63074718d5eebacca98ca7c4670))
* **dashboard:** spin a fan or pump icon on each control card at the device's pace ([7f26af8](https://github.com/Garulf/gale/commit/7f26af87704fc83e0db68f64cf0f0236c92e82cb))
* **engine:** publish every curve's output in the status snapshot ([79d7902](https://github.com/Garulf/gale/commit/79d7902fa7fedbeb4ceae63d26d401add0c32d1c))
* **ui:** let the graph side panel grow to 1080 px ([bb43e44](https://github.com/Garulf/gale/commit/bb43e44dcabadab2935b6993496aa00ac87ab9ba))
* **ui:** mask the webhook URL and list the profile's webhooks in the panel ([0506807](https://github.com/Garulf/gale/commit/0506807f4ec79ba108abb67dd67453f28c9eb68e))


### Bug Fixes

* **config:** range-check max_duty like the other control limits ([3231040](https://github.com/Garulf/gale/commit/32310400ce0a5d604d267bf093810d72572ddf2b))
* **controls:** make fan calibration safe at shutdown and truly one at a time ([00d6330](https://github.com/Garulf/gale/commit/00d6330dcc9babf72ca7592fad529973dbec1674))
* **dashboard:** keep the shared card header rule intact and only guess speed without a tach ([f11f8ea](https://github.com/Garulf/gale/commit/f11f8eaae82a05614653ef7ad4d22816627fce4b))
* **dashboard:** start manual from the live duty and guard the slider while a write is pending ([77100e2](https://github.com/Garulf/gale/commit/77100e2a7f2eb51d815dbb438634b383fc7fafa3))
* **ui:** lay the four control limits out in one row ([291e19b](https://github.com/Garulf/gale/commit/291e19b6f5da42677e12a7d8f1aec7662634878d))
* **ui:** let clicks pass through edge value labels ([44d0ef4](https://github.com/Garulf/gale/commit/44d0ef43df8af344c3046601ed41434b9f9fd1ab))

## [0.7.0](https://github.com/Garulf/gale/compare/gale-v0.6.1...gale-v0.7.0) (2026-09-06)


### Features

* **config:** tolerate a ui.groups table for graph groups ([a390060](https://github.com/Garulf/gale/commit/a390060238c7a969b3614b43bf8e82c6fa251cec))
* **ui:** group and port node components ([c7e440c](https://github.com/Garulf/gale/commit/c7e440c26c434d0b6fddc9d12adf8c569700bcaa))
* **ui:** group editor and membership select in the node panel ([45a3865](https://github.com/Garulf/gale/commit/45a3865d9d434ddcadc4d6d214482e51eb8b2e88))
* **ui:** group id and membership helpers for graph groups ([067e4fb](https://github.com/Garulf/gale/commit/067e4fb5720920b72caf903de2d52dbbda91a2dc))
* **ui:** group nodes with a breadcrumb sub-canvas on the graph page ([55c165c](https://github.com/Garulf/gale/commit/55c165c3fa2ba66ef1a62d80b9854a71c990d7b9))
* **ui:** lay out group and port nodes and pin ports to the outer columns ([1b9605d](https://github.com/Garulf/gale/commit/1b9605dbd91d2971465d979a12cef339323b1fcf))
* **ui:** project the flat graph into root and group scopes ([b7224a6](https://github.com/Garulf/gale/commit/b7224a6f722cd3b31a1ef4711100344008183160))
* **ui:** round-trip ui.groups through the graph model ([d57189f](https://github.com/Garulf/gale/commit/d57189f61c11ed84d38013340c8cb87d5c60c539))


### Bug Fixes

* **nvidia:** hand fans back to the driver at zero duty ([ca58799](https://github.com/Garulf/gale/commit/ca587994afd9122f0120a0f96c73f741482b0e49))
* **ui:** clear the group name error when the selected node changes ([77b3f0b](https://github.com/Garulf/gale/commit/77b3f0bcc8998d2efb7c44861060f0ec18ea043f))
* **ui:** harden graph group deletion, projection aliasing and edge cases ([28d5996](https://github.com/Garulf/gale/commit/28d59969ce98414bc083fdcc8925742234d6e0ae))
* **ui:** keep group scope, selection and shortcuts consistent on the graph page ([4b215e8](https://github.com/Garulf/gale/commit/4b215e80549e27d6504dddcfb4b0541a601a9054))
* **ui:** pin device nodes to the outer columns in auto layout ([7848d60](https://github.com/Garulf/gale/commit/7848d60a3610698c406d5df72edae4e781d1f288))

## [0.6.1](https://github.com/Garulf/gale/compare/gale-v0.6.0...gale-v0.6.1) (2026-09-06)


### Bug Fixes

* polish sweep across MQTT, PawnIO backends and the graph editor ([43a3887](https://github.com/Garulf/gale/commit/43a3887e4b8afd9064c39b34669c4f095582e98b))

## [0.6.0](https://github.com/Garulf/gale/compare/gale-v0.5.0...gale-v0.6.0) (2026-09-06)


### Features

* **graph:** eye toggle to hide a channel from the canvas ([7d06b5b](https://github.com/Garulf/gale/commit/7d06b5b79ae36decd76bbea603eeeb2228965d91))
* **graph:** flat curve slider on the node and in the panel, with a per-node hide toggle ([0eedb43](https://github.com/Garulf/gale/commit/0eedb43743bc9984e8052c073cf5a5649978c7d3))
* **hw:** native AMD CPU, DIMM and ASUS embedded-controller sensors over PawnIO ([0b16af2](https://github.com/Garulf/gale/commit/0b16af232510d21088ffa8fda791a18a4349bbda))
* **mqtt:** Home Assistant integration over MQTT discovery ([5b159f2](https://github.com/Garulf/gale/commit/5b159f29e8ca671a0cde66fdab4f9f475bb4d0ee))
* **profiles:** create, delete and edit any profile from the UI ([fe1f432](https://github.com/Garulf/gale/commit/fe1f432a7ea775eb85d8c5fe9087092e833ad20e))


### Bug Fixes

* **dimm:** find DDR4 thermal sensors that the SPD does not advertise by probing the sensor address ([5e24b5d](https://github.com/Garulf/gale/commit/5e24b5dcfc348079104750aa1b6d22b8b7e0ffd3))

## [0.5.0](https://github.com/Garulf/gale/compare/gale-v0.4.0...gale-v0.5.0) (2026-09-05)


### Features

* **controls:** per-control minimum, start and stop duty ([0784057](https://github.com/Garulf/gale/commit/0784057f61aaec636867921fc6a1341680f77a38))
* **curves:** add a linear curve type ([e18021d](https://github.com/Garulf/gale/commit/e18021d08bd86ae6043c30edf4d68f2a70a79069))
* **curves:** deadband and idle temperature on target curves ([f0575fc](https://github.com/Garulf/gale/commit/f0575fcbde80e035fe818857e9be68344d471319))
* **curves:** hysteresis and response limiting on linear and trigger curves ([e0af217](https://github.com/Garulf/gale/commit/e0af2172cb1fccdeb885c0a4318208a219eb299a))
* **dashboard:** edit mode to hide sensors and fans ([0b1fb06](https://github.com/Garulf/gale/commit/0b1fb06c237267a4a9ec10e216da9dd9e06d5432))
* **graph:** node palette by operation and a duty offset curve ([4f4749b](https://github.com/Garulf/gale/commit/4f4749b166a8cf61614fb55fe284dce01cb25ec5))
* **labels:** rename hardware sensors and fans ([25a40a6](https://github.com/Garulf/gale/commit/25a40a60023b813732bb2cf025a731e07b0ddd17))
* **operators:** sum and subtract for mix curves and virtual sensors ([85a8499](https://github.com/Garulf/gale/commit/85a84996aee9033991fd23e3904a2f6c8b339eab))
* **presets:** add curve presets to the config model with three built-in shapes ([6822202](https://github.com/Garulf/gale/commit/68222028d83ad5c7316b109cf3226a2a41496695))
* **presets:** serve, save and delete curve presets over the API ([08d26c3](https://github.com/Garulf/gale/commit/08d26c399d1cf1cbb57bfce3132ec10cb5cbe0d5))
* **presets:** smoke checks and docs for curve presets ([60f3f92](https://github.com/Garulf/gale/commit/60f3f92a51e8f57b5bf8a3648dd0b9af8ea1e58c))
* **ui:** duplicate curve, combine and virtual nodes ([b0d1a03](https://github.com/Garulf/gale/commit/b0d1a033882589a0699b80f46756692d0045a289))
* **ui:** load, save and delete curve presets from the node panel ([f3c8329](https://github.com/Garulf/gale/commit/f3c8329802a55145c822608ea1a7137726d169a8))
* **ui:** preset store, api calls and applyPreset graph edit ([0714f18](https://github.com/Garulf/gale/commit/0714f18c3803ab40feab9bedfa078ec3a0ee515b))
* **ui:** redesign the web UI around the instrument design direction ([f0d6d35](https://github.com/Garulf/gale/commit/f0d6d35186ff16e570d72d06b08a060e45ee56c6))


### Bug Fixes

* **ui:** hide edge value labels on connections not yet saved ([733d90b](https://github.com/Garulf/gale/commit/733d90b2a5eed09c8b03c5a5de9e5215d1c78128))
* **ui:** resolve the review findings on the redesigned web UI ([e91cb17](https://github.com/Garulf/gale/commit/e91cb177a5059b5b467eb1c642b9d7f02606dbea))

## [0.4.0](https://github.com/Garulf/gale/compare/gale-v0.3.0...gale-v0.4.0) (2026-09-04)


### Features

* **core:** evaluate webhook sensors as a pass-through of the seeded value ([8f82d14](https://github.com/Garulf/gale/commit/8f82d146d06152edc72abd4225f7814ee5d2ef31))
* **core:** webhook virtual sensor config variant with token and timeout validation ([0769fe2](https://github.com/Garulf/gale/commit/0769fe2770927e1b6596015759c3df2cc8e6595e))
* **galed:** webhook POST endpoint, webhook-url lookup and token generation on save ([5666f36](https://github.com/Garulf/gale/commit/5666f3696dad567fad52c152da19ab0589c15ace))
* **galed:** webhook sensor state seeded into each tick with staleness and token generation ([89db446](https://github.com/Garulf/gale/commit/89db4468dc7951f7837a068a3179c7a809912db4))
* show a manual-override badge on control nodes ([2a201d6](https://github.com/Garulf/gale/commit/2a201d65672211cae2d6020536ed212609a291c6))
* **ui:** webhook sensor panel with expiry toggle and copyable URL ([e8ab187](https://github.com/Garulf/gale/commit/e8ab1875c302ed94b0d10ffd4032f61bd4629bd9))
* **ui:** webhook virtual sensor model with zero input handles and saved-token adoption ([c9abd13](https://github.com/Garulf/gale/commit/c9abd13170ec90e12a197bcfb57a9663323f8c39))


### Bug Fixes

* **core:** webhook sensors evaluate to unavailable instead of panicking before task 2 lands ([7f1c812](https://github.com/Garulf/gale/commit/7f1c812921976159fefa92868e85d0382be34f49))
* **galed:** compare webhook tokens and the api key in constant time ([7317638](https://github.com/Garulf/gale/commit/731763818ac72bdd1334495edac956f2dde6424a))
* **galed:** redact webhook tokens from GET /api/config responses ([4f197b7](https://github.com/Garulf/gale/commit/4f197b7eb0a26b3093cfc4bba15aa7a67f6d7c12))

## [0.3.0](https://github.com/Garulf/gale/compare/gale-v0.2.0...gale-v0.3.0) (2026-09-04)


### Features

* **core:** evaluate virtual sensors before curves and warn on their hardware inputs ([8092952](https://github.com/Garulf/gale/commit/8092952c64d71ccacb689ac914ddfb53d3619a74))
* **core:** evaluate virtual sensors in dependency order with windowed state ([2397198](https://github.com/Garulf/gale/commit/23971989765f426db090d578246e674944be345d))
* **core:** tolerate and echo a ui.graph layout table in config ([5dcaa78](https://github.com/Garulf/gale/commit/5dcaa788e38310c02a3272f1b51367915ebc83b0))
* **core:** validate every profile on config save, not only the active one ([df029f4](https://github.com/Garulf/gale/commit/df029f4b47fb41dfdbb2687fe8e64e7abd95ccbe))
* **core:** virtual sensor config model with validation and hardware resolution ([52034b7](https://github.com/Garulf/gale/commit/52034b76293306aafed841b4bc7821f60291864a))
* **galed:** expose virtual sensors in inventory and confirm they flow through status ([cc285ea](https://github.com/Garulf/gale/commit/cc285eaec8bb6ae628219485e33e50297aadafcb))
* **ui:** edge-based assignment, single-input replace confirmation and device node hiding ([250643e](https://github.com/Garulf/gale/commit/250643efd106147d112329601e318a7912c6cf34))
* **ui:** grey missing sensor/control values and attach warnings to the nodes they concern ([c0b04ed](https://github.com/Garulf/gale/commit/c0b04ed448765ca3f829167d81b4552705d8d943))
* **ui:** pure graph model converting profiles to nodes and edges and back ([b655199](https://github.com/Garulf/gale/commit/b6551996865ec0e2d08143b060c107118d5b180b))
* **ui:** Svelte Flow canvas replacing the Curves page as the profile editor ([61f5653](https://github.com/Garulf/gale/commit/61f5653cb9f775f5b9904d770df400b691c19523))
* **ui:** virtual sensor forms on the Curves page and virtual ids in every sensor picker ([b6e9730](https://github.com/Garulf/gale/commit/b6e973071baa6acfd445a2cfadcc55c63757281a))


### Bug Fixes

* **core:** finite-guard all virtual sensor outputs, warn on short windows, and harden the topo sort ([3dd9983](https://github.com/Garulf/gale/commit/3dd9983980283bf21900d3800c1bfc3cad058f53))
* **corsair:** compare decoded discovery data when checking agreement ([bf8d2e9](https://github.com/Garulf/gale/commit/bf8d2e9472f2630561485630bad56bd240d31e12))
* **corsair:** require two agreeing discovery reads and document device sharing ([bb2efac](https://github.com/Garulf/gale/commit/bb2efac19d02b30791b1d6d5f0a0049f35eeea70))
* **galed:** warn only for sensors used by assigned curves ([982e9ad](https://github.com/Garulf/gale/commit/982e9ad2534bbaabb4ba259f70563e8c9b44a491))
* **ui:** dashboard prefix reuse, kind-aware units, client-side cycle check, node placement and undo polish ([1993a38](https://github.com/Garulf/gale/commit/1993a385eb15cf40f6901e0eb16ff22d71220aca))
* **ui:** fold device handles by connection, not position, and label sensor kind correctly ([822c304](https://github.com/Garulf/gale/commit/822c3049cee9dff8aff9c994618b88d1f5518a19))
* **ui:** node type/name creation, global canvas styling, undo point-sync and pre-save validation ([e127a53](https://github.com/Garulf/gale/commit/e127a533b190f760e9b8a59fdadfa3e5287bb251))
* **ui:** pin dagre to the planned version and fix single-input virtual sensor handle naming ([dc9f698](https://github.com/Garulf/gale/commit/dc9f698041cad09a10e79b3459df3b653f2ef281))
* **ui:** prefer temperature rows over unwirable rpm rows when filling the device fold ([dd550bc](https://github.com/Garulf/gale/commit/dd550bc4eaff11c054eb3cdd82fd0eff92b285b6))
* **ui:** treat an absent virtual sensor window_s the same as null ([cbb26e6](https://github.com/Garulf/gale/commit/cbb26e69aa497b2e416a364b827b82b7188da63a))

## [0.2.0](https://github.com/Garulf/gale/compare/gale-v0.1.0...gale-v0.2.0) (2026-09-03)


### Features

* add the Gale mark as app icon, tray icon, favicon and README logo ([8e256de](https://github.com/Garulf/gale/commit/8e256debf8e24f232942bc3b0518563ee6c87e89))
* claim journal and restore mode for unclean shutdown ([0a2c572](https://github.com/Garulf/gale/commit/0a2c57233a6a18f884c80d032420a34ffd72fb2a))
* commander core driver ([aa3c95c](https://github.com/Garulf/gale/commit/aa3c95c0101845e7dafb8b740ae389ad170eb191))
* commander pro driver ([2ac0934](https://github.com/Garulf/gale/commit/2ac093450ecab0a6192cc17a1959326e904b97e9))
* composite backend with ownership routing ([dafe39c](https://github.com/Garulf/gale/commit/dafe39c6ec08342a046a2fe6d31a06f02df39180))
* config store with default config and self-echo tracking ([5958ade](https://github.com/Garulf/gale/commit/5958adea80b5c93b8b0e358aeb53da1c505ccf94))
* corsair backend scaffold with hid transport abstraction ([9a798a3](https://github.com/Garulf/gale/commit/9a798a38a7856bfe52d6c57b5cf13f085828f527))
* corsair psu driver and daemon wiring ([9f83373](https://github.com/Garulf/gale/commit/9f83373a3f88fa0ede77a94127651189868cf422))
* **corsair:** configurable release behavior with keep_last default ([38b9712](https://github.com/Garulf/gale/commit/38b971273cdb4679fb5411a4893f3349e47b7648))
* curve editor profiles and assignments ui ([86d2ce2](https://github.com/Garulf/gale/commit/86d2ce2f8190cc901cbbb29611daa1876c13028b))
* curve trait and eval context with memoized cycle-safe resolution ([eedcb16](https://github.com/Garulf/gale/commit/eedcb166a669f26f8fda2968343353754b14ba54))
* daemon runtime with hot-reload watchdog and graceful shutdown ([8e0fe2f](https://github.com/Garulf/gale/commit/8e0fe2f2061f11960a298d9076d74488055d343c))
* dashboard with live sensors and manual overrides ([a21a3e6](https://github.com/Garulf/gale/commit/a21a3e6154f161d4a51926173775c2e0154087a2))
* embedded web ui scaffold ([158a2bd](https://github.com/Garulf/gale/commit/158a2bda5b6992b1d7a8ca3b08ace3d6a14993dc))
* engine builder from config with reference validation ([489ff80](https://github.com/Garulf/gale/commit/489ff80b251bce767f217e92017053c23056e323))
* engine host with tick loop semantics and claim tracking ([778ea87](https://github.com/Garulf/gale/commit/778ea873b3200162f4a50eabae36cab715839b23))
* fan engine tick with fail-safe and clamping ([24a721b](https://github.com/Garulf/gale/commit/24a721bea8adb3d0e160c3d382cd32dd92fa541c))
* flat and sync curves ([c09ca77](https://github.com/Garulf/gale/commit/c09ca77b34f9e5216ee789709286752ae2af2661))
* gale cli client ([927c34e](https://github.com/Garulf/gale/commit/927c34e3e16ab66248ed005c9875765e234eaee3))
* gale-hw backend trait and device types ([1f03e6b](https://github.com/Garulf/gale/commit/1f03e6b59ba9ff90f197a040b4aab1ae8a9b625a))
* galed scaffold with threaded backend handle ([9cd041e](https://github.com/Garulf/gale/commit/9cd041e836f4a84e7b353d37fea64f00d514437b))
* **galed:** platform default paths and Windows compile gate ([f0ccb88](https://github.com/Garulf/gale/commit/f0ccb88806e076237b3e8b86953eeebed2f57424))
* **galed:** register the Super I/O backend on Windows and surface PawnIO status ([0f2d139](https://github.com/Garulf/gale/commit/0f2d139abffda05f924d443e5ad3358b731a4d4d))
* **galed:** Windows service mode with shared shutdown signal ([c65ae4b](https://github.com/Garulf/gale/commit/c65ae4b338fb3c790b8bc5126c3aea5f8132391d))
* hwmon chip discovery and enumeration ([d024457](https://github.com/Garulf/gale/commit/d0244575286d0806b7db4d91b6272f446f61f655))
* hwmon pwm control with enable claim and restore ([e34b4e2](https://github.com/Garulf/gale/commit/e34b4e2ed4b8fb97756e7629db12f7b5cca28858))
* hwmon sensor and duty reads with unit conversion ([b19505f](https://github.com/Garulf/gale/commit/b19505f16b613095e5bd713c476b8f2cebd813cd))
* hydro platinum driver ([59dfcd1](https://github.com/Garulf/gale/commit/59dfcd12dc6fac4fd32d9abc528da2c15f387d1a))
* latching trigger curve ([1b1e62c](https://github.com/Garulf/gale/commit/1b1e62ca4bbfeaf6e4ae2f4c5cfb5a5579e22232))
* mix curve with max min avg modes ([0b87d20](https://github.com/Garulf/gale/commit/0b87d20cd9795e83fceeacb32ee77b483d3256de))
* nvidia nvml backend ([7775e94](https://github.com/Garulf/gale/commit/7775e94195265035ba728272003d08e69d7be20c))
* **packaging:** ship the tray icon in the Windows zip and installer ([949d471](https://github.com/Garulf/gale/commit/949d471c6589514bdad03f4299ea1bc7d1f7d83b))
* **packaging:** Windows installer, Windows CI job and release assets ([93db75b](https://github.com/Garulf/gale/commit/93db75b164a774be109a89c01004e069f7666f16))
* per-backend thread pool with timeouts and ownership routing ([b408ddd](https://github.com/Garulf/gale/commit/b408ddd478f1ad56d02995d6e9669b5e7e119e6e))
* point curve hysteresis ([3f19f20](https://github.com/Garulf/gale/commit/3f19f20bdb7cc5b4a052bcc6bc4e2ed65d03279f))
* point curve response time slew limiting ([144d680](https://github.com/Garulf/gale/commit/144d6809ddb4b33202665cec31b3634dee4dfe5c))
* point curve with linear interpolation ([1ebf8e0](https://github.com/Garulf/gale/commit/1ebf8e092baa0fe40579e8c85de647fc05c26925))
* rest and websocket api with api key gate ([4322e30](https://github.com/Garulf/gale/commit/4322e302c801fdc3e4823cc9c6ab46cbaad5b64c))
* serial-number based corsair device slugs ([60af7c9](https://github.com/Garulf/gale/commit/60af7c94a754f282a96cca2a55322609c14e09a1))
* **superio:** crate skeleton with PortIo trait and fake register model ([262c66c](https://github.com/Garulf/gale/commit/262c66c82a7e51c2d33a5917a978c156037fea49))
* **superio:** manual fan control with save and restore and journal hints ([e86fc06](https://github.com/Garulf/gale/commit/e86fc067f5ddaa3d8c107a8d44c79cdd34f05878))
* **superio:** NCT67xx register tables, fan and temperature reads ([58f5cf2](https://github.com/Garulf/gale/commit/58f5cf2ff8c2917c875b21437ec882ec4ecca463))
* **superio:** Nuvoton chip detection over the LPC index ports ([547eb29](https://github.com/Garulf/gale/commit/547eb298640364ba822e9beae5aaf9af76f70fb5))
* **superio:** PawnIO transport over PawnIOLib with ISA bus mutex ([7cfb517](https://github.com/Garulf/gale/commit/7cfb5173085159bdafa2559d4c5eab6acb4d581b))
* systemd unit udev rules and installer ([1be940e](https://github.com/Garulf/gale/commit/1be940eaab5fa78c340a8657f5a0b717cdde84ea))
* target curve proportional stepper ([0c3d3f9](https://github.com/Garulf/gale/commit/0c3d3f9a177e6124a6ae596ccbd9d6811ab03ebb))
* toml config model with defaults and round-trip ([3d878e3](https://github.com/Garulf/gale/commit/3d878e3f92022b74ce43fbfbae5e489db77ce754))
* **tray:** crate with status state machine and argument parsing ([d20521c](https://github.com/Garulf/gale/commit/d20521cd0bde5599525317c52559593bcca8b7c8))
* **tray:** Windows tray icon with service start and stop ([dccc7be](https://github.com/Garulf/gale/commit/dccc7be845e3830a4d0dba0ce71eb3f295d1deec))
* warn on referenced sensors missing from hardware ([cf55e5e](https://github.com/Garulf/gale/commit/cf55e5e73bcdea8d57f2fd87881d02f2d7121e19))
* websocket api key via query parameter ([3fe55f2](https://github.com/Garulf/gale/commit/3fe55f2c719eb29e19be502ef6b5636d442ecbd3))
* wire nvidia backend into daemon ([3c57f79](https://github.com/Garulf/gale/commit/3c57f79baeccca82e8c7061d8b381ae159166746))


### Bug Fixes

* **ci:** make release-please bump the workspace version without parsing member crates ([4c6a295](https://github.com/Garulf/gale/commit/4c6a29584f29019f1db7677f4f991d6f32fc26e9))
* **ci:** mark shell scripts executable in the index ([39e595d](https://github.com/Garulf/gale/commit/39e595d289170ef11eb8491c6dc524cb501cfb87))
* config determinism, key redaction with merge, id encoding, ui polish ([7290d1b](https://github.com/Garulf/gale/commit/7290d1b1057c861ae89a7fd1dd748254b97deede))
* **corsair:** drain stale HID input reports before every command ([f2a6649](https://github.com/Garulf/gale/commit/f2a6649006f5f22d4f20d2267432471178a2cc2f))
* **corsair:** open one handle per device when hidapi lists every HID collection ([85dfd8f](https://github.com/Garulf/gale/commit/85dfd8fdbaeb0fbb6f6d5b2e998576d0d6b76b17))
* fail safe on non-finite duty and require Send on curves ([92a82ea](https://github.com/Garulf/gale/commit/92a82eacd7df6f046f64173da53fc3f5dcd0364e))
* **galed:** return ConfigError from apply_and_persist instead of a boxed-size Response ([2777a45](https://github.com/Garulf/gale/commit/2777a4538d6206bc861940e633372aca57d088e5))
* **galed:** stop the tick loop before release and report SCM pending states ([5b3bd0d](https://github.com/Garulf/gale/commit/5b3bd0ddead7f9b0d5943adb12793d77e32da74f))
* gate single-handle routing fallback on empty ownership map ([74af9c5](https://github.com/Garulf/gale/commit/74af9c5b419d2ee75298336e435e552d99495111))
* guard ui-smoke against colliding with a running galed ([95ca314](https://github.com/Garulf/gale/commit/95ca314693e635ba5ad604f88fccd52addaf8adb))
* harden packaging scripts around the runtime journal ([c25d6f7](https://github.com/Garulf/gale/commit/c25d6f783c81f302c385a7b2b16e9717446a87e4))
* harden the Windows installer and Corsair collection choice after review ([ea08f39](https://github.com/Garulf/gale/commit/ea08f3920f9fb93571a269cb4cce4629cfc6441f))
* key point curve drag and edit by stable point id ([bd0f8ef](https://github.com/Garulf/gale/commit/bd0f8efb678338e1a2db5b6b4af2687e70863f85))
* mark install script executable ([c51e8df](https://github.com/Garulf/gale/commit/c51e8df47a11a3823625db7fbe734cda642b723e))
* nvml min duty clamp, conservative control probe, ownership collision warn ([6078474](https://github.com/Garulf/gale/commit/60784740eb008f36ca0fadcd6426334e0ded1ef2))
* **packaging:** stop the service before replacing binaries and document Windows paths ([3ee7be1](https://github.com/Garulf/gale/commit/3ee7be17ac4df57e3c396d0e04c0e308b5a7e291))
* panic-path try_send, per-device enumerate skip, concurrent pool reads ([3b33bad](https://github.com/Garulf/gale/commit/3b33bad291edd038d23bb8edc96298eb158c909e))
* preserve claim state across re-enumeration and reject non-finite duty ([1a2c8c5](https://github.com/Garulf/gale/commit/1a2c8c5c0f8984e6238aabd2afe8d90cd2e3bd75))
* restore leftover claims journal on normal daemon startup ([f216b09](https://github.com/Garulf/gale/commit/f216b09e12a474b74bf3e44be7f7bbfa68596452))
* self-heal stale claims, panic release hook, watcher dir creation, honest snapshots ([0778732](https://github.com/Garulf/gale/commit/0778732264c3f6c8cc30641cffeaaedfd5e2da31))
* stale dist guard pathspec in ci ([9354886](https://github.com/Garulf/gale/commit/9354886ab8c2a48479041765d5e70c087be79add))
* **superio:** assert cr28 state directly in detection tests ([3fc0b07](https://github.com/Garulf/gale/commit/3fc0b07a013225d6ce6972b75b1607aea9811c0d))
* **superio:** drop placeholder modules so fmt passes ([21ec6c9](https://github.com/Garulf/gale/commit/21ec6c972ce7f8fdb121145f34cc81a6d22de670))
* **superio:** harden slot tracking, config-mode exit and probe degradation after review ([b0f950a](https://github.com/Garulf/gale/commit/b0f950a0dda45028b2f4ecc8bac48acda9686bbb))
* **superio:** prefer the installed PawnIOLib path over bare DLL lookup ([7749fa0](https://github.com/Garulf/gale/commit/7749fa0386ff16c06bed3d9287648c410c49e3cb))
* **superio:** read 16-bit fan RPM registers on NCT6771F and NCT6776F ([ac0ae14](https://github.com/Garulf/gale/commit/ac0ae14b9a2a3f0ef342ffa9dd08c8f3b04c3ca6))
* **superio:** scope fail_next to port and register calls ([e478412](https://github.com/Garulf/gale/commit/e478412476acd97b9826846d64c1f69e72f3c4aa))
* **superio:** serialize env-mutating journal tests and assert no port access on NaN duty ([b2cf7ea](https://github.com/Garulf/gale/commit/b2cf7eaf8f84d02f9005ce9b8e9d9ce7a6727150))
* **tray:** build as a GUI binary and launch the tray unelevated from the installer ([ebf85d5](https://github.com/Garulf/gale/commit/ebf85d576165b78b26e55317e6d0bb072728b90a))
* **tray:** keep elevation out of the elevated child and off the UI thread ([d306776](https://github.com/Garulf/gale/commit/d3067768fd71e98937aa71f619c0db81aaf82e66))
* ui reactivity, ws key decoding, validation and error surfacing ([2d24749](https://github.com/Garulf/gale/commit/2d247494590916814c0cfd06c3be3d66853b585b))
* warn on enumerate failure and cover hintless restore path ([245f161](https://github.com/Garulf/gale/commit/245f161a7aaf57ca3e45a21ce8c8bda44a8b8567))
* write journal once after release_all confirms each release ([4eaa51a](https://github.com/Garulf/gale/commit/4eaa51acdd25af15b62abb97329bb3f1c1b2d6b4))
