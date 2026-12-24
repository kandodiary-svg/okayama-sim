# 岡山シミュレーター用 3D 素材

> 740 点すべての一覧です。このブランチに入っているのは、そのうち index.md の 222 点（モデルは全 189 点）だけです。大きさは軽くする前の値です。

全 740 点（材質 216、デカール 335、モデル 189）、合計 6.7 GB

- 配布元: Free Game 3D Assets（https://3d.freegameui.net/ ）
- ライセンス: 全点 CC0-1.0（クレジット表記不要）
- 取得: 2026-12-24（UTC）、公式 CLI `freegame3d@1`（1.1.0）。全ファイルを sha256 で照合済み
- 生成 AI で作られた素材が含まれることがあります。販売・公開の時は、各ストアの規約に従って申告してください（配布元の注意書き）。
- 材質の法線は OpenGL（+Y）向き。`_basecolor` と他のマップを組で使います。大きさの「1 枚」は、画像 1 枚が覆う実寸です。
- 保存先は `<kind>s/<slug>/`。モデルのキットは部品を並べて 1 つの GLB に入れてあり、寸法は並べた全体の大きさです。
- 「重い」と付いたモデル（30 MB 超）は、部品だけ使うか、テクスチャを縮めてから使うことを勧めます。
- デカールのマンホール蓋の標準の大きさ 2 m は実物より大きいので、約 0.6 m に縮めてください。
- 道路標識の案内板・看板・地図の地名や店名は架空です。
- 使い道は、手書きの物のほかは配布元の説明文から取りました。
- ZIP 列は `okayama-3d-assets-zip/` のファイル名。「（分割）」は 1 点で 30 MB を超える物で、`.z01`・`.z02`…・`.zip` を同じ場所に置いて 7-Zip などで `.zip` を開きます。

## 材質（PNG）

### 石・コンクリート / コンクリート（21 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| コンクリート打ちっぱなし | `material/building-exposed-concrete` | https://3d.freegameui.net/materials/building-exposed-concrete | 2.1 MB（3 枚）、2048×2048 px、1 枚 1.5×1.5 m | モダン建築、立体駐車場、バンカー、都市の廃墟、工業地帯に向いています。 | materials-059 |
| 塗装コンクリート壁 | `material/building-painted-concrete` | https://3d.freegameui.net/materials/building-painted-concrete | 2.3 MB（4 枚）、2048×2048 px、1 枚 1.8×1.8 m | アパート、学校、オフィス、団地など身近な都市風景に向いており、外壁にも内装にも使えます。 | materials-058 |
| サテン灰色のコンクリート床 | `material/concrete-arena-concourse-satin-gray-600mm-pristine-8mm-cross-joint` | https://3d.freegameui.net/materials/concrete-arena-concourse-satin-gray-600mm-pristine-8mm-cross-joint | 6.9 MB（5 枚）、2048×2048 px、1 枚 0.6×0.6 m | アリーナのコンコース向けで、スタジアム、イベントホール、駅、ショッピングモールなど大規模な公共施設の内装に向いています。 | materials-022 |
| 淡青の滑り止め塗装コンクリート | `material/concrete-assembly-platform-painted-pale-blue-nonslip` | https://3d.freegameui.net/materials/concrete-assembly-platform-painted-pale-blue-nonslip | 12.5 MB（5 枚）、2048×2048 px、1 枚 0.4×0.4 m | 淡い青の滑り止め塗装を施したコンクリートのPBRマテリアルです。 | materials-035 |
| 淡色の打ちっぱなしコンクリート | `material/concrete-cast-pale` | https://3d.freegameui.net/materials/concrete-cast-pale | 20.2 MB（4 枚）、2048×2048 px、1 枚 4×4 m | 壁、床、構造面に使え、現代的な建物、都市のレベル、工業エリア、ミニマルな建築に幅広く使える汎用的な素材です。 | materials-025 |
| コンクリートの排水溝 | `material/concrete-drainage` | https://3d.freegameui.net/materials/concrete-drainage | 1.3 MB（3 枚）、2048×2048 px、1 枚 1.5×1.5 m | 街路、道端、駐車場、都市や工業系の環境に使え、実用的なインフラのディテールを加えられます。 | materials-060 |
| 塗装した屋上パラペット（淡灰） | `material/concrete-rooftop-parapet-painted-satin-pale-gray` | https://3d.freegameui.net/materials/concrete-rooftop-parapet-painted-satin-pale-gray | 4.9 MB（5 枚）、2048×2048 px、1 枚 0.6×0.6 m | 屋上のパラペットや低い壁向けで、アパート、オフィスの屋上、都市の屋上ステージ、街のシーンに向いています。 | materials-055 |
| 都市の灰色歩道スラブ | `material/concrete-sidewalk-slab-control-joint-urban-gray` | https://3d.freegameui.net/materials/concrete-sidewalk-slab-control-joint-urban-gray | 5.7 MB（5 枚）、2048×2048 px、1 枚 0.9×0.9 m | 街路や日本の町並み、ドライブ・オープンワールド系ゲームなど、リアルな舗装面が必要な環境に向いています。 | materials-036 |
| 刷毛引き仕上げコンクリート | `material/ground-concrete-broom-finish` | https://3d.freegameui.net/materials/ground-concrete-broom-finish | 6.7 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 車の乗り入れ部・スロープ・駐車場の土間 | materials-050 |
| コンクリート平板舗装 | `material/ground-concrete-flag-slab` | https://3d.freegameui.net/materials/ground-concrete-flag-slab | 5.6 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | 歩道のコンクリート平板 | materials-054 |
| 芝生入りコンクリート格子ブロック | `material/ground-concrete-grass-paver-grass-soil-125mm-lattice` | https://3d.freegameui.net/materials/ground-concrete-grass-paver-grass-soil-125mm-lattice | 9.8 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 環境配慮型の駐車場やアクセス道路、庭の車寄せ、公園の小道に向いています。 | materials-043 |
| 輪状溝のコンクリートスロープ | `material/ground-concrete-ring-groove-slope` | https://3d.freegameui.net/materials/ground-concrete-ring-groove-slope | 7.2 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 車両用スロープや立体駐車場、荷さばき場、傾斜した通路、工業系のヤードに向いています。 | materials-048 |
| コテ仕上げコンクリート床 | `material/ground-concrete-trowel-slab` | https://3d.freegameui.net/materials/ground-concrete-trowel-slab | 3.8 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 倉庫やガレージ、作業場、モダンな室内、屋上、工業系の床に向いています。 | materials-055 |
| インターロッキング舗装 | `material/ground-interlocking-paver` | https://3d.freegameui.net/materials/ground-interlocking-paver | 3.6 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | 駐車場、歩道、広場、私道、街中の道路に向いています。 | materials-045 |
| 点字ブロック | `material/ground-tactile-paving` | https://3d.freegameui.net/materials/ground-tactile-paving | 3.7 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | 街の通りや駅、横断歩道、町並みのシーンに使えます。 | materials-057 |
| 伸縮目地の防護コンクリート屋上 | `material/roof-protective-concrete-expansion-joint` | https://3d.freegameui.net/materials/roof-protective-concrete-expansion-joint | 12.8 MB（5 枚）、2048×2048 px、1 枚 3×3 m | マンション、オフィス、設備棟などの平らな屋上面として使えます。 | materials-034 |
| 板型枠コンクリートの観客席段 | `material/stand-seating-concrete-step-board-form-450mm-pristine-three-board-joints` | https://3d.freegameui.net/materials/stand-seating-concrete-step-board-form-450mm-pristine-three-board-joints | 3.5 MB（5 枚）、2048×2048 px、1 枚 0.45×0.45 m | スタジアムやアリーナ、観客席、屋外会場に向いています。 | materials-058 |
| 淡灰色のコテ仕上げ市場床 | `material/stone-concrete-market-stall-floor-trowel-pale-gray` | https://3d.freegameui.net/materials/stone-concrete-market-stall-floor-trowel-pale-gray | 6.2 MB（5 枚）、2048×2048 px、1 枚 0.3×0.3 m | 市場や屋台、広場、商店街など街の地面に向いています。 | materials-052 |
| 淡灰色の平板コンクリート（ほうき目） | `material/stone-concrete-paver-entrance-approach-pale-gray-broom` | https://3d.freegameui.net/materials/stone-concrete-paver-entrance-approach-pale-gray-broom | 3.1 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | 建物の入口アプローチや歩道、中庭、広場、公園の小道などに向いています。 | materials-059 |
| 電柱のコンクリート | `material/utility-pole-concrete` | https://3d.freegameui.net/materials/utility-pole-concrete | 1.3 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 日本の町並みや住宅街、街中の小道具など、電柱や同様のコンクリート設備が登場するシーンに使えます。 | materials-060 |
| はつりリブのコンクリート壁 | `material/wall-concrete-hatsuri-rib` | https://3d.freegameui.net/materials/wall-concrete-hatsuri-rib | 10.2 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 現代建築の外壁、擁壁、ガード下、都市の街並み、工場や近未来の内装などのPBRテクスチャとして使えます。 | materials-042 |

### 金属 / 塗装金属（16 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 錆びた波板（色あせたマスタード塗装） | `material/metal-corrugated-rusted-painted-faded-mustard` | https://3d.freegameui.net/materials/metal-corrugated-rusted-painted-faded-mustard | 4.3 MB（5 枚）、2048×2048 px、1 枚 0.46×0.46 m | 波形の凹凸と使い込まれた質感で、小屋や塀、倉庫、工場地帯、廃墟などのゲームシーンに向いています。 | materials-057 |
| 塗装した波板トタン | `material/metal-corrugated-sheet-painted` | https://3d.freegameui.net/materials/metal-corrugated-sheet-painted | 3.8 MB（5 枚）、2048×2048 px、1 枚 1.02×1.02 m | 小屋やフェンス、倉庫、屋根、壁などに使えます。 | materials-057 |
| 色あせた青い波板 | `material/metal-corrugated-sheet-painted-faded-blue` | https://3d.freegameui.net/materials/metal-corrugated-sheet-painted-faded-blue | 6.3 MB（5 枚）、2048×2048 px、1 枚 1.22×1.22 m | 小屋、フェンス、仮設の壁、屋根、コンテナなどに合います。 | materials-047 |
| 色あせた茶色のコンテナ波板 | `material/metal-freight-container-corrugated-painted-faded-brown` | https://3d.freegameui.net/materials/metal-freight-container-corrugated-painted-faded-brown | 4.3 MB（5 枚）、2048×2048 px、1 枚 0.38×0.38 m | 波板状の貨物コンテナの鋼板を、色あせた茶色の塗装と使い込んだ風合いで表現したPBRマテリアルです。 | materials-057 |
| 油汚れ・塗装剥がれの黄色い重機板 | `material/metal-heavy-machinery-plate-yellow-paint-chipped-greasy` | https://3d.freegameui.net/materials/metal-heavy-machinery-plate-yellow-paint-chipped-greasy | 12.9 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 建設機械、工場、作業場、採掘現場、終末世界の車両などに使えます。 | materials-034 |
| 貼り紙防止エンボスの塗装金属 | `material/metal-painted-anti-poster-emboss` | https://3d.freegameui.net/materials/metal-painted-anti-poster-emboss | 8.5 MB（5 枚）、2048×2048 px、1 枚 0.5×0.5 m | 貼り紙を防ぐためのエンボス模様が入った、塗装金属のPBRテクスチャです。 | materials-046 |
| 黄色いエナメル塗装の注意板 | `material/metal-painted-enamel-yellow-caution-mount-fold-clean` | https://3d.freegameui.net/materials/metal-painted-enamel-yellow-caution-mount-fold-clean | 2.0 MB（5 枚）、2048×2048 px、1 枚 0.6×0.6 m | 安全柵、産業機器、看板の裏板、工場の小物、工事現場などに使えます。 | materials-060 |
| 光沢塗装金属（信号レッド） | `material/metal-painted-plain-gloss-signal-red` | https://3d.freegameui.net/materials/metal-painted-plain-gloss-signal-red | 46 KB（3 枚）、2048×2048 px、1 枚 0.5×0.5 m | 模様や汚れのないシンプルな仕上げで、機械、安全設備、乗り物、消防関連の小道具、キャビネットや工場のセットなどに合います。 | materials-001 |
| 淡緑塗装の縦溝ホーム柱 | `material/metal-platform-canopy-column-painted-pale-green-fluted` | https://3d.freegameui.net/materials/metal-platform-canopy-column-painted-pale-green-fluted | 1.9 MB（5 枚）、2048×2048 px、1 枚 0.3×0.6 m | 駅ホームの上屋を支える柱に適したPBRテクスチャで、駅や線路沿い、街並みのシーン、鉄道ゲームや探索ゲームの塗装金属の表現に使えます。 | materials-060 |
| つや消し黒の粉体塗装 | `material/metal-powder-coat-matte-black` | https://3d.freegameui.net/materials/metal-powder-coat-matte-black | 12.1 MB（5 枚）、2048×2048 px、1 枚 0.5×0.5 m | 家具のフレームや手すり、家電、工具、街灯、現代的な小道具などに使えます。 | materials-036 |
| 淡緑の塗装金属（駅の手すり） | `material/metal-station-handrail-tube-satin-pale-green-painted` | https://3d.freegameui.net/materials/metal-station-handrail-tube-satin-pale-green-painted | 46 KB（3 枚）、2048×2048 px、1 枚 0.34×0.34 m | つや控えめの落ち着いた塗装面で、駅のホーム、地下通路、街中の手すりや柵、ガードパイプに向いています。 | materials-001 |
| つや消しチャコール塗装スチール | `material/metal-steel-plain-powder-coated-matte-charcoal` | https://3d.freegameui.net/materials/metal-steel-plain-powder-coated-matte-charcoal | 46 KB（3 枚）、2048×2048 px、1 枚 0.5×0.5 m | 機械やケース、ロッカー、手すり、乗り物の部品、SFや工業系の小物、現代的な内装などのハードサーフェスの3Dモデルに向いています。 | materials-002 |
| オレンジの塗装金属 | `material/painted-metal-orange` | https://3d.freegameui.net/materials/painted-metal-orange | 2.0 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 丈夫な塗膜を感じさせるオレンジ色の塗装金属PBRマテリアルです。 | materials-060 |
| 粉っぽい薄緑の鋼橋塗装 | `material/painted-steel-bridge-pale-green-chalked` | https://3d.freegameui.net/materials/painted-steel-bridge-pale-green-chalked | 12.7 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 日本の街並みや操車場、色あせた金属が欲しい屋外環境に合います。 | materials-035 |
| 淡い水色の車体塗装鋼板 | `material/vehicle-painted-steel-panel-pale-blue-press-line-clean` | https://3d.freegameui.net/materials/vehicle-painted-steel-panel-pale-blue-press-line-clean | 2.9 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 乗用車やバン、電車などの乗り物モデルに合い、日本の町並みやドライブゲーム、都市の小道具に向いています。 | materials-056 |
| 自販機の塗装金属 | `material/vending-painted-metal` | https://3d.freegameui.net/materials/vending-painted-metal | 6.1 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 屋外設備にふさわしい質感で、日本の街並みや駅のホーム、都市のシーン、道ばたの機械や筐体に向いています。 | materials-053 |

### 金属 / 亜鉛メッキ・トタン（15 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 空調ダクトの亜鉛めっき板 | `material/building-hvac-galvanized` | https://3d.freegameui.net/materials/building-hvac-galvanized | 2.3 MB（4 枚）、2048×2048 px、1 枚 1.2×1.2 m | 屋上、設備エリア、工場、路地裏、工業系の内装に合い、ダクトや通気口、機械類のテクスチャとして、リアルな都市やSFのゲームシーンで活躍します。 | materials-059 |
| 建物の金属パネル | `material/building-metal-panel` | https://3d.freegameui.net/materials/building-metal-panel | 3.4 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 現代的なファサード、倉庫、工場、商業施設に向いており、壁やサイディング、工業的な面のPBRテクスチャとして、リアルな都市・SF・工業系のレベルで使えます。 | materials-058 |
| 青灰色リブの金属パネル | `material/building-metal-panel-matte-bluegray-ribbed` | https://3d.freegameui.net/materials/building-metal-panel-matte-bluegray-ribbed | 6.9 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 倉庫、工場、ガレージ、工業系やSFの施設に合い、外壁材や屋根材のPBRテクスチャとして、リアルな都市・工業シーンに使えます。 | materials-050 |
| 古びた灰色のシャッター | `material/building-roll-shutter-zinc-gray-weathered` | https://3d.freegameui.net/materials/building-roll-shutter-zinc-gray-weathered | 8.8 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | 店舗の正面、ガレージ、倉庫、路地裏、商店街に向いており、店先や搬入口のテクスチャとして、荒削りな都市や日本の町並みのシーンに使えます。 | materials-045 |
| 亜鉛めっきの金属屋根 | `material/building-roof-galvanized` | https://3d.freegameui.net/materials/building-roof-galvanized | 3.5 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 小屋、納屋、工場、作業場、田舎や工業系の建物に向いており、屋根やサイディングのテクスチャとして、リアルな田園、町、ポストアポカリプスの環境に使えます。 | materials-058 |
| 亜鉛めっき鋼板 | `material/galvanized-steel` | https://3d.freegameui.net/materials/galvanized-steel | 1.7 MB（3 枚）、2048×2048 px、1 枚 0.75×0.75 m | フェンスや手すり、ダクト、屋根材、ユーティリティボックス、工業系の小物、都市インフラに向いています。 | materials-059 |
| 亜鉛めっき縞鋼板 | `material/ground-checker-plate-galvanized` | https://3d.freegameui.net/materials/ground-checker-plate-galvanized | 3.4 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | 屋外階段やプラットフォーム、設備用の通路、トラック、工業系の室内に向いています。 | materials-058 |
| サテン仕上げのヘアライン鋼 | `material/handrail-steel-satin-brushed-fine-100mm-pristine-05mm-hairline` | https://3d.freegameui.net/materials/handrail-steel-satin-brushed-fine-100mm-pristine-05mm-hairline | 1.2 MB（4 枚）、2048×2048 px、1 枚 0.1×0.1 m | 手すりや柵、階段の手すりなどのステンレス金具に向いています。 | materials-008 |
| サビた有刺鉄線のコイル | `material/metal-barbed-wire-coil-galvanized-rusted` | https://3d.freegameui.net/materials/metal-barbed-wire-coil-galvanized-rusted | 6.1 MB（3 枚）、2048×2048 px、1 枚 0.05×0.05 m | 廃墟、軍事施設の境界、刑務所の敷地、荒れた工場跡、農村の柵などの背景やプロップに向いています。 | materials-052 |
| 赤錆びた亜鉛メッキ波板（橙茶） | `material/metal-corrugated-galvanized-rusted-through-orange-brown` | https://3d.freegameui.net/materials/metal-corrugated-galvanized-rusted-through-orange-brown | 16.1 MB（5 枚）、2048×2048 px、1 枚 1.02×1.02 m | 廃工場や古びた小屋、バラック街、田舎の路地裏、荒廃した世界のステージなど、風雨にさらされた屋根や壁、塀の表現に使えるPBRテクスチャです。 | materials-029 |
| 亜鉛メッキの波板屋根 | `material/metal-galvanized-corrugated-storage-shed-roof-panel` | https://3d.freegameui.net/materials/metal-galvanized-corrugated-storage-shed-roof-panel | 7.1 MB（5 枚）、2048×2048 px、1 枚 0.25×0.25 m | 小屋、ガレージ、倉庫、フェンス、農場の建物などに使えます。 | materials-049 |
| 安全色アンバーの鋼板（半光沢） | `material/metal-steel-utility-box-panel-safety-amber-satin` | https://3d.freegameui.net/materials/metal-steel-utility-box-panel-safety-amber-satin | 3.5 MB（5 枚）、2048×2048 px、1 枚 0.25×0.25 m | 街角の設備箱や配電盤、工場、工事現場など、注意を引く色の金属面が必要な屋外や産業系のシーンに向いています。 | materials-058 |
| 薄緑のリブ付き物置パネル | `material/metal-storage-shed-panel-pale-green-150mm-ribs` | https://3d.freegameui.net/materials/metal-storage-shed-panel-pale-green-150mm-ribs | 11.5 MB（5 枚）、2048×2048 px、1 枚 0.9×0.9 m | 物置小屋や作業場、倉庫、農場の建物、設備系の構造物に向いています。 | materials-039 |
| 横段葺きの金属屋根 | `material/roof-metal-horizontal-step-seam` | https://3d.freegameui.net/materials/roof-metal-horizontal-step-seam | 0.5 MB（5 枚）、2048×2048 px、1 枚 2×2 m | すっきりと実用的な見た目で、モダンな住宅、小屋、工場、倉庫に向いています。 | materials-060 |
| クランプ付き亜鉛メッキ足場管 | `material/steel-scaffold-tube-galvanized-clamp-300mm-pristine-two-20mm-clamp-bands` | https://3d.freegameui.net/materials/steel-scaffold-tube-galvanized-clamp-300mm-pristine-two-20mm-clamp-bands | 5.2 MB（4 枚）、2048×2048 px、1 枚 0.3×0.3 m | 工事現場やステージのリギング、仮設構造物、産業系のシーンに合います。 | materials-055 |

### タイル・レンガ・瓦 / タイル（13 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| アーケードの舗装タイル | `material/arcade-paving-tile` | https://3d.freegameui.net/materials/arcade-paving-tile | 2.7 MB（5 枚）、2048×2048 px、1 枚 1.92×1.92 m | 歩道や歩行者専用の通り、商店街、広場、街の歩道に合います。 | materials-057 |
| 薄灰色のセラミック舗装 | `material/ceramic-paving-light-gray` | https://3d.freegameui.net/materials/ceramic-paving-light-gray | 15.9 MB（4 枚）、2048×2048 px、1 枚 4×4 m | 床や歩道向けで、広場、建物の入口、歩道、中庭など、きれいなタイル敷きの地面が必要な都市環境に使えます。 | materials-031 |
| 白い外装タイル | `material/exterior-tile-white` | https://3d.freegameui.net/materials/exterior-tile-white | 12.1 MB（4 枚）、2048×2048 px、1 枚 0.25×0.25 m | 日本の町並みやマンション、浴室、公共施設、都市環境に合い、整った陶器タイルの質感を表現できます。 | materials-036 |
| 店先の淡いグレー陶器タイル | `material/floor-ceramic-tile-pale-shopfront-150mm-gray` | https://3d.freegameui.net/materials/floor-ceramic-tile-pale-shopfront-150mm-gray | 11.5 MB（5 枚）、2048×2048 px、1 枚 0.6×0.6 m | 清潔で均一な表面が特徴で、店舗や小さな商店、玄関、廊下、街の路面階の室内に向いています。 | materials-039 |
| テラコッタのポーチ床タイル | `material/floor-terracotta-tile-porch` | https://3d.freegameui.net/materials/floor-terracotta-tile-porch | 12.0 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 地中海風の別荘や素朴な家、村の通り、庭のシーンに合います。 | materials-038 |
| ミックスボーダータイルの壁 | `material/wall-border-tile-mixed` | https://3d.freegameui.net/materials/wall-border-tile-mixed | 4.3 MB（5 枚）、2048×2048 px、1 枚 4×4 m | さまざまなタイルを組み合わせて帯状の装飾模様にした、ミックスボーダータイルの壁PBRマテリアルです。 | materials-056 |
| なまこ壁（漆喰と瓦） | `material/wall-namako-plaster-tile` | https://3d.freegameui.net/materials/wall-namako-plaster-tile | 13.2 MB（5 枚）、2048×2048 px、1 枚 1.02×1.02 m | 蔵や歴史的な街並み、古い家屋など、日本の町並みや時代劇の舞台に向いています。 | materials-031 |
| 茶色いスクラッチタイルの壁 | `material/wall-scratch-tile-brown` | https://3d.freegameui.net/materials/wall-scratch-tile-brown | 7.5 MB（5 枚）、2048×2048 px、1 枚 0.94×0.94 m | 日本のレトロな建物や銭湯、アパート、古い街並みの外観に適しています。 | materials-047 |
| ベージュの吹き付けタイル壁 | `material/wall-spray-tile-headcut-beige` | https://3d.freegameui.net/materials/wall-spray-tile-headcut-beige | 15.9 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 日本のアパートや団地、商業ビルなど、街や都市のシーンに適しています。 | materials-032 |
| パステルミントの角タイル壁 | `material/wall-tile-ceramic-pastel-mint-square-400mm-four-100mm-modules-3mm-grout` | https://3d.freegameui.net/materials/wall-tile-ceramic-pastel-mint-square-400mm-four-100mm-modules-3mm-grout | 0.5 MB（5 枚）、2048×2048 px、1 枚 0.4×0.4 m | 浴室やキッチン、カフェ、レトロでかわいい室内など、リアル系にもスタイライズ系にも使えます。 | materials-033 |
| 玄関のつや消し灰色小角タイル | `material/wall-tile-genkan-porcelain-matte-gray-small-square` | https://3d.freegameui.net/materials/wall-tile-genkan-porcelain-matte-gray-small-square | 4.8 MB（5 枚）、2048×2048 px、1 枚 0.2×0.2 m | 落ち着いた質感で、玄関ホールや廊下、浴室、モダンなアパートの室内に向いています。 | materials-055 |
| 釉薬の緑色壁タイル | `material/wall-tile-glazed-green-100mm` | https://3d.freegameui.net/materials/wall-tile-glazed-green-100mm | 7.2 MB（5 枚）、2048×2048 px、1 枚 1.08×1.08 m | 光沢のある表面が光をよく拾い、キッチンや浴室、公衆トイレ、昔ながらの商店、レトロな日本の室内に合います。 | materials-048 |
| 二丁掛けタイル（茶） | `material/wall-tile-nichokake-brown` | https://3d.freegameui.net/materials/wall-tile-nichokake-brown | 2.3 MB（5 枚）、2048×2048 px、1 枚 1.39×1.39 m | 日本の街並みやアパート、商店、古い公共施設、懐かしい都市のレベルに適しています。 | materials-059 |

### 地面・舗装 / 砂利・土・砂（13 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 砕石（濃いグレー・角張り） | `material/ground-crushed-stone-dark-gray-angular` | https://3d.freegameui.net/materials/ground-crushed-stone-dark-gray-angular | 29.0 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 線路の道床や砂利道、工事現場、車寄せ、岩の多い小道に向いています。 | materials-005 |
| 小石が散る乾いた黄褐色の土 | `material/ground-dry-soil-scattered-stones-tan` | https://3d.freegameui.net/materials/ground-dry-soil-scattered-stones-tan | 28.1 MB（5 枚）、2048×2048 px、1 枚 4×4 m | 土の道や農地、乾いた畑、田舎の小道、乾燥〜半乾燥地域の屋外セットに向いています。 | materials-013 |
| 落ち葉が散る暗色の砂利 | `material/ground-gravel-dark-leaf-scattered` | https://3d.freegameui.net/materials/ground-gravel-dark-leaf-scattered | 30.6 MB（5 枚）、2048×2048 px、1 枚 1.8×1.8 m | 森や季節感のあるシーンに幅広く使える、自然な地面マテリアルです。 | big-ground-gravel-dark-leaf-scattered（分割） |
| 川砂利（細かい灰色） | `material/ground-gravel-riverbed-gray-fine` | https://3d.freegameui.net/materials/ground-gravel-riverbed-gray-fine | 28.8 MB（5 枚）、2048×2048 px、1 枚 1.9×1.9 m | 小さな丸い石が密に並び、河原や枯れ川、庭の小道、トレイル、自然地形の地面に向いています。 | materials-006 |
| 風化した粗い砂利（灰黄褐色） | `material/ground-gravel-weathered-coarse-sandy-gray-tan` | https://3d.freegameui.net/materials/ground-gravel-weathered-coarse-sandy-gray-tan | 30.4 MB（5 枚）、2048×2048 px、1 枚 2.46×2.46 m | 未舗装の道や路肩、工事現場、採石場、乾いた屋外の地形などに使うPBRテクスチャとして、探索系やレース、シミュレーションゲームに向いています。 | big-ground-gravel-weathered-coarse-sandy-gray-tan（分割） |
| 川原の平たい灰色の小石 | `material/ground-pebbles-riverbed-flat-gray-stones` | https://3d.freegameui.net/materials/ground-pebbles-riverbed-flat-gray-stones | 26.6 MB（5 枚）、2048×2048 px、1 枚 1.8×1.8 m | 河原や干上がった沢、湖畔、山道などの自然シーンに適しています。 | materials-019 |
| 丸い小石（灰ベージュ） | `material/ground-pebbles-rounded-clean-gray-beige` | https://3d.freegameui.net/materials/ground-pebbles-rounded-clean-gray-beige | 28.4 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 庭の小道、川床、水辺、中庭、日本風の砂利庭などに使えます。 | materials-009 |
| 遊び砂 | `material/ground-play-sand` | https://3d.freegameui.net/materials/ground-play-sand | 11.1 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 公園の砂場、遊び場、ビーチ、砂漠の縁、砂丘などに向いており、カジュアルやファミリー向け、リアル調のゲームで使えます。 | materials-040 |
| 小さな川砂利（灰色系） | `material/ground-river-pebbles-small-rounded-mixed-gray` | https://3d.freegameui.net/materials/ground-river-pebbles-small-rounded-mixed-gray | 28.2 MB（5 枚）、2048×2048 px、1 枚 2.16×2.16 m | 浅い小川の底、湖畔、庭の縁取り、砂利道などに使えます。 | materials-012 |
| まばらな雑草の砂地 | `material/ground-sandy-soil-sparse-weed-tufts` | https://3d.freegameui.net/materials/ground-sandy-soil-sparse-weed-tufts | 25.8 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 乾いた草地、海岸の砂丘のふち、空き地、道端、半乾燥地の地形に向いています。 | materials-021 |
| Brown Fine Grit Soil | `material/ground-soil-brown-plain-fine-grit` | https://3d.freegameui.net/materials/ground-soil-brown-plain-fine-grit | 31.0 MB（5 枚）、2048×2048 px、1 枚 1.4×1.4 m | 地形の地表、土の道、畑、庭、屋外ステージなど、写実調からスタイライズドまで幅広いゲームに使えます。 | big-ground-soil-brown-plain-fine-grit（分割） |
| 濡れた茶色の粘土質の泥 | `material/ground-soil-clay-mud-wet-brown` | https://3d.freegameui.net/materials/ground-soil-clay-mud-wet-brown | 27.4 MB（5 枚）、2048×2048 px、1 枚 1.5×1.5 m | 濡れた茶色の粘土質の泥を表現した地面用のPBRマテリアルです。 | materials-015 |
| 畑の土（こげ茶・土塊） | `material/ground-soil-farm-dark-brown-crumbly-clods` | https://3d.freegameui.net/materials/ground-soil-farm-dark-brown-crumbly-clods | 28.7 MB（5 枚）、2048×2048 px、1 枚 2×2 m | ほろほろと崩れる土の塊が混じった、こげ茶色の畑の土のPBRマテリアルです。 | materials-007 |

### 地面・舗装 / 舗装・その他（11 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 踏み固めた赤茶の土（内野） | `material/ground-baseball-infield-clay-packed-red-brown` | https://3d.freegameui.net/materials/ground-baseball-infield-clay-packed-red-brown | 23.0 MB（5 枚）、2048×2048 px、1 枚 2×2 m | スポーツゲームの競技場や、乾いた土の道、クレーコートなどの屋外シーンにも使えます。 | materials-022 |
| 灰色の御影石の石畳 | `material/ground-cobblestone-granite-sett-gray` | https://3d.freegameui.net/materials/ground-cobblestone-granite-sett-gray | 6.6 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | 継ぎ目なく繰り返し使えます。 | materials-050 |
| 六角レンガの舗装 | `material/ground-hexagonal-paver-brick` | https://3d.freegameui.net/materials/ground-hexagonal-paver-brick | 3.6 MB（5 枚）、2048×2048 px、1 枚 1.04×0.9 m | タイリングして使え、道や広場、中庭、庭園の小道に手仕事らしい舗装の質感を与えます。 | materials-057 |
| 茶色い広葉樹の落ち葉 | `material/ground-leaf-litter-broadleaf-mixed-brown` | https://3d.freegameui.net/materials/ground-leaf-litter-broadleaf-mixed-brown | 30.6 MB（5 枚）、2048×2048 px、1 枚 1.26×1.26 m | 落葉樹林の小道、温帯の森の地形、ハイキングコース、オープンワールドやサバイバル、アドベンチャーの自然シーンに向いています。 | big-ground-leaf-litter-broadleaf-mixed-brown（分割） |
| 乾いて締まった泥（濃茶） | `material/ground-mud-dry-compacted-dark-brown` | https://3d.freegameui.net/materials/ground-mud-dry-compacted-dark-brown | 26.7 MB（5 枚）、2048×2048 px、1 枚 1.3×1.3 m | 農道、村の小道、水が引いた後の川岸、田舎や中世風のゲーム環境に使えます。 | materials-018 |
| 丸い川の玉石（灰色系） | `material/ground-river-cobble-rounded-mixed-gray` | https://3d.freegameui.net/materials/ground-river-cobble-rounded-mixed-gray | 14.6 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 川床、小川、水のない沢、水辺、素朴な小道に向いています。 | materials-033 |
| 解けかけの汚れた雪（灰茶色） | `material/ground-snow-dirty-melting-gray-brown` | https://3d.freegameui.net/materials/ground-snow-dirty-melting-gray-brown | 27.7 MB（5 枚）、2048×2048 px、1 枚 1.5×1.5 m | 灰色や茶色に汚れた、解けかけの地面の雪を表現したPBRマテリアルです。 | materials-014 |
| 踏み固めた白い雪 | `material/ground-snow-stomped-packed-flat-icy-white` | https://3d.freegameui.net/materials/ground-snow-stomped-packed-flat-icy-white | 25.8 MB（5 枚）、2048×2048 px、1 枚 2.5×2.5 m | 踏み固められて平らになった、氷のように白い雪面のPBRマテリアルです。 | materials-020 |
| 石混じりの土の道（濃茶） | `material/ground-stony-dirt-path-dark-brown` | https://3d.freegameui.net/materials/ground-stony-dirt-path-dark-brown | 31.0 MB（5 枚）、2048×2048 px、1 枚 2.17×2.17 m | 素朴で人がよく通った雰囲気の地面として、RPGやオープンワールド、自然を舞台にしたシーンで幅広く使えます。 | big-ground-stony-dirt-path-dark-brown（分割） |
| ひび割れた田んぼの泥（灰色） | `material/ground-wetland-rice-paddy-mud-cracked-gray` | https://3d.freegameui.net/materials/ground-wetland-rice-paddy-mud-cracked-gray | 29.7 MB（5 枚）、2048×2048 px、1 枚 1.5×1.5 m | 水を抜いた田んぼや沼地の縁、川辺、干ばつの農地などに向いており、田舎の風景を描くゲームやサバイバル、探索ゲームの地面テクスチャとして活用できます。 | materials-001 |
| 湿った冬の腐葉土（濃茶） | `material/ground-winter-leaf-litter-wet-decayed-dark-brown` | https://3d.freegameui.net/materials/ground-winter-leaf-litter-wet-decayed-dark-brown | 29.0 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 晩秋や冬の森、湿った林床、沼地の縁、陰鬱な雰囲気やホラーの舞台などに向いています。 | materials-004 |

### タイル・レンガ・瓦 / レンガ（10 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 赤レンガの壁 | `material/building-brick-red` | https://3d.freegameui.net/materials/building-brick-red | 2.0 MB（5 枚）、2048×2048 px、1 枚 1.92×1.92 m | 古い街並み、工場、倉庫、アパート、都市の街角に向いています。 | materials-059 |
| レンガ舗装（芋目地ずらし） | `material/ground-clay-brick-paver-running-bond` | https://3d.freegameui.net/materials/ground-clay-brick-paver-running-bond | 13.3 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 町の広場や歩道、中庭、プラザ、庭の小道など、ヨーロッパ風や歴史ある街並み、現代の都市シーンに向いています。 | materials-030 |
| 黄色いレンガ壁（長手積み） | `material/wall-brick-buff-yellow-stretcher-bond` | https://3d.freegameui.net/materials/wall-brick-buff-yellow-stretcher-bond | 8.3 MB（5 枚）、2048×2048 px、1 枚 0.88×0.88 m | 街並み、中庭、古い工場、住宅、レトロな室内など、さまざまなゲームの背景に使えます。 | materials-023 |
| クリンカーレンガ壁（紫褐色） | `material/wall-brick-clinker-dark-purple-brown` | https://3d.freegameui.net/materials/wall-brick-clinker-dark-purple-brown | 7.0 MB（5 枚）、2048×2048 px、1 枚 0.88×0.88 m | 街並み、古い工場、倉庫、建物の外壁、塀、中庭など、写実系からスタイライズ系までの3Dシーンに向いています。 | materials-049 |
| 古びたレンガ壁（フレミッシュ積み） | `material/wall-brick-flemish-bond-antique-mixed` | https://3d.freegameui.net/materials/wall-brick-flemish-bond-antique-mixed | 8.3 MB（5 枚）、2048×2048 px、1 枚 0.88×0.88 m | 旧市街、洋風の建物、中庭、廃墟など、歴史を感じさせる背景の壁や外壁に向いています。 | materials-046 |
| 深緑の釉薬レンガ壁 | `material/wall-brick-glazed-deep-green` | https://3d.freegameui.net/materials/wall-brick-glazed-deep-green | 6.8 MB（5 枚）、2048×2048 px、1 枚 0.88×0.88 m | 建物の外壁、店舗の正面、駅や地下通路の壁、中庭、室内のアクセント壁など、街並みからファンタジー、現代風のシーンまで幅広く使えます。 | materials-039 |
| 手作りオレンジレンガ（太い目地） | `material/wall-brick-handmade-orange-thick-mortar` | https://3d.freegameui.net/materials/wall-brick-handmade-orange-thick-mortar | 8.6 MB（5 枚）、2048×2048 px、1 枚 0.96×0.96 m | 村や古い街並み、中庭、工房、ファンタジーや歴史ものの壁面に向いています。 | materials-045 |
| 風化した赤レンガ壁（馬踏み目地） | `material/wall-brick-running-bond-weathered-red-clay` | https://3d.freegameui.net/materials/wall-brick-running-bond-weathered-red-clay | 7.4 MB（5 枚）、2048×2048 px、1 枚 0.88×0.6 m | 建物の外壁や塀、路地、廃墟、古い街並みなどの背景制作に向いており、リアル寄りのゲームにもスタイライズ調のゲームにも使えます。 | materials-048 |
| 白塗り赤レンガ壁（剥がれ） | `material/wall-brick-whitewash-worn-over-red` | https://3d.freegameui.net/materials/wall-brick-whitewash-worn-over-red | 10.4 MB（5 枚）、2048×2048 px、1 枚 0.88×0.88 m | 古い街並みや農家、中庭、廃墟、素朴な室内の壁などに向いています。 | materials-028 |
| サーモン色の小レンガタイル | `material/wall-tile-salmon-brick-small` | https://3d.freegameui.net/materials/wall-tile-salmon-brick-small | 3.0 MB（5 枚）、2048×2048 px、1 枚 1.13×1.13 m | 浴室、キッチン、カフェ、店舗などの室内や、街の建物の外壁を作るゲームシーンに向いています。 | materials-059 |

### その他 / その他（10 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| すだれ（自然色の竹） | `material/bamboo-sudare-blind-natural-tan-woven-screen` | https://3d.freegameui.net/materials/bamboo-sudare-blind-natural-tan-woven-screen | 5.9 MB（5 枚）、2048×2048 px、1 枚 0.3×0.3 m | シーンに伝統的な雰囲気を加えます。 | materials-053 |
| 赤レンガ舗装（ヘリンボーン） | `material/brick-paver-station-plaza-herringbone-red-clay` | https://3d.freegameui.net/materials/brick-paver-station-plaza-herringbone-red-clay | 1.1 MB（5 枚）、2048×2048 px、1 枚 0.57×0.57 m | 駅前広場、街の広場、歩行者道、中庭などの舗装に向いており、街や都市のステージ、日本の街並みなどに使えます。 | materials-007 |
| 消防車の赤いつや塗装 | `material/paint-fire-truck-red-gloss-orangepeel` | https://3d.freegameui.net/materials/paint-fire-truck-red-gloss-orangepeel | 3.1 MB（4 枚）、2048×2048 px、1 枚 0.4×0.4 m | 消防車や緊急車両、赤い機械、消火栓、塗装された金属小物に使え、都市、レスキュー、乗り物のシーンに向きます。 | materials-016 |
| ごみ収集車の緑サテン塗装 | `material/paint-garbage-truck-green-satin-clean` | https://3d.freegameui.net/materials/paint-garbage-truck-green-satin-clean | 2.6 MB（5 枚）、2048×2048 px、1 枚 0.4×0.4 m | 都市シーンやドライブゲーム、手入れの行き届いた車体が必要な環境に使えます。 | materials-059 |
| つや消し車体塗装（濃チャコール） | `material/paint-hatchback-dark-charcoal-matte-flat` | https://3d.freegameui.net/materials/paint-hatchback-dark-charcoal-matte-flat | 4.5 MB（3 枚）、2048×2048 px、1 枚 0.4×0.4 m | 街並みの駐車車両やレース・ドライブゲーム、ガレージのシーンのほか、低光沢の濃いグレー塗装が必要な場面に使えます。 | materials-056 |
| 風化した鉛の立はぜ屋根 | `material/roof-lead-standing-seam-weathered-gray` | https://3d.freegameui.net/materials/roof-lead-standing-seam-weathered-gray | 6.2 MB（5 枚）、2048×2048 px、1 枚 0.9×1.2 m | 年月を経た金属の質感が、古い大聖堂、ヨーロッパの街の屋根、歴史的な建造物に合います。 | materials-052 |
| 茅葺き屋根（金褐色の藁束） | `material/roof-thatch-straw-bundled-golden-tan` | https://3d.freegameui.net/materials/roof-thatch-straw-bundled-golden-tan | 7.6 MB（5 枚）、2048×2048 px、1 枚 0.5×0.8 m | 素朴な小屋や農家、古民家、村の家屋など、田舎や歴史的な屋根に向いています。 | materials-040 |
| 銀灰色に色あせた杉のこけら板 | `material/roof-wood-shingle-cedar-weathered-silver-gray` | https://3d.freegameui.net/materials/roof-wood-shingle-cedar-weathered-silver-gray | 5.7 MB（5 枚）、2048×2048 px、1 枚 0.6×0.9 m | 山小屋や田舎の民家、ファンタジーの街並み、里山のシーンなどの屋根や外壁に向いています。 | materials-054 |
| 琉球畳（縁なし・淡緑） | `material/tatami-igusa-edgeless-ryukyu-square-pale-green` | https://3d.freegameui.net/materials/tatami-igusa-edgeless-ryukyu-square-pale-green | 19.2 MB（5 枚）、2048×2048 px、1 枚 0.38×0.38 m | 和モダンの部屋や旅館、茶室、住宅の和室など、日本が舞台の建築シーンやゲームの床に使えるPBRテクスチャです。 | materials-028 |
| 穴あき黒のネオン看板パネル | `material/wall-neon-signbox-perforated-black-panel` | https://3d.freegameui.net/materials/wall-neon-signbox-perforated-black-panel | 8.8 MB（5 枚）、2048×2048 px、1 枚 0.3×0.3 m | ネオンサインの箱や店舗看板の裏板に使える、黒い穴あきパネルのPBRマテリアルです。 | materials-045 |

### タイル・レンガ・瓦 / 瓦（9 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 伝統的な瓦屋根 | `material/building-roof-tile` | https://3d.freegameui.net/materials/building-roof-tile | 2.1 MB（3 枚）、2048×2048 px、1 枚 0.5×0.5 m | 日本の家屋、寺院、店舗、町並みに向いており、町のシーンや歴史的な舞台、説得力のある瓦屋根が必要なゲーム環境の屋根に使えます。 | materials-014 |
| いぶし瓦 | `material/building-roof-tile-kawara-ibushi` | https://3d.freegameui.net/materials/building-roof-tile-kawara-ibushi | 9.6 MB（5 枚）、2048×2048 px、1 枚 2.12×2.12 m | 和風住宅のいぶし瓦の屋根 | materials-025 |
| 平板セラミック屋根瓦 | `material/roof-ceramic-flat-tile` | https://3d.freegameui.net/materials/roof-ceramic-flat-tile | 0.9 MB（5 枚）、2048×2048 px、1 枚 1.12×1.12 m | 住宅の屋根、小屋、壁、昔ながらの町家などに向いています。 | materials-006 |
| 炭色の丸瓦屋根（噛み合わせ） | `material/roof-ceramic-tile-half-round-interlocking-charcoal-gray` | https://3d.freegameui.net/materials/roof-ceramic-tile-half-round-interlocking-charcoal-gray | 1.4 MB（5 枚）、2048×2048 px、1 枚 0.72×0.72 m | 瓦ごとの緩やかな起伏が出るので、和風の家屋や寺社、古い町並み、農村などの屋根に向いています。 | materials-009 |
| テラコッタのS字瓦屋根 | `material/roof-clay-pantile-interlocking-s-curve-terracotta` | https://3d.freegameui.net/materials/roof-clay-pantile-interlocking-s-curve-terracotta | 11.0 MB（5 枚）、2048×2048 px、1 枚 0.4×0.4 m | 地中海風の村、ヨーロッパ風の街並み、農家、ファンタジーの集落など、住宅や小屋、廃墟の屋根に向いています。 | materials-041 |
| 茶色の粘土平瓦（重ね葺き） | `material/roof-clay-plain-tile-brown-overlap` | https://3d.freegameui.net/materials/roof-clay-plain-tile-brown-overlap | 5.9 MB（5 枚）、2048×2048 px、1 枚 0.99×0.99 m | 焼き物らしいわずかな色むらと細かな凹凸を備え、民家や農家、寺院、村の屋根に使えます。 | materials-053 |
| オレンジ色のS字瓦屋根 | `material/roof-clay-s-tile-orange` | https://3d.freegameui.net/materials/roof-clay-s-tile-orange | 6.6 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 地中海風の家屋、古い町並み、農家、ファンタジーの村などの屋根に向いており、ゲーム背景や建築ビジュアライゼーションにも使えます。 | materials-050 |
| 銀黒釉の日本瓦 | `material/roof-kawara-glazed-j-ginkuro` | https://3d.freegameui.net/materials/roof-kawara-glazed-j-ginkuro | 0.6 MB（5 枚）、2048×2048 px、1 枚 2.12×2.12 m | 住宅の銀黒の釉薬瓦の屋根 | materials-032 |
| 本瓦のいぶし銀屋根 | `material/roof-kawara-hongawara-ibushi-round-flat` | https://3d.freegameui.net/materials/roof-kawara-hongawara-ibushi-round-flat | 3.4 MB（5 枚）、2048×2048 px、1 枚 1.08×1.08 m | 日本の村や歴史もの、和風ファンタジーのゲーム環境に適しています。 | materials-058 |

### 金属 / アルミ（8 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| つや消しアルミ（縦リブ） | `material/aluminum-extruded-matte-silver-vertical-rib-gate-post-60mm-pristine-20mm-ribs` | https://3d.freegameui.net/materials/aluminum-extruded-matte-silver-vertical-rib-gate-post-60mm-pristine-20mm-ribs | 0.3 MB（5 枚）、2048×2048 px、1 枚 0.06×0.06 m | モダンな出入口、SFの通路、工業系の小道具、建築シーンのゲートやパネル、トリム部分に向いています。 | materials-028 |
| アルミ縞板（五本線） | `material/aluminum-tread-plate-clean-fine-150mm-pristine-five-bar` | https://3d.freegameui.net/materials/aluminum-tread-plate-clean-fine-150mm-pristine-five-bar | 6.2 MB（5 枚）、2048×2048 px、1 枚 0.15×0.15 m | 傷や汚れのない状態で、床、スロープ、階段、車両の荷台、搬入口、機械まわりなどに使えます。 | materials-051 |
| ゴム入りアルミ玄関マットレール | `material/metal-aluminum-entrance-mat-rail-black-rubber-insert` | https://3d.freegameui.net/materials/metal-aluminum-entrance-mat-rail-black-rubber-insert | 10.5 MB（5 枚）、2048×2048 px、1 枚 0.5×0.5 m | 建物の入口や店舗の戸口、ロビー、駅の改札まわりに使えます。 | materials-027 |
| サテンアルマイト仕上げ | `material/metal-aluminum-handrail-anodized-satin` | https://3d.freegameui.net/materials/metal-aluminum-handrail-anodized-satin | 3.7 MB（4 枚）、2048×2048 px、1 枚 0.5×0.5 m | 手すりや柵、窓枠、設備金物、トリムに向いています。 | materials-057 |
| 配管用アルミ外装板 | `material/metal-aluminum-pipe-jacketing` | https://3d.freegameui.net/materials/metal-aluminum-pipe-jacketing | 1.5 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 配管やダクト、ボイラー、機械室に使えます。 | materials-010 |
| サテン仕上げアルミ（標識柱用） | `material/metal-aluminum-plain-satin-signpost-silver` | https://3d.freegameui.net/materials/metal-aluminum-plain-satin-signpost-silver | 51 KB（3 枚）、2048×2048 px、1 枚 0.4×0.4 m | 道路標識、支柱、ポール、パネル、手すりなどの街路設備に向いています。 | materials-001 |
| アルミのスパンドレルパネル | `material/metal-aluminum-spandrel` | https://3d.freegameui.net/materials/metal-aluminum-spandrel | 4.6 MB（5 枚）、2048×2048 px、1 枚 0.6×0.6 m | オフィスビルやカーテンウォール、商業タワー、街区の建物に使えます。 | materials-056 |
| 店舗用アルミサッシ | `material/shopfront-aluminum` | https://3d.freegameui.net/materials/shopfront-aluminum | 0.8 MB（3 枚）、2048×2048 px、1 枚 0.25×0.25 m | 日本の町並みや商店街、商業ビル、モダンな都市のシーンに向いています。 | materials-004 |

### ゴム・樹脂 / ゴム（8 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 架空ケーブルのゴム被覆 | `material/overhead-cable-rubber` | https://3d.freegameui.net/materials/overhead-cable-rubber | 0.8 MB（3 枚）、2048×2048 px、1 枚 0.25×0.25 m | 電線、ユーティリティケーブル、ワイヤー、垂れ下がるコードなどに使え、日本の街並みや町、屋上、都市シーンに向きます。 | materials-005 |
| 赤い陸上トラック（多孔質ゴム） | `material/rubber-athletics-track-synthetic-red-porous` | https://3d.freegameui.net/materials/rubber-athletics-track-synthetic-red-porous | 12.0 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 競技場や学校のグラウンド、走路のレーンなどに使えます。 | materials-037 |
| 黄黒斜線のゴム警告マット | `material/rubber-barrier-hazard-matting-yellow-black-diagonal` | https://3d.freegameui.net/materials/rubber-barrier-hazard-matting-yellow-black-diagonal | 5.8 MB（5 枚）、2048×2048 px、1 枚 0.2×0.2 m | バリア、安全エリア、荷捌き場、工場の床、工事現場に向いています。 | materials-053 |
| コインスタッドのゴムマット | `material/rubber-coin-stud-mat` | https://3d.freegameui.net/materials/rubber-coin-stud-mat | 5.3 MB（5 枚）、2048×2048 px、1 枚 0.5×0.5 m | ガレージ、工場、ジム、SFの廊下などに向いています。 | materials-055 |
| ドット柄ゴム床（ダークグレー） | `material/rubber-floor-concourse-dot-pattern-dark-gray` | https://3d.freegameui.net/materials/rubber-floor-concourse-dot-pattern-dark-gray | 1.3 MB（5 枚）、2048×2048 px、1 枚 0.36×0.36 m | 駅、地下鉄、空港、ジム、工場、SF風の通路や現代的な屋内・都市シーンの床に向いています。 | materials-044 |
| 丸突起ゴム床（チャコール） | `material/rubber-flooring-coin-dot-entrance-charcoal-500mm` | https://3d.freegameui.net/materials/rubber-flooring-coin-dot-entrance-charcoal-500mm | 3.9 MB（5 枚）、2048×2048 px、1 枚 0.2×0.2 m | 建物のエントランスをはじめ、ロビーや駅の通路、店舗の出入口、公共施設の床に向いたPBRテクスチャで、現代の街並みや建築ビジュアライズ、探索・シミュレーションゲームに使えます。 | materials-021 |
| つや消し黒ゴム（タイヤ側面リブ） | `material/rubber-tire-sidewall-ribbed-black-matte` | https://3d.freegameui.net/materials/rubber-tire-sidewall-ribbed-black-matte | 4.5 MB（5 枚）、2048×2048 px、1 枚 0.3×0.3 m | 車両モデルのタイヤやホイールまわりをはじめ、ガレージや整備工場、レースゲーム、工業系のシーンで使うゴムのPBRテクスチャに向いています。 | materials-056 |
| つや消し黒のブロックタイヤ | `material/rubber-tire-tread-block-pattern-black-matte` | https://3d.freegameui.net/materials/rubber-tire-tread-block-pattern-black-matte | 1.5 MB（5 枚）、2048×2048 px、1 枚 0.33×0.33 m | 車のタイヤやホイール、オフロード車、重機などに使えます。 | materials-011 |

### 金属 / 鋼・鉄（7 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 縞鋼板 | `material/ground-checker-plate` | https://3d.freegameui.net/materials/ground-checker-plate | 4.4 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | キャットウォークや工場の床、搬入用スロープ、SFの通路、車両の荷台などに向いています。 | materials-056 |
| きれいな縞鋼板 | `material/ground-checker-plate-clean` | https://3d.freegameui.net/materials/ground-checker-plate-clean | 4.5 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | 現代的な作業場や研究所、ガレージ、宇宙船のデッキ、手入れの行き届いた工場の通路に向いています。 | materials-056 |
| 新品の黒い鋳鉄（焼き網） | `material/metal-cast-iron-grate-new-black-yakiniku` | https://3d.freegameui.net/materials/metal-cast-iron-grate-new-black-yakiniku | 9.4 MB（5 枚）、2048×2048 px、1 枚 0.25×0.25 m | 焼肉店や居酒屋のカウンター、キッチン小道具、調理シーンの3Dモデルに向いています。 | materials-044 |
| 使い込んだ警戒縞の滑り止め床 | `material/metal-deck-hazard-stripe-yellow-black-nonskid-worn` | https://3d.freegameui.net/materials/metal-deck-hazard-stripe-yellow-black-nonskid-worn | 13.5 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 工場の床、荷積み場、プラットフォームの縁、船、危険区域などに使えます。 | materials-029 |
| エスカレーターの黒い溝ゴム | `material/metal-escalator-step-tread-black-grooved-rubber` | https://3d.freegameui.net/materials/metal-escalator-step-tread-black-grooved-rubber | 4.4 MB（5 枚）、2048×2048 px、1 枚 0.4×0.4 m | エスカレーターや動く歩道、階段、駅やショッピングモールの床に使えます。 | materials-051 |
| つや消し灰色の空調ルーバー | `material/metal-hvac-louver-vent-matte-gray` | https://3d.freegameui.net/materials/metal-hvac-louver-vent-matte-gray | 7.1 MB（5 枚）、2048×2048 px、1 枚 0.24×0.24 m | 建物の外壁、屋上、ダクト、機械室、都市やSFの通路などに使えます。 | materials-049 |
| 赤錆止め塗装の鋼 | `material/metal-steel-red-oxide-primer` | https://3d.freegameui.net/materials/metal-steel-red-oxide-primer | 5.8 MB（4 枚）、2048×2048 px、1 枚 0.5×0.5 m | 産業施設の構造物や梁、コンテナ、機械、フェンス、塗装前の金属小道具に向いています。 | materials-054 |

### 木・竹 / スギ・下見板（7 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 杉こけら板の屋根（暖かい茶色） | `material/roof-cedar-shake-split-warm-brown` | https://3d.freegameui.net/materials/roof-cedar-shake-split-warm-brown | 5.5 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 不揃いな縁と手割りのざらついた表面が特徴で、山小屋や田舎家、村の建物、ファンタジーや中世風の屋根によく合います。 | materials-054 |
| 素木の杉板（淡い黄褐色） | `material/wood-cedar-board-plain-unfinished-pale-tan` | https://3d.freegameui.net/materials/wood-cedar-board-plain-unfinished-pale-tan | 4.6 MB（4 枚）、2048×2048 px、1 枚 0.3×2 m | 仕上げ塗装をしていない杉板の、淡い黄褐色のPBRマテリアルです。 | materials-046 |
| 灰茶色の杉縦板 | `material/wood-cedar-vertical-panel-natural-graybrown` | https://3d.freegameui.net/materials/wood-cedar-vertical-panel-natural-graybrown | 6.4 MB（5 枚）、2048×2048 px、1 枚 1.05×1.05 m | 素朴な木目で、外壁やフェンス、小屋、山小屋などに向いています。 | materials-051 |
| 銀灰色に風化した杉のこけら板 | `material/wood-shingle-cedar-weathered-silver-gray` | https://3d.freegameui.net/materials/wood-shingle-cedar-weathered-silver-gray | 5.8 MB（5 枚）、2048×2048 px、1 枚 0.75×0.6 m | 山小屋や田舎家の屋根、外壁、海辺や山間の建物、ファンタジーの村やサバイバルゲーム、建築ビジュアライゼーションに向いています。 | materials-053 |
| 古びた下見板（灰茶色） | `material/wood-shitami-board-weathered-graybrown` | https://3d.freegameui.net/materials/wood-shitami-board-weathered-graybrown | 8.2 MB（5 枚）、2048×2048 px、1 枚 1.28×1.28 m | 古い民家や寺社、蔵、町並みなど、年季の入った素朴な雰囲気が欲しい和風のシーンに向いています。 | materials-047 |
| 杉の目透かし天井板（白木） | `material/wood-sugi-meatsukashi-ceiling-board-unfinished-pale` | https://3d.freegameui.net/materials/wood-sugi-meatsukashi-ceiling-board-unfinished-pale | 5.1 MB（5 枚）、2048×2048 px、1 枚 0.6×0.6 m | 和室の天井板に使える、白木のままの明るい杉のPBRマテリアルです。 | materials-052 |
| 焼杉板 | `material/wood-yakisugi-board` | https://3d.freegameui.net/materials/wood-yakisugi-board | 10.0 MB（5 枚）、2048×2048 px、1 枚 1.8×1.8 m | 現代的な和風住宅や伝統的な日本家屋、塀、小屋、建築表現のシーンなど、黒っぽく質感のある木肌が欲しい場面に向いています。 | materials-043 |

### 左官・外壁材 / サイディング・パネル（6 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 繊維セメント外壁 | `material/building-fiber-cement` | https://3d.freegameui.net/materials/building-fiber-cement | 1.6 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 住宅の外壁（無地の窯業系）。法線・AO なし | materials-060 |
| 軒天のケイ酸カルシウム板 | `material/soffit-calcium-silicate-board` | https://3d.freegameui.net/materials/soffit-calcium-silicate-board | 3.3 MB（5 枚）、2048×2048 px、1 枚 1.82×1.82 m | 日本の住宅やアパート、商業建築に合い、屋根の下やバルコニーの天井に特に向いています。 | materials-058 |
| 縞模様のECPセメント板の壁 | `material/wall-ecp-cement-panel-striped` | https://3d.freegameui.net/materials/wall-ecp-cement-panel-striped | 1.6 MB（5 枚）、2048×2048 px、1 枚 3×3 m | 日本の商業ビルやオフィス、アパート、都市のファサードなど、町や都市のシーンに使えます。 | materials-012 |
| 波板の繊維セメント壁 | `material/wall-fiber-cement-corrugated` | https://3d.freegameui.net/materials/wall-fiber-cement-corrugated | 3.9 MB（5 枚）、2048×2048 px、1 枚 1.04×1.04 m | 小屋や倉庫、工場、ガレージ、古い日本の建物など、町や田舎、工業地帯のシーンに向いています。 | materials-034 |
| タイル柄サイディングの壁 | `material/wall-siding-tile-pattern` | https://3d.freegameui.net/materials/wall-siding-tile-pattern | 2.2 MB（5 枚）、2048×2048 px、1 枚 0.91×0.91 m | 住宅の外壁（タイル柄サイディング） | materials-059 |
| 落ち着いた茶色の木目サイディング | `material/wall-siding-woodgrain-pattern-muted-brown` | https://3d.freegameui.net/materials/wall-siding-woodgrain-pattern-muted-brown | 9.5 MB（5 枚）、2048×2048 px、1 枚 1.82×1.82 m | 住宅の外壁（木目サイディング、張り分け用） | materials-042 |

### 石・コンクリート / 花崗岩（5 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 淡い灰色のまさ土 | `material/ground-granite-grus-decomposed-sandy-pale-gray` | https://3d.freegameui.net/materials/ground-granite-grus-decomposed-sandy-pale-gray | 30.3 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 土の道や登山道、乾いた斜面、庭や境内などの地面に向いたPBRテクスチャで、自然風景やオープンワールド、探索ゲームの地形づくりに使えます。 | big-ground-granite-grus-decomposed-sandy-pale-gray（分割） |
| 御影石の小舗石 | `material/ground-granite-setts` | https://3d.freegameui.net/materials/ground-granite-setts | 6.1 MB（5 枚）、2048×2048 px、1 枚 0.9×0.9 m | 歩道・広場の御影石の小舗石 | materials-052 |
| バーナー仕上げの花崗岩 | `material/stone-granite-flamed-slab` | https://3d.freegameui.net/materials/stone-granite-flamed-slab | 9.9 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | 歩道・駅前広場・階段の御影石の板石 | materials-043 |
| 磨いた黒御影石 | `material/stone-granite-polished-black` | https://3d.freegameui.net/materials/stone-granite-polished-black | 11.0 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | カウンタートップや記念碑、墓石、ロビーの床、テーブル天板のほか、高級感のある室内やモダン建築のシーンに向いています。 | materials-041 |
| 割肌の淡灰色御影石 | `material/stone-granite-slab-cleft-pale-gray` | https://3d.freegameui.net/materials/stone-granite-slab-cleft-pale-gray | 14.8 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 庭の小道や擁壁、飛び石、中庭のほか、素朴な雰囲気や和風の環境に向いています。 | materials-033 |

### 地面・舗装 / 苔・落ち葉・芝（5 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 緑の人工芝（短め） | `material/ground-artificial-turf-pile-green-polyethylene-close-pile` | https://3d.freegameui.net/materials/ground-artificial-turf-pile-green-polyethylene-close-pile | 12.9 MB（5 枚）、2048×2048 px、1 枚 1×1 m | スポーツ場や遊び場、屋上庭園、校庭、都市の芝生に合います。 | materials-032 |
| 枯れ草まじりのまだら芝 | `material/ground-grass-patchy-dry-litter-green` | https://3d.freegameui.net/materials/ground-grass-patchy-dry-litter-green | 30.3 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 草原、公園、野原、道端、田舎の地形に向いています。 | big-ground-grass-patchy-dry-litter-green（分割） |
| 黄色い落ち葉の秋の林床 | `material/ground-leaves-scattered-yellow-autumn-forest-floor` | https://3d.freegameui.net/materials/ground-leaves-scattered-yellow-autumn-forest-floor | 28.4 MB（5 枚）、2048×2048 px、1 枚 2.3×2.3 m | 黄色い落ち葉が散らばった秋の森の地面を表現したPBRマテリアルです。 | materials-010 |
| 密生した短い緑の苔 | `material/ground-moss-dense-short-clump-green` | https://3d.freegameui.net/materials/ground-moss-dense-short-clump-green | 29.6 MB（5 枚）、2048×2048 px、1 枚 0.45×0.45 m | 森の地面や日陰の庭、湿った空き地、苔むした遺跡など、探索ゲームやファンタジー、自然を描くシーンの地面用PBRテクスチャに向いています。 | materials-003 |
| スギゴケの苔クッション | `material/ground-moss-sugigoke-star-leaf-cushions` | https://3d.freegameui.net/materials/ground-moss-sugigoke-star-leaf-cushions | 16.0 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 日本の神社の境内や森の地面によく見られる、やわらかな緑のクッション状に広がるスギゴケを表現したPBRマテリアルです。 | materials-030 |

### 木・竹 / 樹皮・コルク（5 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| クスノキの樹皮（淡い茶） | `material/bark-camphor-fine-fissured-pale-tan` | https://3d.freegameui.net/materials/bark-camphor-fine-fissured-pale-tan | 31.4 MB（5 枚）、2048×2048 px、1 枚 1.8×1.8 m | 日本の神社や公園でよく見る大木に向いています。 | big-bark-camphor-fine-fissured-pale-tan（分割） |
| サクラの樹皮（濃い茶） | `material/bark-cherry-sakura-horizontal-lenticel-dark-brown` | https://3d.freegameui.net/materials/bark-cherry-sakura-horizontal-lenticel-dark-brown | 28.7 MB（5 枚）、2048×2048 px、1 枚 1.6×1.6 m | 春の情景、日本の公園、神社、川沿いの道など、リアル調にもスタイライズ調にも使えます。 | materials-008 |
| メタセコイアの樹皮（深い縦溝・茶） | `material/bark-metasequoia-deep-vertical-furrows-brown` | https://3d.freegameui.net/materials/bark-metasequoia-deep-vertical-furrows-brown | 26.8 MB（5 枚）、2048×2048 px、1 枚 1.94×1.94 m | 森や公園、庭園、並木道などの木の幹に使えるPBRテクスチャで、探索系やアドベンチャー、シミュレーションゲームの自然環境に向いています。 | materials-016 |
| マツの樹皮（灰色と橙の斑） | `material/bark-pine-plated-gray-orange-patches` | https://3d.freegameui.net/materials/bark-pine-plated-gray-orange-patches | 28.3 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 針葉樹林、山道、キャンプ場、高山や北国の風景に向いています。 | materials-011 |
| ケヤキのはがれる樹皮 | `material/bark-zelkova-flaking-gray-orange-patches` | https://3d.freegameui.net/materials/bark-zelkova-flaking-gray-orange-patches | 29.7 MB（5 枚）、2048×2048 px、1 枚 1.8×1.8 m | 日本の街並み、神社の境内、公園、田園風景に向いています。 | materials-002 |

### 地面・舗装 / アスファルト（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 古びたアスファルト | `material/asphalt-weathered` | https://3d.freegameui.net/materials/asphalt-weathered | 1.3 MB（3 枚）、2048×2048 px、1 枚 2×2 m | 道路や駐車場、路地、高速道路に向いています。 | materials-054 |
| 古びたアスファルト（無彩色） | `material/asphalt-weathered-neutral` | https://3d.freegameui.net/materials/asphalt-weathered-neutral | 20.9 MB（4 枚）、2048×2048 px、1 枚 4×4 m | 車道・駐車場の基本の路面（乾いた灰色）。AO なし | materials-024 |
| 雨に濡れた密粒度アスファルト | `material/asphalt-wet-rain-soaked-dense-graded` | https://3d.freegameui.net/materials/asphalt-wet-rain-soaked-dense-graded | 9.5 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 道路や駐車場、路地などの舗装に使えるPBRテクスチャで、雨の街並みや夜のドライブシーン、レースゲーム、都市のステージに向いています。 | materials-044 |
| 排水性アスファルト舗装 | `material/ground-porous-asphalt-drainage` | https://3d.freegameui.net/materials/ground-porous-asphalt-drainage | 12.0 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 幹線道路の排水性舗装。目の粗い路面 | materials-037 |

### 左官・外壁材 / 左官・土壁（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 白い漆喰風の外壁 | `material/building-stucco-white` | https://3d.freegameui.net/materials/building-stucco-white | 0.6 MB（3 枚）、2048×2048 px、1 枚 4×4 m | 住宅、店舗、塗り壁のファサード、町並みの環境に向いており、清潔感のあるマットな壁面で、リアル調にもスタイライズ調にも合います。 | materials-048 |
| 粗いピンクの漆喰 | `material/rough-plaster-pink` | https://3d.freegameui.net/materials/rough-plaster-pink | 0.6 MB（3 枚）、2048×2048 px、1 枚 4×4 m | やさしい色合いが、地中海風の家、パステルカラーの町、デフォルメされたファンタジー建築に合います。 | materials-030 |
| 粗いウォームグレーの漆喰 | `material/rough-plaster-warm-gray` | https://3d.freegameui.net/materials/rough-plaster-warm-gray | 21.4 MB（4 枚）、2048×2048 px、1 枚 4×4 m | モルタル壁・塀の代用（名前は漆喰。モルタルの材質は無かった）。AO なし | materials-023 |
| 磨いた黒漆喰の壁 | `material/wall-plaster-kuro-shikkui-polished-black` | https://3d.freegameui.net/materials/wall-plaster-kuro-shikkui-polished-black | 1.6 MB（3 枚）、2048×2048 px、1 枚 0.6×0.6 m | 日本の城や蔵、茶室、上質な和風インテリアなど、時代物やスタイライズ表現のシーンに適しています。 | materials-049 |

### 金属 / 真鍮・銅（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 緑青が流れた古い青銅 | `material/metal-bronze-aged-patina-green-streaked` | https://3d.freegameui.net/materials/metal-bronze-aged-patina-green-streaked | 7.2 MB（5 枚）、2048×2048 px、1 枚 0.5×0.5 m | 長く風雨にさらされた質感で、銅像・噴水・鐘・プレート・装飾・遺跡など、ファンタジーや歴史もの、屋外シーンのモデルに向いています。 | materials-048 |
| 緑青の酸化銅 | `material/metal-copper-oxidized-verdigris-accessory-panel` | https://3d.freegameui.net/materials/metal-copper-oxidized-verdigris-accessory-panel | 8.3 MB（5 枚）、2048×2048 px、1 枚 0.15×0.15 m | アクセサリー、装飾金具、バックル、留め具などの小物に向いています。 | materials-046 |
| 緑青の浮いた古い銅 | `material/metal-copper-patina-verdigris-gutter-chain-weathered` | https://3d.freegameui.net/materials/metal-copper-patina-verdigris-gutter-chain-weathered | 11.5 MB（5 枚）、2048×2048 px、1 枚 0.15×0.15 m | 屋根や雨樋、鎖樋、像、古い金具に向いています。 | materials-038 |
| 茶色い緑青の銅板網代壁 | `material/wall-copper-ajiro-kanban-brown-patina-folded-grid` | https://3d.freegameui.net/materials/wall-copper-ajiro-kanban-brown-patina-folded-grid | 9.8 MB（5 枚）、2048×2048 px、1 枚 0.72×0.72 m | 伝統的・レトロな日本の店構えや商店、ファサードに、手仕事の金属感を加えられます。 | materials-026 |

### 石・コンクリート / スレート・凝灰岩（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| スレート屋根 | `material/building-roof-slate` | https://3d.freegameui.net/materials/building-roof-slate | 7.8 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 伝統的な家屋、城、ヨーロッパの町、寺院、ファンタジーの村に向いており、暗く重なった石瓦の質感が欲しい写実的・歴史的な屋根や壁に使えます。 | materials-047 |
| チャコール色のスレート屋根 | `material/roof-slate-charcoal` | https://3d.freegameui.net/materials/roof-slate-charcoal | 19.2 MB（4 枚）、2048×2048 px、1 枚 4×4 m | 中世風の町、ファンタジーの村、ゴシックなシーン、リアルな住宅環境に向いています。 | materials-027 |
| 菱形スレート屋根（紫灰混色） | `material/roof-slate-diamond-pattern-mixed-purple-gray` | https://3d.freegameui.net/materials/roof-slate-diamond-pattern-mixed-purple-gray | 3.3 MB（5 枚）、2048×2048 px、1 枚 1.06×1.06 m | 城や屋敷、ヨーロッパ風の街並み、ファンタジーの村など、味のある石屋根が必要な背景に向いています。 | materials-019 |
| 屋根スレート（紫緑混在・長方形） | `material/roof-slate-rectangular-mixed-purple-green` | https://3d.freegameui.net/materials/roof-slate-rectangular-mixed-purple-green | 4.7 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 自然な色の揺らぎと落ち着いたマットな質感があり、城・館・教会・中世風の村やファンタジーの町並みの屋根に向いています。 | materials-035 |

### 石・コンクリート / 石積み・ブロック（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 建物基礎の石積み | `material/building-stone-base` | https://3d.freegameui.net/materials/building-stone-base | 2.0 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 基礎、土台、壁の根元に使え、町、村、歴史的な舞台、都市系のゲームレベルに、どっしりとして地に足のついたディテールを加えます。 | materials-060 |
| 割肌コンクリートブロック | `material/masonry-split-face-block` | https://3d.freegameui.net/materials/masonry-split-face-block | 11.2 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | 壁や塀、擁壁、基礎、設備棟などに使えます。 | materials-040 |
| 濡れた暗色の丸石畳 | `material/stone-cobblestone-wet-dark-rounded-sett` | https://3d.freegameui.net/materials/stone-cobblestone-wet-dark-rounded-sett | 20.1 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | 旧市街の路地や広場、中庭、城の通路など、ファンタジーや歴史もの、夜や雨のシーンに向いています。 | materials-026 |
| 風化した灰色の切石積み城壁 | `material/stone-masonry-castle-wall-rough-ashlar-weathered-gray` | https://3d.freegameui.net/materials/stone-masonry-castle-wall-rough-ashlar-weathered-gray | 26.7 MB（5 枚）、2048×2048 px、1 枚 2×2 m | 城や砦の外壁、塔、地下牢、遺跡などに使えるPBRテクスチャで、ファンタジーRPGや中世風、歴史ものの背景に向いています。 | materials-017 |

### ゴム・樹脂 / プラスチック（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 色あせた琥珀色の波板屋根 | `material/plastic-corrugated-roofing-amber-weathered-opaque` | https://3d.freegameui.net/materials/plastic-corrugated-roofing-amber-weathered-opaque | 0.3 MB（5 枚）、2048×2048 px、1 枚 0.91×0.91 m | 不透明で日焼けしたような質感があり、物置や車庫、屋台、路地裏の庇などに向いています。 | materials-003 |
| プラダン（段ボール状樹脂板） | `material/plastic-pp-corrugated-board` | https://3d.freegameui.net/materials/plastic-pp-corrugated-board | 0.7 MB（5 枚）、2048×2048 px、1 枚 1.82×1.82 m | 看板、仮設パネル、梱包材、工事用バリア、収納ボックスに使えます。 | materials-031 |
| 灰色の塩ビ管 | `material/plastic-pvc-pipe-gray` | https://3d.freegameui.net/materials/plastic-pvc-pipe-gray | 1.7 MB（5 枚）、2048×2048 px、1 枚 0.5×0.5 m | なめらかでつや消しの質感を持つ、グレーの塩ビ管PBRマテリアルです。 | materials-060 |
| 自販機の黒いプラスチック | `material/vending-black-plastic` | https://3d.freegameui.net/materials/vending-black-plastic | 3.1 MB（3 枚）、2048×2048 px、1 枚 0.25×0.25 m | 日本の街角やコンビニ周辺、駅など、丈夫な樹脂の質感が必要な機械や設備に使えます。 | materials-018 |

### その他 / 看板・掲示板（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 看板の下地パネル | `material/building-signboard-backplate` | https://3d.freegameui.net/materials/building-signboard-backplate | 2.3 MB（4 枚）、2048×2048 px、1 枚 1.2×1.2 m | 店先の看板、街の標識、ビルのファサードなど、町や都市のシーンで、文字やデカールの背後に置く丈夫で無地の板として使えます。 | materials-015 |
| 欠けたほうろう看板（クリーム×赤） | `material/enamel-signboard-weathered-chipped-cream-red` | https://3d.freegameui.net/materials/enamel-signboard-weathered-chipped-cream-red | 3.5 MB（4 枚）、2048×2048 px、1 枚 0.3×0.3 m | レトロな商店の看板、路地裏の小物、懐かしい街並みのプロップなどに向いています。 | materials-058 |
| マグネット式ホワイトボード | `material/whiteboard-surface-magnetic-matte-white` | https://3d.freegameui.net/materials/whiteboard-surface-magnetic-matte-white | 4.0 MB（3 枚）、2048×2048 px、1 枚 0.6×0.6 m | 教室やオフィス、会議室、学校のレベル、研修施設などに使えます。 | materials-020 |

### タイル・レンガ・瓦 / モザイクタイル（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 陶器のモザイクタイル | `material/building-ceramic-mosaic` | https://3d.freegameui.net/materials/building-ceramic-mosaic | 1.8 MB（3 枚）、2048×2048 px、1 枚 0.35×0.35 m | 建物の表面に使えるセラミックモザイクタイルのPBRテクスチャです。 | materials-013 |
| グレーの角モザイクタイル | `material/wall-tile-gray-square-mosaic` | https://3d.freegameui.net/materials/wall-tile-gray-square-mosaic | 3.0 MB（5 枚）、2048×2048 px、1 枚 0.99×0.99 m | 浴室、キッチン、プール、更衣室、駅構内など、モダンな室内の壁や床のPBRテクスチャとして使えます。 | materials-059 |
| 銭湯のモザイクタイル（青） | `material/wall-tile-sento-mosaic-blue` | https://3d.freegameui.net/materials/wall-tile-sento-mosaic-blue | 3.2 MB（5 枚）、2048×2048 px、1 枚 0.56×0.56 m | 涼しげな青いタイルは、浴場の壁やプール、浴室、レトロな室内によく合います。 | materials-017 |

### 木・竹 / 竹・籐（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 竹の網代編み | `material/wood-bamboo-ajiro-woven-strips-natural` | https://3d.freegameui.net/materials/wood-bamboo-ajiro-woven-strips-natural | 8.9 MB（5 枚）、2048×2048 px、1 枚 0.48×0.48 m | 日本家屋や茶室、旅館、レストラン、アジア風の時代物やファンタジーの舞台に向いています。 | materials-024 |
| 建仁寺垣の竹垣 | `material/wood-bamboo-kenninji-fence` | https://3d.freegameui.net/materials/wood-bamboo-kenninji-fence | 5.4 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 日本庭園、寺社や茶室の敷地、古い街並み、旅館の中庭などに向いています。 | materials-055 |
| 竹の集成フローリング（琥珀色） | `material/wood-bamboo-strand-woven-flooring-golden-amber` | https://3d.freegameui.net/materials/wood-bamboo-strand-woven-flooring-golden-amber | 2.5 MB（5 枚）、2048×2048 px、1 枚 0.9×0.9 m | モダンな住宅やカフェ、店舗、オフィスの床やカウンター、壁パネルのほか、エコ系やアジア風の室内シーンにも向いています。 | materials-059 |

### ゴム・樹脂 / シート・防水材（2 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 道路標識の反射シート | `material/road-sign-reflective-sheet` | https://3d.freegameui.net/materials/road-sign-reflective-sheet | 3.0 MB（4 枚）、2048×2048 px、1 枚 1×1 m | 交通標識、警告板、案内板、路側のマーカーなどに向いています。 | materials-050 |
| 塩ビシート防水の屋根 | `material/roof-pvc-sheet-waterproofing` | https://3d.freegameui.net/materials/roof-pvc-sheet-waterproofing | 2.9 MB（5 枚）、2048×2048 px、1 枚 2×2 m | モダンな商業ビル、集合住宅、工場の屋上に向いています。 | materials-059 |

### 木・竹 / デッキ・枕木（2 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日焼けした茶色のデッキ板 | `material/wood-deck-plank-sunfaded-brown` | https://3d.freegameui.net/materials/wood-deck-plank-sunfaded-brown | 9.6 MB（5 枚）、2048×2048 px、1 枚 0.88×0.88 m | 風化した質感で、屋外の床やボードウォーク、桟橋、テラス、ポーチに向いています。 | materials-044 |
| 隙間のあるパイン材パレット板 | `material/wood-pallet-slat-pine-gapped-400mm-four-90mm-boards-backed-gaps` | https://3d.freegameui.net/materials/wood-pallet-slat-pine-gapped-400mm-four-90mm-boards-backed-gaps | 7.0 MB（5 枚）、2048×2048 px、1 枚 0.4×0.4 m | 輸送用パレットや木箱、粗い作りのフェンス、倉庫のほか、実用的で飾り気のない木の表面が必要な工業系やポストアポカリプス系のシーンに向いています。 | materials-049 |

### ゴム・樹脂 / ビニル・FRP・塗り床（2 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| エポキシ塗装コンクリート床 | `material/floor-epoxy-coated-concrete` | https://3d.freegameui.net/materials/floor-epoxy-coated-concrete | 1.7 MB（5 枚）、2048×2048 px、1 枚 2×2 m | ガレージや倉庫、工場、作業場、研究室、現代的な地下室に向いています。 | materials-060 |
| 市松のPタイル床 | `material/floor-vinyl-tile-p-tile-checker` | https://3d.freegameui.net/materials/floor-vinyl-tile-p-tile-checker | 6.4 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | 日常的でリアルな室内の床PBRテクスチャとして使えます。 | materials-051 |

### 木・竹 / ヒノキ（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 淡い檜の建具枠 | `material/wood-hinoki-door-frame-trim-pale-clear-natural-finish` | https://3d.freegameui.net/materials/wood-hinoki-door-frame-trim-pale-clear-natural-finish | 5.8 MB（3 枚）、2048×2048 px、1 枚 0.15×0.3 m | 淡い色合いで、透明な自然仕上げのヒノキを表現したPBRマテリアルです。 | materials-054 |

### 金属 / ステンレス（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| サテンステンレス（無地） | `material/metal-stainless-plain-satin-silver` | https://3d.freegameui.net/materials/metal-stainless-plain-satin-silver | 51 KB（3 枚）、2048×2048 px、1 枚 0.5×0.5 m | ぎらつきを抑えた落ち着いた銀色の金属感があり、厨房機器、家電、手すり、パネル、工具、SFや工業系の小物に向いています。 | materials-001 |

### 石・コンクリート / 大理石・石灰岩（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 磨いた白い筋入り大理石カウンター | `material/stone-marble-white-veined-counter-polished-600mm-joint-free-polished` | https://3d.freegameui.net/materials/stone-marble-white-veined-counter-polished-600mm-joint-free-polished | 3.6 MB（4 枚）、2048×2048 px、1 枚 0.6×0.6 m | キッチンや浴室のカウンタートップ、高級感のある室内、ロビーの床、テーブル天板など、すっきり上品な建築シーンに向いています。 | materials-057 |

### 左官・外壁材 / 吹付仕上げ（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 吹き付けALCパネルの壁 | `material/wall-alc-panel-spray` | https://3d.freegameui.net/materials/wall-alc-panel-spray | 7.9 MB（5 枚）、2048×2048 px、1 枚 2.4×2.4 m | 日本のアパートや住宅、オフィス、小規模な商業ビルなど、町や都市のシーンに向いています。 | materials-041 |

### 地面・舗装 / 路面標示（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 横断歩道の路面標示塗料 | `material/crosswalk-thermoplastic` | https://3d.freegameui.net/materials/crosswalk-thermoplastic | 6.4 MB（4 枚）、2048×2048 px、1 枚 1×1 m | 都市や町、ドライブ系ゲームの道路・交差点・街路シーンで、リアルな路面標示を表現したいときに適しています。 | materials-051 |

### 木・竹 / 合板・集成材（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 古びたグレー合板パネル | `material/wood-weathered-plywood-loft-panel-gray` | https://3d.freegameui.net/materials/wood-weathered-plywood-loft-panel-gray | 5.9 MB（5 枚）、2048×2048 px、1 枚 0.6×0.6 m | ロフトの内装や作業場、納屋、路地裏の壁、木箱、素朴な小道具など、古びた木材の質感が欲しい場面に向いています。 | materials-037 |

### 石・コンクリート / テラゾー・人造石（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| チャコールのテラゾー床タイル | `material/floor-terrazzo-chip-charcoal-modular-600mm-flush-2mm-joint` | https://3d.freegameui.net/materials/floor-terrazzo-chip-charcoal-modular-600mm-flush-2mm-joint | 10.1 MB（5 枚）、2048×2048 px、1 枚 0.6×0.6 m | 現代的なロビーや店舗、美術館、駅、オフィスに向いています。 | materials-042 |

### 布・紙・皮革 / 紙・段ボール（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| クラフト段ボール | `material/paper-corrugated-cardboard-kraft` | https://3d.freegameui.net/materials/paper-corrugated-cardboard-kraft | 6.4 MB（5 枚）、2048×2048 px、1 枚 0.4×0.4 m | 配送用の箱、梱包材、木箱代わりの収納、倉庫の小物に使えます。 | materials-038 |

## デカール（透過 PNG）

### 標示・マーキング / 路面標示（53 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| ペンキ標識(迂回路矢印・橙白)decal | `decal/paint-stencil-arrow-detour-orange-white-night-20261020-170045` | https://3d.freegameui.net/decals/paint-stencil-arrow-detour-orange-white-night-20261020-170045 | 0.1 MB、1024×512 px、1 枚 2×1 m | フラットな印刷風のマーキングとして投影でき、道路や現場の標識として分かりやすく、障害物を避ける誘導にも役立ちます。 | decals-004 |
| 左折矢印 | `decal/road-arrow-left-turn-white` | https://3d.freegameui.net/decals/road-arrow-left-turn-white | 69 KB、512×1024 px、1 枚 1×2 m | アスファルトなどの路面に投影して使えます。 | decals-005 |
| 左折矢印 | `decal/road-arrow-left-turn-white-paint-decal` | https://3d.freegameui.net/decals/road-arrow-left-turn-white-paint-decal | 11 KB、916×2016 px、1 枚 2.29×5.04 m | アスファルトに投影して、交差点や市街地の左折レーンを示せます。 | decals-005 |
| 直進・左折矢印 | `decal/road-arrow-straight-left-white` | https://3d.freegameui.net/decals/road-arrow-straight-left-white | 8 KB、512×1024 px、1 枚 1×2 m | やや白っぽい塗料の質感で、アスファルトに平らに投影して使えます。 | decals-005 |
| 直進・左折矢印 | `decal/road-arrow-straight-left-white-paint-decal` | https://3d.freegameui.net/decals/road-arrow-straight-left-white-paint-decal | 15 KB、1096×2016 px、1 枚 2.74×5.04 m | 直進と左折ができるレーンを示し、アスファルトにきれいに投影できます。 | decals-005 |
| 直進矢印 | `decal/road-arrow-straight-white` | https://3d.freegameui.net/decals/road-arrow-straight-white | 66 KB、512×1024 px、1 枚 1×2 m | 市街地の道路、交差点、駐車場、レーシングコース、都市レベルなど、車線の案内表示が必要なシーンに向いています。 | decals-005 |
| 直進矢印 | `decal/road-arrow-straight-white-paint-decal` | https://3d.freegameui.net/decals/road-arrow-straight-white-paint-decal | 8 KB、496×2016 px、1 枚 1.24×5.04 m | アスファルトに投影して、道路や交差点の直進レーンを示せます。 | decals-005 |
| 自転車ナビライン（青矢羽根） | `decal/road-bicycle-lane-blue-navi-paint-decal` | https://3d.freegameui.net/decals/road-bicycle-lane-blue-navi-paint-decal | 5 KB、496×616 px、1 枚 1.24×1.54 m | きれいな塗装の質感で、道路に投影すると自転車が通る走行位置を示せます。 | decals-005 |
| 自転車マーク | `decal/road-bicycle-symbol-white` | https://3d.freegameui.net/decals/road-bicycle-symbol-white | 82 KB、1024×1024 px、1 枚 2×2 m | 路面に投影して使う、白っぽい自転車マークのデカールです。 | decals-005 |
| 自転車マーク | `decal/road-bicycle-symbol-white-paint-decal` | https://3d.freegameui.net/decals/road-bicycle-symbol-white-paint-decal | 11 KB、616×362 px、1 枚 1.54×0.91 m | アスファルトに投影して、自転車レーンや自転車の通行帯を示せます。 | decals-005 |
| バス停留所の白い枠標示 | `decal/road-bus-stop-zone-hatch-white-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-bus-stop-zone-hatch-white-pigment-015110-20261008 | 20 KB、1024×512 px、1 枚 2×1 m | 縁石沿いの道路に投影して、バスが停車する場所を表現できます。 | decals-005 |
| 中央線（白破線） | `decal/road-center-line-white-dashed-paint-decal` | https://3d.freegameui.net/decals/road-center-line-white-dashed-paint-decal | 2 KB、6016×76 px、1 枚 15.04×0.19 m | アスファルトに沿って投影し、市街地の道路や幹線道路の車線を区切れます。 | decals-005 |
| 黄色の中央線（追越禁止） | `decal/road-center-line-yellow-solid-paint-decal` | https://3d.freegameui.net/decals/road-center-line-yellow-solid-paint-decal | 1 KB、2416×76 px、1 枚 6.04×0.19 m | アスファルト道路の中央に沿って投影して使います。 | decals-005 |
| 横断歩道（ゼブラ・幅4m） | `decal/road-crosswalk-zebra-4m-narrow-paint-decal` | https://3d.freegameui.net/decals/road-crosswalk-zebra-4m-narrow-paint-decal | 10 KB、1616×1216 px、1 枚 4.04×3.04 m | コンパクトな構成なので、細い道や狭い交差点にも合います。 | decals-005 |
| 横断歩道（ゼブラ・幅6m） | `decal/road-crosswalk-zebra-6m-paint-decal` | https://3d.freegameui.net/decals/road-crosswalk-zebra-6m-paint-decal | 13 KB、2356×1216 px、1 枚 5.89×3.04 m | アスファルトに投影して、大きな通りでも歩行者の渡る場所をはっきり示せます。 | decals-005 |
| 縁石の黄色い駐停車禁止線 | `decal/road-curb-yellow-no-parking-line-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-curb-yellow-no-parking-line-pigment-015110-20261008 | 25 KB、1024×512 px、1 枚 2×1 m | 縁石の縁に沿って投影し、駐停車の規制を示せます。 | decals-005 |
| 横断歩道予告の菱形 | `decal/road-diamond-ahead-marking` | https://3d.freegameui.net/decals/road-diamond-ahead-marking | 93 KB、512×1024 px、1 枚 1×2 m | フラットな塗装風の絵柄で、アスファルトの路面に投影して使えます。 | decals-004 |
| 横断歩道予告の菱形 | `decal/road-diamond-ahead-marking-paint-decal` | https://3d.freegameui.net/decals/road-diamond-ahead-marking-paint-decal | 12 KB、616×1216 px、1 枚 1.54×3.04 m | 日本の街路、都市の交差点、ドライブゲームや街づくりゲームに合います。 | decals-005 |
| 車道外側線（白実線） | `decal/road-edge-line-white-continuous-paint-decal` | https://3d.freegameui.net/decals/road-edge-line-white-continuous-paint-decal | 1 KB、2416×76 px、1 枚 6.04×0.19 m | アスファルト道路の路肩に沿って投影し、走行車線を区切れます。 | decals-005 |
| 路面標示 合流矢印（白・擦れ） | `decal/road-marking-arrow-merge-white-worn-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-arrow-merge-white-worn-night-20261012-135212 | 0.3 MB、1024×1024 px、1 枚 2×2 m | アスファルトに投影して、車線が合流する場所を示せます。 | decals-004 |
| 路面標示 右折矢印（白・新品） | `decal/road-marking-arrow-right-turn-white-fresh-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-arrow-right-turn-white-fresh-night-20261012-135212 | 0.2 MB、1024×1024 px、1 枚 2×2 m | アスファルトに投影して、交差点の右折レーンを示せます。 | decals-004 |
| 路面標示 直進+右折複合矢印（黄・新品） | `decal/road-marking-arrow-straight-right-combo-yellow-fresh-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-arrow-straight-right-combo-yellow-fresh-night-20261012-135212 | 0.3 MB、1024×1024 px、1 枚 2×2 m | アスファルトに投影して、街中の道路や交差点、駐車場、ドライブゲームや都市シーンに使えます。 | decals-004 |
| 路面標示 Uターン矢印（白・薄れ） | `decal/road-marking-arrow-u-turn-white-faded-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-arrow-u-turn-white-faded-night-20261012-135212 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 塗装が薄れた使用感があり、古い市街地の道路にリアルな雰囲気を加えます。 | decals-003 |
| 路面標示「BUS ONLY」（通常書体・赤・新品） | `decal/road-marking-bus-only-text-red-fresh-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-bus-only-text-red-fresh-night-20261012-135212 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 新品のような鮮やかな塗装で、アスファルトに投影すれば街中のバス専用レーンを表現できます。 | decals-004 |
| 路面標示「FIRE LANE」（縦長引き伸ばし書体・赤・擦れ） | `decal/road-marking-fire-lane-text-stretched-red-worn-night-20261012-150558` | https://3d.freegameui.net/decals/road-marking-fire-lane-text-stretched-red-worn-night-20261012-150558 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 擦れた塗装が使い込まれた雰囲気を出し、駐車場や裏路地、建物の前の路面に合います。 | decals-004 |
| 路面標示「徐行」（通常書体・新品に近い黄色） | `decal/road-marking-jokou-kanji-yellow-fresh-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-jokou-kanji-yellow-fresh-night-20261012-135212 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 新品に近い黄色の塗装で、アスファルトに投影して使います。 | decals-004 |
| 路面標示「KEEP CLEAR」（通常書体・白・擦れ） | `decal/road-marking-keep-clear-text-white-worn-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-keep-clear-text-white-worn-night-20261012-135212 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 擦れて使い込まれた質感があり、交差点や車庫の出入口、にぎやかな市街地の道路に合います。 | decals-004 |
| 道路標示の塗料摩耗 | `decal/road-marking-paint-wear` | https://3d.freegameui.net/decals/road-marking-paint-wear | 0.6 MB、1024×1024 px、1 枚 2×2 m | きれいすぎる塗装に重ねて投影すると、アスファルトに経年の風合いを加えられます。 | decals-002 |
| 路面標示（観覧施設の来場者整列ライン・矢印） | `decal/road-marking-park-queue-line-castle-entrance` | https://3d.freegameui.net/decals/road-marking-park-queue-line-castle-entrance | 8 KB、1024×512 px、1 枚 2×1 m | 白いフラットな塗装の見た目で、城の入口やテーマパーク、観光施設の舗装面に投影して、行列や順路を表すシーンに使えます。 | decals-005 |
| 路面標示 駐車番号「A-07」（黄・新品） | `decal/road-marking-parking-stall-number-a07-yellow-fresh-night-20261012-150558` | https://3d.freegameui.net/decals/road-marking-parking-stall-number-a07-yellow-fresh-night-20261012-150558 | 0.1 MB、1024×512 px、1 枚 2×1 m | 都市やドライブ系のレベル装飾に便利です。 | decals-004 |
| 路面標示「PEDESTRIAN」（通常書体・白・擦れ） | `decal/road-marking-pedestrian-text-white-worn-night-20261012-150558` | https://3d.freegameui.net/decals/road-marking-pedestrian-text-white-worn-night-20261012-150558 | 73 KB、1024×512 px、1 枚 2×1 m | 塗装が擦れて薄れており、横断歩道の手前や歩行者との共用路、にぎやかな市街地に合います。 | decals-005 |
| 路面標示「P」駐車マーク（白・擦れ） | `decal/road-marking-pictogram-parking-p-white-worn-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-pictogram-parking-p-white-worn-night-20261012-135212 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 擦れた使用感があり、駐車場やガレージ、路肩の駐車スペース、市街地の道路に使えます。 | decals-003 |
| 路面標示 歩行者ピクトグラム（白・新品） | `decal/road-marking-pictogram-pedestrian-white-fresh-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-pictogram-pedestrian-white-fresh-night-20261012-135212 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 新品に近いきれいな塗装で、横断歩道や歩行者共用路、広場、駐車場まわりに合います。 | decals-004 |
| 路面標示 車椅子マーク駐車区画（青・新品） | `decal/road-marking-pictogram-wheelchair-blue-fresh-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-pictogram-wheelchair-blue-fresh-night-20261012-135212 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 新品のようなきれいな塗装で、駐車場や建物の入口、駅、公共施設に合います。 | decals-003 |
| 路面標示「SCHOOL」（通常書体・黄色・一部剥げ） | `decal/road-marking-school-text-yellow-chipped-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-school-text-yellow-chipped-night-20261012-135212 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 塗装が一部欠けて剥げており、スクールゾーンや住宅街、近隣の道路に合います。 | decals-004 |
| 路面標示「SLOW DOWN」（縦長引き伸ばし書体・白・新品） | `decal/road-marking-slow-down-text-white-fresh-night-20261012-150558` | https://3d.freegameui.net/decals/road-marking-slow-down-text-white-fresh-night-20261012-150558 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 住宅街や駐車場、市街地の道路など、ドライブ系やオープンワールドゲームに向いています。 | decals-004 |
| 路面標示「SLOW」（縦長引き伸ばし書体・薄れた白） | `decal/road-marking-slow-text-faded-white-stretched-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-slow-text-faded-white-stretched-night-20261012-135212 | 0.7 MB、1024×1024 px、1 枚 2×2 m | 塗装が薄れて経年感があり、住宅街の道路や横断箇所の手前に合います。 | decals-002 |
| 路面標示 速度表示「30」（白・新品） | `decal/road-marking-speed-30-white-fresh-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-speed-30-white-fresh-night-20261012-135212 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 新品に近いきれいな塗装で、住宅街や市街地の道路、駐車エリアに合います。 | decals-003 |
| 路面標示 速度表示「50」（白・擦れ） | `decal/road-marking-speed-50-white-worn-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-speed-50-white-worn-night-20261012-135212 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 擦れた使用感があり、幹線道路や市街地、高速道路などに合います。 | decals-002 |
| 路面標示「STOP」（縦長引き伸ばし書体・新品白） | `decal/road-marking-stop-text-stretched-white-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-stop-text-stretched-white-night-20261012-135212 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 交差点や私道の出口、駐車場の出口などに合います。 | decals-002 |
| 路面標示「TAXI」（縦長引き伸ばし書体・黄・新品） | `decal/road-marking-taxi-text-stretched-yellow-fresh-night-20261012-150558` | https://3d.freegameui.net/decals/road-marking-taxi-text-stretched-yellow-fresh-night-20261012-150558 | 0.3 MB、1024×1024 px、1 枚 2×2 m | タクシー乗り場や駅前ロータリー、空港、市街地の道路に合います。 | decals-004 |
| 路面標示「止まれ」（通常書体・擦れて薄い白） | `decal/road-marking-tomare-kanji-worn-white-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-tomare-kanji-worn-white-night-20261012-135212 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 白い塗装が擦れて薄れており、交差点や住宅街の細い道など日本の街並みに合います。 | decals-002 |
| 駐車枠の白線 | `decal/road-parking-bay-lines-paint-decal` | https://3d.freegameui.net/decals/road-parking-bay-lines-paint-decal | 28 KB、3056×2056 px、1 枚 7.64×5.14 m | 路面に投影するだけで、駐車場やガレージ、道路脇の駐車スペースを手早く配置できます。 | decals-005 |
| 路側帯の白線と点線 | `decal/road-pedestrian-zone-yellow-edge` | https://3d.freegameui.net/decals/road-pedestrian-zone-yellow-edge | 57 KB、1024×512 px、1 枚 2×1 m | アスファルトに投影して使えます。 | decals-005 |
| 路側帯の白線と点線 | `decal/road-pedestrian-zone-yellow-edge-paint-decal` | https://3d.freegameui.net/decals/road-pedestrian-zone-yellow-edge-paint-decal | 2 KB、2416×172 px、1 枚 6.04×0.43 m | 路面に投影して、歩行者用の帯が車道の脇に続く細い住宅街や町の道路を表現できます。 | decals-005 |
| ハンプの白い山形標示 | `decal/road-speed-hump-chevron-white-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-speed-hump-chevron-white-pigment-015110-20261008 | 43 KB、1024×512 px、1 枚 2×1 m | 道路のハンプ（段差）に描かれる白い山形標示の、使い込まれた風合いのデカールです。 | decals-005 |
| 自転車の停止線（二段） | `decal/road-stop-line-double-bicycle-paint-decal` | https://3d.freegameui.net/decals/road-stop-line-double-bicycle-paint-decal | 5 KB、1216×976 px、1 枚 3.04×2.44 m | 交差点のアスファルトに投影して、それらしい標示を加えられます。 | decals-005 |
| 停止線（白実線・幅45cm） | `decal/road-stop-line-single-white-paint-decal` | https://3d.freegameui.net/decals/road-stop-line-single-white-paint-decal | 1 KB、1216×196 px、1 枚 3.04×0.49 m | 交差点や横断歩道の手前のアスファルトに投影して、車両の停止位置を示せます。 | decals-003 |
| 導流帯（斜線のゼブラ） | `decal/road-zebra-guide-zone-diagonal-night-20261211-170047` | https://3d.freegameui.net/decals/road-zebra-guide-zone-diagonal-night-20261211-170047 | 0.2 MB、512×1024 px、1 枚 1×2 m | アスファルトに投影して、交差点やランプ、駐車場の出入口などの進入禁止エリアを表現できます。 | decals-004 |
| 導流帯（斜線のゼブラ） | `decal/road-zebra-guide-zone-diagonal-paint-decal` | https://3d.freegameui.net/decals/road-zebra-guide-zone-diagonal-paint-decal | 65 KB、1216×3216 px、1 枚 3.04×8.04 m | 交差点や中央分離帯、車線の分岐部のアスファルトに投影して、車の流れを誘導する標示を作れます。 | decals-005 |
| 路面標示（ホーム床の乗車位置番号「3」と矢印・黄） | `decal/roadmark-platform-boarding-position-number` | https://3d.freegameui.net/decals/roadmark-platform-boarding-position-number | 60 KB、1024×1024 px、1 枚 2×2 m | 日本の駅やホーム、通勤風景などの鉄道・都市シーンで、乗車待ちの位置を示す路面標示として使えます。 | decals-005 |
| 路面標示（ホーム端の停止線・黄色い帯と内側向き矢印） | `decal/roadmark-platform-edge-stop-line-caution` | https://3d.freegameui.net/decals/roadmark-platform-edge-stop-line-caution | 4 KB、1024×512 px、1 枚 2×1 m | ホームの床や通路、タイル面に投影すれば、日本の駅や通勤シーン、都市レベル、シミュレーションゲームのリアルな安全表示として使えます。 | decals-005 |
| 点字ブロック（点状・警告） | `decal/sidewalk-tactile-paving-yellow-dots-pigment-015110-20261008` | https://3d.freegameui.net/decals/sidewalk-tactile-paving-yellow-dots-pigment-015110-20261008 | 0.1 MB、1024×1024 px、1 枚 2×2 m | 横断歩道、階段、ホーム端付近の舗装に投影して、町や都市のシーンに本物らしいバリアフリーの細部を加えられます。 | decals-004 |

### 看板・ロゴ / 注意・案内の看板（47 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 工事看板・遊具修理中（通行注意） | `decal/construction-sign-schoolyard-equipment-under-repair` | https://3d.freegameui.net/decals/construction-sign-schoolyard-equipment-under-repair | 0.4 MB、1024×512 px、1 枚 2×1 m | 看板板やバリケード、フェンスなどに投影して使えます。 | decals-004 |
| 消火栓看板・校庭備付け消火器の場所 | `decal/evacuation-sign-fire-extinguisher-location-schoolyard` | https://3d.freegameui.net/decals/evacuation-sign-fire-extinguisher-location-schoolyard | 0.2 MB、1024×512 px、1 枚 2×1 m | フラットな印刷風の仕上がりで、看板板や柱、壁、フェンスなどに投影して使えます。 | decals-004 |
| 注意看板（整備中・通行止め） | `decal/notice-board-castle-closed-for-maintenance` | https://3d.freegameui.net/decals/notice-board-castle-closed-for-maintenance | 0.2 MB、1024×512 px、1 枚 2×1 m | 看板板やバリケードに投影すると、アトラクションや乗り物を閉鎖している様子を表現できます。 | decals-004 |
| 案内看板（迷子案内所・迷子のお知らせ） | `decal/notice-board-castle-lost-child-information` | https://3d.freegameui.net/decals/notice-board-castle-lost-child-information | 30 KB、1024×512 px、1 枚 2×1 m | 公園の入口やインフォメーションブース、施設の一角にある看板面に貼って使えます。 | decals-005 |
| 注意看板（観覧施設の立入禁止、ロープ柵用） | `decal/notice-board-castle-no-entry-rope-barrier` | https://3d.freegameui.net/decals/notice-board-castle-no-entry-rope-barrier | 0.1 MB、1024×512 px、1 枚 2×1 m | ロープ柵に付ける看板面として、待機列やフェンス、立入制限エリアに使えます。 | decals-004 |
| 注意看板（撮影マナー・三脚・ドローン使用禁止） | `decal/notice-board-castle-photo-no-tripod-drone` | https://3d.freegameui.net/decals/notice-board-castle-photo-no-tripod-drone | 37 KB、1024×512 px、1 枚 2×1 m | アトラクションや城跡、観光地の看板面に貼ると、それらしいルール表示を加えられます。 | decals-005 |
| 案内看板（撮影スポット・順路の矢印） | `decal/notice-board-castle-photo-spot-arrow-printed` | https://3d.freegameui.net/decals/notice-board-castle-photo-spot-arrow-printed | 22 KB、1024×512 px、1 枚 2×1 m | 看板面や掲示板に貼って、来場者を順路へ導く表示にできます。 | decals-005 |
| 案内看板（休憩所・ベンチエリアの案内） | `decal/notice-board-castle-rest-bench-area` | https://3d.freegameui.net/decals/notice-board-castle-rest-bench-area | 0.4 MB、1024×512 px、1 枚 2×1 m | テーマパークやアトラクション、観光地の掲示板や案内板に貼って使えます。 | decals-004 |
| 注意看板（ペンキ塗装中・お手を触れないでください） | `decal/notice-board-castle-wet-paint-caution` | https://3d.freegameui.net/decals/notice-board-castle-wet-paint-caution | 34 KB、1024×512 px、1 枚 2×1 m | 公園アトラクションやメンテナンスエリアの看板面、バリア、ボードに貼って使えます。 | decals-005 |
| 案内看板（車椅子・ベビーカー用通路の案内） | `decal/notice-board-castle-wheelchair-stroller-route` | https://3d.freegameui.net/decals/notice-board-castle-wheelchair-stroller-route | 0.2 MB、1024×512 px、1 枚 2×1 m | 公園やアトラクション、公共施設の看板面や掲示板に貼って使えます。 | decals-004 |
| 案内看板(お手洗い・多目的トイレ方向案内プレート) | `decal/sign-restroom-multipurpose-direction-arrow` | https://3d.freegameui.net/decals/sign-restroom-multipurpose-direction-arrow | 35 KB、1024×512 px、1 枚 2×1 m | 矢印つきのプレートを看板パネルや壁、吊り下げ板に投影して使えます。 | decals-005 |
| 注意看板（フォークリフト通行・市場倉庫・黄）decal | `decal/signboard-caution-forklift-warehouse-produce-yellow` | https://3d.freegameui.net/decals/signboard-caution-forklift-warehouse-produce-yellow | 25 KB、1024×512 px、1 枚 2×1 m | 壁や柱、看板パネルに投影して、物流や青果の取り扱い空間の作業エリアを示せます。 | decals-005 |
| 工事看板（「工事中」とお辞儀する作業員のピクト・黄と白） | `decal/signboard-construction-work-in-progress-push-20261031` | https://3d.freegameui.net/decals/signboard-construction-work-in-progress-push-20261031 | 27 KB、512×1024 px、1 枚 1×2 m | 道路工事や建設現場のフェンス、バリケード、看板パネルに投影して使えます。 | decals-004 |
| 注意看板（宅配ボックスをご利用ください） | `decal/signboard-delivery-box-please-use` | https://3d.freegameui.net/decals/signboard-delivery-box-please-use | 0.3 MB、1024×512 px、1 枚 2×1 m | 住宅やマンションの門、ドア、壁、郵便受けまわりに投影して使えます。 | decals-004 |
| 避難場所看板（緑地に白文字「避難場所」とピクト・架空の公園名） | `decal/signboard-evacuation-area-green-push-20261031` | https://3d.freegameui.net/decals/signboard-evacuation-area-green-push-20261031 | 27 KB、1024×512 px、1 枚 2×1 m | 公園や公共スペースのポール、フェンス、看板パネルに投影して使えます。 | decals-005 |
| 避難場所看板（緑地に白文字「避難場所」・架空の駅前広場名） | `decal/signboard-evacuation-area-station-plaza` | https://3d.freegameui.net/decals/signboard-evacuation-area-station-plaza | 0.4 MB、1024×1024 px、1 枚 2×2 m | 駅前や広場まわりの看板面や壁に投影して使えます。 | decals-003 |
| 消火栓看板（市場バックヤード・赤）decal | `decal/signboard-fire-hydrant-market-backyard-red` | https://3d.freegameui.net/decals/signboard-fire-hydrant-market-backyard-red | 34 KB、1024×1024 px、1 枚 2×2 m | 搬入路や保管エリア付近の壁、ポスト、看板パネルに投影して使えます。 | decals-005 |
| 消火栓看板（赤地に白文字「消火栓」・縦長） | `decal/signboard-fire-hydrant-red-vertical-push-20261031` | https://3d.freegameui.net/decals/signboard-fire-hydrant-red-vertical-push-20261031 | 21 KB、512×1024 px、1 枚 1×2 m | 道路や建物わきのポールや壁、細長い看板パネルに投影して使えます。 | decals-005 |
| 注意看板（火の元確認・防火のお願い） | `decal/signboard-fire-prevention-reminder` | https://3d.freegameui.net/decals/signboard-fire-prevention-reminder | 0.3 MB、1024×512 px、1 枚 2×1 m | 住宅の玄関まわりやアパート、住宅街の背景づくりに適しており、生活シミュレーションやアドベンチャー、ホラーゲームの環境演出にも使えます。 | decals-004 |
| 注意看板（ごみ集積所・収集日のご案内） | `decal/signboard-garbage-collection-day-notice` | https://3d.freegameui.net/decals/signboard-garbage-collection-day-notice | 0.1 MB、1024×512 px、1 枚 2×1 m | 住宅街の路地や玄関まわり、集合住宅の周辺などに貼ると、暮らしの気配がある町並みを演出できます。 | decals-004 |
| 案内看板（避難経路図・架空のフロア平面と現在地・緑の矢印） | `decal/signboard-guide-evacuation-route-floor-map` | https://3d.freegameui.net/decals/signboard-guide-evacuation-route-floor-map | 0.4 MB、1024×512 px、1 枚 2×1 m | 公共施設の廊下の壁やロビー、看板パネルに投影して使えます。 | decals-003 |
| 案内看板（「防火戸・常時閉鎖にご協力ください」・ドアのピクトと禁止の斜線・赤×白） | `decal/signboard-guide-fire-door-keep-closed` | https://3d.freegameui.net/decals/signboard-guide-fire-door-keep-closed | 35 KB、1024×512 px、1 枚 2×1 m | オフィス、廊下、階段、工場、学校などの扉や壁、掲示板に貼って、安全表示のリアルな雰囲気を加えたいシーンに向いています。 | decals-005 |
| 案内看板（「消火器」・赤地に白文字と消火器のピクト・壁付けの横長） | `decal/signboard-guide-fire-extinguisher-red` | https://3d.freegameui.net/decals/signboard-guide-fire-extinguisher-red | 0.3 MB、1024×512 px、1 枚 2×1 m | 廊下の壁や設備キャビネットのそばに投影して使えます。 | decals-004 |
| 案内看板（「多目的トイレ」・車椅子とおむつ替えとオストメイトのピクト・白×紺） | `decal/signboard-guide-multipurpose-restroom` | https://3d.freegameui.net/decals/signboard-guide-multipurpose-restroom | 0.4 MB、1024×512 px、1 枚 2×1 m | トイレのドアや近くの壁に投影して使えます。 | decals-003 |
| 案内看板（「構内禁煙」・赤い禁煙ピクトと白地・壁付けの横長） | `decal/signboard-guide-no-smoking-premises` | https://3d.freegameui.net/decals/signboard-guide-no-smoking-premises | 85 KB、1024×512 px、1 枚 2×1 m | 駅、オフィス、工場、店舗の入口、病院、学校などの町並みや屋内シーンに、リアルな生活感のある標識を加えられます。 | decals-005 |
| 案内看板（券売機でお求めください・麺類店・青）decal | `decal/signboard-guide-noodle-shop-ticket-machine-blue` | https://3d.freegameui.net/decals/signboard-guide-noodle-shop-ticket-machine-blue | 0.4 MB、1024×512 px、1 枚 2×1 m | 麺類店の入口に使える、券売機での購入を案内する青と白の案内看板デカールです。 | decals-004 |
| 案内看板（「お静かに」・電話のピクトに斜線・緑×白の小型プレート） | `decal/signboard-guide-quiet-please-phone-slash` | https://3d.freegameui.net/decals/signboard-guide-quiet-please-phone-slash | 0.4 MB、1024×512 px、1 枚 2×1 m | 図書館や病院、待合室、オフィスなどの壁や扉に貼る注意サインとして、日本の現代的な屋内シーンづくりに向いています。 | decals-003 |
| 案内看板（「カードをタッチしてください」・カードと読み取り機のピクト・白×紺） | `decal/signboard-guide-touch-card-entry` | https://3d.freegameui.net/decals/signboard-guide-touch-card-entry | 0.3 MB、1024×512 px、1 枚 2×1 m | カードと読み取り機のピクトグラム付きで、入口の壁やゲート、読み取り機のパネルに投影して使えます。 | decals-004 |
| 注意看板（ご用の方はインターホンを） | `decal/signboard-intercom-please-use-doorbell` | https://3d.freegameui.net/decals/signboard-intercom-please-use-doorbell | 0.3 MB、1024×512 px、1 枚 2×1 m | 門や玄関ドア、玄関脇の壁に投影して使えます。 | decals-004 |
| 注意看板（地域防犯パトロール実施中） | `decal/signboard-neighborhood-patrol-active` | https://3d.freegameui.net/decals/signboard-neighborhood-patrol-active | 20 KB、1024×512 px、1 枚 2×1 m | 門や塀、電柱、住宅の壁などに投影できます。 | decals-005 |
| 注意看板（訪問販売・勧誘お断り） | `decal/signboard-no-solicitation-sales-refused` | https://3d.freegameui.net/decals/signboard-no-solicitation-sales-refused | 0.3 MB、1024×512 px、1 枚 2×1 m | 玄関ドアや門、郵便受け、住宅の壁に投影して使えます。 | decals-004 |
| 注意看板（「犬のフンは持ち帰りましょう」・犬のピクト・緑と白） | `decal/signboard-notice-dog-waste-manners` | https://3d.freegameui.net/decals/signboard-notice-dog-waste-manners | 0.3 MB、512×1024 px、1 枚 1×2 m | フェンスやポール、壁、公園の看板などに投影できます。 | decals-004 |
| 注意看板（「ポイ捨て禁止」・手と空き缶のピクトに斜線） | `decal/signboard-notice-no-littering` | https://3d.freegameui.net/decals/signboard-notice-no-littering | 0.7 MB、1024×1024 px、1 枚 2×2 m | 壁、ポール、フェンス、公園や街路の設備に投影して使えます。 | decals-002 |
| 注意看板（「構内禁煙」・赤い禁煙ピクトと白地） | `decal/signboard-notice-no-smoking-station-concourse` | https://3d.freegameui.net/decals/signboard-notice-no-smoking-station-concourse | 0.6 MB、1024×1024 px、1 枚 2×2 m | ホーロー看板やビニールシートのような印刷面で、看板や壁面、柱に投影して使えます。 | decals-002 |
| 注意看板（「無断駐車禁止」・白地に赤と黒の文字） | `decal/signboard-notice-no-unauthorized-parking-push-20261031` | https://3d.freegameui.net/decals/signboard-notice-no-unauthorized-parking-push-20261031 | 24 KB、1024×512 px、1 枚 2×1 m | フェンスや壁、門、看板プレートに投影して使えます。 | decals-005 |
| 注意看板（住宅街・ペットのフン持ち帰りのお願い） | `decal/signboard-notice-pet-waste-cleanup-residential` | https://3d.freegameui.net/decals/signboard-notice-pet-waste-cleanup-residential | 33 KB、1024×512 px、1 枚 2×1 m | 印刷インクのようなフラットな質感で、支柱や塀、壁、街路設備の看板面に貼って使えます。 | decals-005 |
| 注意看板（「ホームドア作動中 ご注意ください」・黄地に警告ピクト） | `decal/signboard-notice-platform-door-caution` | https://3d.freegameui.net/decals/signboard-notice-platform-door-caution | 71 KB、512×1024 px、1 枚 1×2 m | ホームドアや柱、柵に貼って駅のシーンを演出できます。 | decals-005 |
| 注意看板（住宅街・私道につき関係者以外立入禁止） | `decal/signboard-notice-private-road-no-entry` | https://3d.freegameui.net/decals/signboard-notice-private-road-no-entry | 0.5 MB、1024×512 px、1 枚 2×1 m | 壁やフェンス、門柱などに投影して、住宅街らしい注意書きを手軽に加えられます。 | decals-003 |
| 案内看板（住宅街・ごみ収集日のお知らせプレート） | `decal/signboard-notice-recycling-day-schedule-house` | https://3d.freegameui.net/decals/signboard-notice-recycling-day-schedule-house | 44 KB、1024×1024 px、1 枚 2×2 m | 紺・水色・白でまとめた平らな印刷調のデザインで、看板板や支柱に投影して使えます。 | decals-005 |
| 注意看板（「関係者以外立入禁止」・白地に赤と黒の文字） | `decal/signboard-notice-staff-only-keep-out` | https://3d.freegameui.net/decals/signboard-notice-staff-only-keep-out | 0.3 MB、1024×512 px、1 枚 2×1 m | ドアや門、フェンス、バックヤードの壁に貼って立入禁止区域を表現できます。 | decals-004 |
| 注意看板（「とびだし注意」・子どものピクト・黄色） | `decal/signboard-notice-watch-for-children-push-20261031` | https://3d.freegameui.net/decals/signboard-notice-watch-for-children-push-20261031 | 34 KB、512×1024 px、1 枚 1×2 m | 道路や学校、住宅街付近のポール、フェンス、壁に投影して使えます。 | decals-005 |
| 注意看板（住宅街・子供飛び出し注意） | `decal/signboard-notice-watch-for-children-residential` | https://3d.freegameui.net/decals/signboard-notice-watch-for-children-residential | 0.3 MB、512×1024 px、1 枚 1×2 m | 電柱や塀、看板パネルに貼って使えます。 | decals-004 |
| 案内看板（配送車優先・荷降ろし場・白）decal | `decal/signboard-parking-delivery-vehicle-priority-white` | https://3d.freegameui.net/decals/signboard-parking-delivery-vehicle-priority-white | 0.3 MB、1024×512 px、1 枚 2×1 m | 壁や柱、フェンス、看板パネルに投影して使え、街並みや商店街、駐車場、物流ヤードなどのシーンに向いています。 | decals-004 |
| 駐車場看板（「P 月極駐車場」・青地に白文字） | `decal/signboard-parking-monthly-blue-p-push-20261031` | https://3d.freegameui.net/decals/signboard-parking-monthly-blue-p-push-20261031 | 16 KB、512×1024 px、1 枚 1×2 m | 看板プレートやフェンス、壁に貼って小さな駐車場を演出できます。 | decals-005 |
| 駐車場看板（農産物直売所・青・架空台数）decal | `decal/signboard-parking-roadside-farm-stand-blue` | https://3d.freegameui.net/decals/signboard-parking-roadside-farm-stand-blue | 15 KB、1024×512 px、1 枚 2×1 m | 田舎道沿いの看板やポール、直売所や農村の駐車場に使えます。 | decals-005 |
| 注意看板（防犯カメラ作動中） | `decal/signboard-security-camera-in-operation` | https://3d.freegameui.net/decals/signboard-security-camera-in-operation | 0.2 MB、1024×512 px、1 枚 2×1 m | 住宅や店舗の門、ドア、フェンス、入口の壁に貼って使えます。 | decals-004 |
| 注意看板・プールへの飛び込み禁止（ピクトグラム） | `decal/warning-sign-no-diving-pool-edge-pictogram` | https://3d.freegameui.net/decals/warning-sign-no-diving-pool-edge-pictogram | 0.7 MB、1024×1024 px、1 枚 2×2 m | 黄・黒・赤の配色で、屋内外のプール、レジャー施設、学校やスポーツジムなどのシーンに安全表示を加えたいときに適しています。 | decals-002 |

### 染み・汚れ / 汚れ全般（26 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 銭湯タイルの水垢 | `decal/bathhouse-tile-limescale-localized` | https://3d.freegameui.net/decals/bathhouse-tile-limescale-localized | 0.3 MB、1024×1024 px、1 枚 2×2 m | 銭湯のタイルに付く白っぽい水垢を表した、投影式のデカールです。 | decals-004 |
| 鳥の落とし跡 | `decal/bird-dropping-splatter` | https://3d.freegameui.net/decals/bird-dropping-splatter | 0.2 MB、1024×1024 px、1 枚 2×2 m | 鳥のフンが飛び散った跡を表した、透明アルファ付きの投影式デカールです。 | decals-004 |
| ブロック塀の白華 | `decal/block-wall-efflorescence` | https://3d.freegameui.net/decals/block-wall-efflorescence | 0.8 MB、1024×1024 px、1 枚 2×2 m | コンクリートブロック塀に出た白華（エフロレッセンス）を表す、繰り返しのない投影デカールです。 | decals-002 |
| バス停ガラスの雨染み | `decal/bus-shelter-glass-rain-spots` | https://3d.freegameui.net/decals/bus-shelter-glass-rain-spots | 0.4 MB、1024×1024 px、1 枚 2×2 m | ガラス面に付いた雨染みと水垢を表す、投影型のデカールです。 | decals-003 |
| 型枠セパ穴まわりの汚れ | `decal/concrete-formwork-tie-hole-stain-localized` | https://3d.freegameui.net/decals/concrete-formwork-tie-hole-stain-localized | 0.2 MB、1024×1024 px、1 枚 2×2 m | コンクリート壁に投影すると、現代的な和風建築に見られる汚れや流れ跡を加えられます。 | decals-004 |
| コンクリート壁上部から垂れる水染み（扇状・広がり）decal | `decal/concrete-wall-top-rain-streak-fan-shaped-wide-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-top-rain-streak-fan-shaped-wide-restaurant-overlay-114022 | 0.7 MB、1024×1024 px、1 枚 2×2 m | 屋根の縁やパラペットからの雨だれを思わせ、和風飲食店の外壁、建物、街並みに向いています。 | decals-002 |
| コンクリート壁上部から垂れる水染み縦筋（灰色のみ）decal | `decal/concrete-wall-top-rain-streak-gray-only-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-top-rain-streak-gray-only-restaurant-overlay-114022 | 0.3 MB、512×1024 px、1 枚 1×2 m | 色味が控えめでほとんどのコンクリート面になじみ、和風飲食店の外壁、集合住宅、裏路地などに使えます。 | decals-004 |
| 縁石周辺の泥はね | `decal/curb-mud-splash` | https://3d.freegameui.net/decals/curb-mud-splash | 0.5 MB、1024×1024 px、1 枚 2×2 m | 道路の端や縁石に沿って置くと、局所的な汚れと生活感を加えられます。 | decals-003 |
| 側溝の泥の堆積汚れ | `decal/drain-grate-mud-silt-stain-pigment-015110-20261008` | https://3d.freegameui.net/decals/drain-grate-mud-silt-stain-pigment-015110-20261008 | 0.1 MB、1024×512 px、1 枚 2×1 m | 側溝のふたや周辺の地面に投影すると、雨のあとや手入れ不足による堆積を表現できます。 | decals-004 |
| 乾いた水たまりの輪染み | `decal/dried-puddle-tide-ring-localized` | https://3d.freegameui.net/decals/dried-puddle-tide-ring-localized | 0.2 MB、1024×1024 px、1 枚 2×2 m | 舗装やコンクリート、土に投影すると、かつて水がたまっていた跡を表現できます。 | decals-004 |
| 外壁の雨だれ | `decal/exterior-rain-streaks` | https://3d.freegameui.net/decals/exterior-rain-streaks | 0.4 MB、1024×1024 px、1 枚 2×2 m | 外壁の雨だれ（茶色、広め） | decals-003 |
| マンホール縁の砂まじり汚れ | `decal/manhole-rim-grit-stain-localized` | https://3d.freegameui.net/decals/manhole-rim-grit-stain-localized | 0.2 MB、1024×1024 px、1 枚 2×2 m | 縁が透明になじむので、道路上のマンホールや排水口の周囲に自然に貼れます。 | decals-004 |
| 掲示撤去後の日焼け・テープ痕 | `decal/notice-sunfade-tape-ghost` | https://3d.freegameui.net/decals/notice-sunfade-tape-ghost | 0.1 MB、1024×1024 px、1 枚 2×2 m | 貼り紙を剥がした後に残る、日焼けのムラとテープ痕を表現したデカールです。 | decals-004 |
| 精算機の手垢 | `decal/parking-machine-touch-grime` | https://3d.freegameui.net/decals/parking-machine-touch-grime | 0.2 MB、1024×1024 px、1 枚 2×2 m | 駐車場の精算機向けに作られた、手垢や指紋の汚れを表す透過付きの投影デカールです。 | decals-004 |
| 植木鉢の水跡リング | `decal/planter-mineral-ring` | https://3d.freegameui.net/decals/planter-mineral-ring | 0.3 MB、1024×1024 px、1 枚 2×2 m | 植木鉢の下にできる、ミネラル分を含んだ水跡のリングのデカールです。 | decals-004 |
| 路面の油染み | `decal/road-oil-stain` | https://3d.freegameui.net/decals/road-oil-stain | 0.8 MB、1024×1024 px、1 枚 2×2 m | アスファルトに投影する、繰り返しのない透過の油染みデカールです。 | decals-002 |
| 路面の轍の汚れ帯 | `decal/road-tire-dust-wheel-paths-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-tire-dust-wheel-paths-pigment-015110-20261008 | 30 KB、1024×512 px、1 枚 2×1 m | タイヤが通って汚れ、黒ずんだ路面の轍の帯を表した、使い込まれた風合いのデカールです。 | decals-005 |
| 祠の蝋滴跡 | `decal/shrine-offering-candle-wax-drips` | https://3d.freegameui.net/decals/shrine-offering-candle-wax-drips | 86 KB、1024×1024 px、1 枚 2×2 m | 石や木、祭壇の面に投影して、神社や路傍の祠、寺の境内に信仰の気配を加えられます。 | decals-005 |
| 歩道のガム跡の散布 | `decal/sidewalk-gum-spot-scatter-overlay-20261008` | https://3d.freegameui.net/decals/sidewalk-gum-spot-scatter-overlay-20261008 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 歩道や広場、駅のコンコースに投影して、人通りの多い都市に、さりげなくリアルな汚れを加えられます。 | decals-004 |
| 電柱の巻き付けテープ跡 | `decal/utility-pole-tape-residue-bands-overlay-20261008` | https://3d.freegameui.net/decals/utility-pole-tape-residue-bands-overlay-20261008 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 電柱に投影すれば、生活感のあるリアルなディテールを加えられます。 | decals-004 |
| エアコンのドレン水の垂れ跡 | `decal/wall-air-conditioner-drip-stain-overlay-20261008` | https://3d.freegameui.net/decals/wall-air-conditioner-drip-stain-overlay-20261008 | 0.2 MB、1024×1024 px、1 枚 2×2 m | エアコン室外機・ドレン管の下の垂れ跡 | decals-004 |
| 雨だれの縦筋汚れ | `decal/wall-rain-streak-vertical-grime` | https://3d.freegameui.net/decals/wall-rain-streak-vertical-grime | 0.3 MB、1024×1024 px、1 枚 2×2 m | 窓下・庇下の雨だれの縦筋 | decals-004 |
| ガラスの隅に溜まる埃汚れ | `decal/window-corner-dust-grime-glass-pigment-015110-20261008` | https://3d.freegameui.net/decals/window-corner-dust-grime-glass-pigment-015110-20261008 | 0.4 MB、1024×1024 px、1 枚 2×2 m | ガラス面に投影して、手入れされていない古びた印象を加えられます。 | decals-003 |
| 台風対策の窓ガラスの養生テープ | `decal/window-masking-tape-x-typhoon-pigment-015110-20261008` | https://3d.freegameui.net/decals/window-masking-tape-x-typhoon-pigment-015110-20261008 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 台風に備えて窓ガラスに貼る、X字の養生テープを表現したデカールです。 | decals-003 |
| 窓台からの汚れ筋 | `decal/window-sill-dust-streak-localized` | https://3d.freegameui.net/decals/window-sill-dust-streak-localized | 0.2 MB、1024×1024 px、1 枚 2×2 m | 窓台から流れ落ちる灰色の埃や汚れの筋を表現した、繰り返しのない投影デカールです。 | decals-004 |
| 板塀下部の雨染み | `decal/wood-fence-rain-stain-lower-board-pigment-015110-20261008` | https://3d.freegameui.net/decals/wood-fence-rain-stain-lower-board-pigment-015110-20261008 | 0.3 MB、1024×512 px、1 枚 2×1 m | 板塀、小屋、木の壁に投影して使えます。 | decals-004 |

### 傷・劣化 / ひび・割れ・欠け（25 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 舗装ひび補修のシール材 | `decal/asphalt-crack-sealant-patch` | https://3d.freegameui.net/decals/asphalt-crack-sealant-patch | 0.1 MB、1024×1024 px、1 枚 2×2 m | ひびを埋めたシール材の補修跡 | decals-004 |
| アスファルトの擦れ・ひび・油染み | `decal/asphalt-wear-crack-oil` | https://3d.freegameui.net/decals/asphalt-wear-crack-oil | 5.4 MB、2048×2048 px、1 枚 4×4 m | アスファルトの擦れ跡、ひび割れ、黒い油染みを1枚にまとめた、繰り返しのない投影式デカールです。 | decals-001 |
| コンクリートの木の根状に密な枝分かれひび割れ（中央寄りに差し替え）decal | `decal/concrete-crack-dense-root-branch-remake-restaurant-overlay-140535` | https://3d.freegameui.net/decals/concrete-crack-dense-root-branch-remake-restaurant-overlay-140535 | 0.7 MB、1024×1024 px、1 枚 2×2 m | 荒れた、古びた、傷んだ環境の壁や床に使えます。 | decals-002 |
| コンクリートのまばらな細いひび割れ（中央寄りに差し替え）decal | `decal/concrete-crack-sparse-branch-thin-remake-restaurant-overlay-140535` | https://3d.freegameui.net/decals/concrete-crack-sparse-branch-thin-remake-restaurant-overlay-140535 | 29 KB、1024×1024 px、1 枚 2×2 m | 壁や床に、主張しすぎない軽い経年感を加えられます。 | decals-005 |
| コンクリートの蜘蛛の巣状放射ひび割れdecal | `decal/concrete-crack-spiderweb-radial-restaurant-overlay-111053` | https://3d.freegameui.net/decals/concrete-crack-spiderweb-radial-restaurant-overlay-111053 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 壁や床に投影して、衝撃の中心点、構造への負荷、戦闘による損傷を表現できます。 | decals-004 |
| コンクリートの太線重度ひび割れ（中央寄りに差し替え）decal | `decal/concrete-crack-thick-branch-heavy-remake-restaurant-overlay-140535` | https://3d.freegameui.net/decals/concrete-crack-thick-branch-heavy-remake-restaurant-overlay-140535 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 太く枝分かれした重度のひび割れをコンクリートに加えるデカールで、中央寄りで配置しやすい形です。 | decals-003 |
| コンクリートの亀甲状ひび割れ網目（中央寄りに差し替え）decal | `decal/concrete-crack-tortoise-shell-pattern-remake-restaurant-overlay-140535` | https://3d.freegameui.net/decals/concrete-crack-tortoise-shell-pattern-remake-restaurant-overlay-140535 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 乾燥したり疲労したりした表面のように見え、壁や床に使えます。 | decals-003 |
| コンクリート階段縁の欠けたひびと小さな破片decal | `decal/concrete-step-edge-chipped-crack-debris-worn-night-20261012-205739` | https://3d.freegameui.net/decals/concrete-step-edge-chipped-crack-debris-worn-night-20261012-205739 | 0.2 MB、1024×512 px、1 枚 2×1 m | 階段や段差に投影して、傷みと経年を加えられます。 | decals-004 |
| 乾燥した木材表面に広がる髪の毛のように細い網状ひびdecal | `decal/dry-wood-surface-hairline-web-weathered-night-20261012-205739` | https://3d.freegameui.net/decals/dry-wood-surface-hairline-web-weathered-night-20261012-205739 | 0.2 MB、1024×512 px、1 枚 2×1 m | 板や家具、扉、梁に投影すると、経年と表面の傷みを表現できます。 | decals-004 |
| ガラス面に広がる髪の毛のように細い網状ひびdecal | `decal/glass-panel-hairline-web-fine-scratch-crack-night-20261012-205739` | https://3d.freegameui.net/decals/glass-panel-hairline-web-fine-scratch-crack-night-20261012-205739 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 窓やパネル、スクリーンに投影して、控えめな表面の傷みを表現できます。 | decals-004 |
| 金属パイプ継手のひびから錆が垂れるdecal | `decal/metal-pipe-joint-crack-rust-drip-stain-night-20261012-205739` | https://3d.freegameui.net/decals/metal-pipe-joint-crack-rust-drip-stain-night-20261012-205739 | 0.2 MB、1024×1024 px、1 枚 2×2 m | パイプやタンク、工業系の壁に投影して、局所的な傷みと経年感を加えられます。 | decals-004 |
| 古い木製看板表面の細かい亀裂（クラクリュール）decal | `decal/paint-craquelure-fine-signboard-weathered-night-20261012-205739` | https://3d.freegameui.net/decals/paint-craquelure-fine-signboard-weathered-night-20261012-205739 | 0.4 MB、1024×512 px、1 枚 2×1 m | 看板や塗装した木部に貼って、経年と傷みを出せます。 | decals-003 |
| 漆喰天井のひびから染み出した水跡が垂れるdecal | `decal/plaster-ceiling-crack-water-stain-drip-rust-night-20261012-205739` | https://3d.freegameui.net/decals/plaster-ceiling-crack-water-stain-drip-rust-night-20261012-205739 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 天井に貼ると雨漏りや経年劣化を表現できます。 | decals-004 |
| 漆喰天井の長く枝分かれするひび割れdecal | `decal/plaster-crack-long-branching-vertical-ceiling-night-20261012-205739` | https://3d.freegameui.net/decals/plaster-crack-long-branching-vertical-ceiling-night-20261012-205739 | 71 KB、1024×512 px、1 枚 2×1 m | 天井や壁に貼って、表面の傷みを表現できます。 | decals-005 |
| 漆喰壁の細線ひび割れ（軽い枝分かれ）decal | `decal/plaster-wall-crack-thin-branch-fine-restaurant-overlay-111053` | https://3d.freegameui.net/decals/plaster-wall-crack-thin-branch-fine-restaurant-overlay-111053 | 47 KB、1024×1024 px、1 枚 2×2 m | 壁に貼ると、控えめな局所的な傷みを加えられます。 | decals-005 |
| アスファルトの亀甲状ひび割れ | `decal/road-asphalt-crack-network-alligator-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-asphalt-crack-network-alligator-pigment-015110-20261008 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 古い車道の亀甲状のひび | decals-004 |
| アスファルトの長い一本ひび | `decal/road-asphalt-crack-single-long-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-asphalt-crack-single-long-pigment-015110-20261008 | 26 KB、1024×512 px、1 枚 2×1 m | 車道の一本の長いひび | decals-005 |
| 補修パッチの境界 | `decal/road-patched-asphalt-edge-sealant-outline-decal` | https://3d.freegameui.net/decals/road-patched-asphalt-edge-sealant-outline-decal | 3 KB、816×616 px、1 枚 2.04×1.54 m | 四角い補修跡の縁取り（中は透明。濃い路面と重ねる） | decals-005 |
| 石材床の不規則な網目ひび割れdecal | `decal/stone-floor-crack-irregular-web-restaurant-overlay-111053` | https://3d.freegameui.net/decals/stone-floor-crack-irregular-web-restaurant-overlay-111053 | 0.1 MB、1024×1024 px、1 枚 2×2 m | タイルや敷石、板石の面に投影して、部分的な傷みや経年感を加えられます。 | decals-004 |
| タイル角の欠けたひびと小さな破片decal | `decal/tile-corner-chipped-crack-small-debris-floor-night-20261012-205739` | https://3d.freegameui.net/decals/tile-corner-chipped-crack-small-debris-floor-night-20261012-205739 | 91 KB、1024×1024 px、1 枚 2×2 m | タイルの角が欠け、ひびと小さな破片が散った様子を表した投影用デカールです。 | decals-004 |
| タイル釉薬の細い亀裂 | `decal/tile-glaze-hairline-crack` | https://3d.freegameui.net/decals/tile-glaze-hairline-crack | 74 KB、1024×1024 px、1 枚 2×2 m | 透明の抜きがあり、陶器タイルに貼るだけで繰り返しのない自然な経年劣化やひび割れを加えられます。 | decals-005 |
| タイル床の目地沿いに枝分かれする長いひび割れdecal | `decal/tile-grout-crack-long-branching-floor-seam-night-20261012-205739` | https://3d.freegameui.net/decals/tile-grout-crack-long-branching-floor-seam-night-20261012-205739 | 98 KB、1024×1024 px、1 枚 2×2 m | 廊下や駅、浴室、廃墟などの床に深刻な傷みを加えられます。 | decals-004 |
| ブロック塀の階段状ひび | `decal/wall-crack-block-stair-step-overlay-20261008` | https://3d.freegameui.net/decals/wall-crack-block-stair-step-overlay-20261008 | 36 KB、1024×1024 px、1 枚 2×2 m | ブロック塀や壁に投影して、古びた雰囲気を加えられます。 | decals-005 |
| モルタル壁の斜めヘアクラック | `decal/wall-crack-hairline-diagonal-overlay-20261008` | https://3d.freegameui.net/decals/wall-crack-hairline-diagonal-overlay-20261008 | 33 KB、1024×1024 px、1 枚 2×2 m | 壁面に投影するだけで、さりげない経年劣化を加えられます。 | decals-005 |
| 木製カウンター材の木目に沿って枝分かれする長いひび割れdecal | `decal/wood-crack-long-branching-grain-split-night-20261012-205739` | https://3d.freegameui.net/decals/wood-crack-long-branching-grain-split-night-20261012-205739 | 0.1 MB、1024×1024 px、1 枚 2×2 m | 木製カウンターやテーブル天板、板材に投影して傷みや古さを演出できます。 | decals-004 |

### 看板・ロゴ / 町の看板（25 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 町看板小型(自転車置き場 青×白・丸ゴシック・自転車ピクトグラム) | `decal/town-sign-bicycle-parking-night-20261015-170001` | https://3d.freegameui.net/decals/town-sign-bicycle-parking-night-20261015-170001 | 0.4 MB、512×768 px、1 枚 1×1.5 m | 汚れのないきれいな仕上がりで、不透明な看板面に合います。 | decals-003 |
| 町看板小型(盆踊り「さくら町」紺×白・丸ゴシック・うちわピクトグラム) | `decal/town-sign-bon-dance-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-bon-dance-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | 掲示板や電柱、看板面に貼ると夏祭りの雰囲気が出ます。 | decals-003 |
| 町看板小型(バザー「ふたば児童館」橙×白・丸ゴシック・リボンピクトグラム) | `decal/town-sign-charity-bazaar-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-charity-bazaar-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | 掲示板やフェンス、看板面に貼ると、親しみのある近所の雰囲気が出ます。 | decals-003 |
| 町看板小型(回覧板 白×緑・明朝・矢印ピクトグラム) | `decal/town-sign-circulation-notice-board-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-circulation-notice-board-night-20261016-170006 | 0.3 MB、512×768 px、1 枚 1×1.5 m | 板や電柱、小さな看板面に貼れます。 | decals-004 |
| 町看板小型(工事のお知らせ 黄黒斜線縞×白・ゴシック・重機ピクトグラム) | `decal/town-sign-construction-notice-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-construction-notice-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | フェンスやバリケード、看板面に貼ると道路工事の場面をつくれます。 | decals-003 |
| 町看板小型(ゴミ出しのルール 緑×白・丸ゴシック・曜日表付き) | `decal/town-sign-garbage-rules-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-garbage-rules-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | ゴミ集積所の近くや壁、看板に貼れます。 | decals-003 |
| 町看板小型(ご近所の挨拶運動 緑×白・丸ゴシック・握手ピクトグラム) | `decal/town-sign-greeting-campaign-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-greeting-campaign-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | 掲示板やフェンス、電柱などに貼って使えます。 | decals-003 |
| 町看板小型(迷い猫のお知らせ 白×茶・丸ゴシック・猫ピクトグラム) | `decal/town-sign-lost-cat-notice-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-lost-cat-notice-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | 電柱や壁、掲示板に投影すると、住宅街や日常を描くゲームの町並みに生活感が加わります。 | decals-003 |
| 町看板小型(月極駐車場 紺×白・明朝・車ピクトグラム) | `decal/town-sign-monthly-parking-night-20261015-170001` | https://3d.freegameui.net/decals/town-sign-monthly-parking-night-20261015-170001 | 0.4 MB、512×768 px、1 枚 1×1.5 m | 駐車場まわりの看板板やフェンス、ポールに投影して使えます。 | decals-003 |
| 町看板小型(町内会お知らせ「あさひ町内会」白×緑・丸ゴシック・掲示板枠) | `decal/town-sign-neighborhood-association-notice-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-neighborhood-association-notice-night-20261016-170006 | 0.3 MB、512×768 px、1 枚 1×1.5 m | 地域の掲示板や壁、ポールに投影して使えます。 | decals-004 |
| 町看板小型(立入禁止 黄×黒・太ゴシック・進入禁止記号) | `decal/town-sign-no-entry-night-20261015-170001` | https://3d.freegameui.net/decals/town-sign-no-entry-night-20261015-170001 | 0.3 MB、512×768 px、1 枚 1×1.5 m | フェンスや門、路地、空き地などに使える小型のフラットプリントで、新品のようなきれいな警告看板になります。 | decals-004 |
| 町看板小型(私有地につき駐車禁止 白×赤・ゴシック・車斜線ピクトグラム) | `decal/town-sign-private-no-parking-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-private-no-parking-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | フェンスや壁、駐車場、路地の角に合います。 | decals-003 |
| 町看板小型(貸店舗テナント募集 白×赤・ゴシック・電話欄空枠) | `decal/town-sign-rental-tenant-wanted-night-20261015-170001` | https://3d.freegameui.net/decals/town-sign-rental-tenant-wanted-night-20261015-170001 | 0.3 MB、512×768 px、1 枚 1×1.5 m | 空き店舗やシャッター、壁に使えます。 | decals-004 |
| 町看板帯(鮮魚店「魚辰」大漁旗風の藍と赤と白) | `decal/town-sign-rich-fishmonger-umisachi` | https://3d.freegameui.net/decals/town-sign-rich-fishmonger-umisachi | 0.4 MB、1024×171 px、1 枚 2×0.33 m | 日本の鮮魚店の店先に使える、藍・赤・白の大漁旗風の看板帯デカールです。 | decals-003 |
| 町看板帯(酒屋「松乃蔵」欅の板に墨の太筆と朱の印) | `decal/town-sign-rich-sake-kuramoto` | https://3d.freegameui.net/decals/town-sign-rich-sake-kuramoto | 0.3 MB、1024×171 px、1 枚 2×0.33 m | 和風の町並み、商店街、時代物ゲームの街角など、酒屋の看板面に貼って使えます。 | decals-004 |
| 町看板小型(商店街の福引「ゆめかぜ商店街」赤×金・筆文字・くす玉ピクトグラム) | `decal/town-sign-shopping-street-raffle-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-shopping-street-raffle-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | アーケードや店先、イベントコーナーなど、日本の商店街や町並みのシーンに向いています。 | decals-003 |
| 町看板小型(徐行のお願い 黄×黒・ゴシック・車ピクトグラム) | `decal/town-sign-slow-down-request-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-slow-down-request-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | 電柱や壁、フェンスに使えます。 | decals-003 |
| 町看板立て(A型黒板「ビールあります」居酒屋・太ゴシック・黒×白+金) | `decal/town-sign-stand-a-beer-izakaya-bold-night-20261013-123417` | https://3d.freegameui.net/decals/town-sign-stand-a-beer-izakaya-bold-night-20261013-123417 | 1.2 MB、674×1024 px、1 枚 1.32×2 m | 黒地に白と金の太いゴシック体を使った印刷風の面で、立て看板に投影して使えます。 | decals-001 |
| 町看板立て(A型黒板「焼きたてパン」ベーカリー・丸ゴシック・黒×クリーム+茶) | `decal/town-sign-stand-a-bread-bakery-round-night-20261013-123417` | https://3d.freegameui.net/decals/town-sign-stand-a-bread-bakery-round-night-20261013-123417 | 1.1 MB、674×1024 px、1 枚 1.32×2 m | 黒地にクリーム色と茶色の丸ゴシック体を配した印刷風の面で、立て看板に投影して使います。 | decals-002 |
| 町看板立て(A型黒板「ケーキセット」カフェ・丸ゴシック・黒×ピンク+白) | `decal/town-sign-stand-a-cakeset-cafe-pink-night-20261013-123417` | https://3d.freegameui.net/decals/town-sign-stand-a-cakeset-cafe-pink-night-20261013-123417 | 1.2 MB、674×1024 px、1 枚 1.32×2 m | 黒地にピンクと白の丸ゴシック体を使った印刷風の面で、立て看板に投影して使えます。 | decals-002 |
| 町看板立て(A型黒板「本日のランチ」ビストロ・ゴシック・黒×白+黄) | `decal/town-sign-stand-a-lunch-bistro-nichiyo-night-20261013-123417` | https://3d.freegameui.net/decals/town-sign-stand-a-lunch-bistro-nichiyo-night-20261013-123417 | 1.1 MB、674×1024 px、1 枚 1.32×2 m | 黒地に白と黄色のゴシック体を配した印刷風の面で、立て看板に投影して使います。 | decals-002 |
| 町看板立て(A型黒板「日替わり定食」大衆食堂・レトロゴシック・黒×白+緑) | `decal/town-sign-stand-a-teishoku-taishu-retro-night-20261013-123417` | https://3d.freegameui.net/decals/town-sign-stand-a-teishoku-taishu-retro-night-20261013-123417 | 1.2 MB、674×1024 px、1 枚 1.32×2 m | 黒地に白と緑のレトロなゴシック体を使った印刷風の面で、立て看板に投影して使えます。 | decals-001 |
| 町看板立て(A型黒板「ワインバル」バル・明朝+英字・黒×白+赤紫) | `decal/town-sign-stand-a-winebar-mincho-eng-night-20261013-123417` | https://3d.freegameui.net/decals/town-sign-stand-a-winebar-mincho-eng-night-20261013-123417 | 1.0 MB、674×1024 px、1 枚 1.32×2 m | 黒地に白と赤紫の明朝体と英字を組み合わせた印刷風の面で、立て看板に投影して使います。 | decals-002 |
| 町看板小型(夏祭り「ひまわり商店街」赤×金・筆文字・提灯ピクトグラム) | `decal/town-sign-summer-festival-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-summer-festival-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | 祭りの場面やアーケード商店街、どこか懐かしい日本の町並みステージで、看板やのぼりに貼って夏の雰囲気を出せます。 | decals-003 |
| 町看板小型(足元注意 黄×黒・ゴシック・段差ピクトグラム) | `decal/town-sign-watch-your-step-night-20261015-170001` | https://3d.freegameui.net/decals/town-sign-watch-your-step-night-20261015-170001 | 0.3 MB、512×768 px、1 枚 1×1.5 m | 出入口や階段、段差のある場所など、町や建物、路地のシーンに貼れば、清潔感のある架空の注意看板として日本風の環境に馴染みます。 | decals-004 |

### 染み・汚れ / 苔・カビ・植物（23 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 庇布の縫い目まわりのカビ | `decal/awning-seam-mildew` | https://3d.freegameui.net/decals/awning-seam-mildew | 0.7 MB、1024×1024 px、1 枚 2×2 m | 布製の庇の縫い目に沿って広がるカビを表した、投影式のデカールです。 | decals-002 |
| 建物基礎の苔・土汚れ | `decal/building-foundation-moss` | https://3d.freegameui.net/decals/building-foundation-moss | 0.4 MB、1024×1024 px、1 枚 2×2 m | 建物の壁の足元に投影する、苔と土汚れのデカールです。 | decals-003 |
| コンクリート壁入隅の縦苔と黒カビ混合染みdecal | `decal/concrete-corner-vertical-moss-black-mold-mix-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-corner-vertical-moss-black-mold-mix-restaurant-overlay-114022 | 0.2 MB、512×1024 px、1 枚 1×2 m | 廃墟のレストランや地下室、遺跡に、湿って放置された雰囲気を加えます。 | decals-004 |
| コンクリート壁入隅の縦苔・湿気染み（細め）decal | `decal/concrete-corner-vertical-moss-damp-streak-narrow-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-corner-vertical-moss-damp-streak-narrow-restaurant-overlay-114022 | 0.1 MB、512×1024 px、1 枚 1×2 m | 廃墟、湿った地下室、古びた屋内に向いています。 | decals-004 |
| コンクリート壁入隅の縦苔・湿気染み（幅広）decal | `decal/concrete-corner-vertical-moss-damp-streak-wide-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-corner-vertical-moss-damp-streak-wide-restaurant-overlay-114022 | 0.4 MB、512×1024 px、1 枚 1×2 m | 廃墟の屋内、湿度の高い地下室、草に覆われた遺跡に向いています。 | decals-003 |
| コンクリート壁の総合的な経年汚れ（苔・ひび・水染みの混合・大判）decal | `decal/concrete-wall-aged-combo-moss-crack-waterstain-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-aged-combo-moss-crack-waterstain-restaurant-overlay-114022 | 1.7 MB、1024×1024 px、1 枚 2×2 m | 廃墟のレストランや遺跡、放置された建物に、広範囲の風化をすばやく加えられます。 | decals-001 |
| コンクリート壁の総合的な経年汚れ（苔・塗装剥離・暗い縦筋の混合・大判）decal | `decal/concrete-wall-aged-combo-moss-peel-dark-streak-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-aged-combo-moss-peel-dark-streak-restaurant-overlay-114022 | 1.3 MB、1024×1024 px、1 枚 2×2 m | 荒れ果てた建物、路地裏、草に覆われた遺跡に向いています。 | decals-001 |
| コンクリート壁の黒カビ斑点群（薄く広範囲に散らばる）decal | `decal/concrete-wall-black-mold-cluster-scattered-faint-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-black-mold-cluster-scattered-faint-restaurant-overlay-114022 | 0.1 MB、1024×1024 px、1 枚 2×2 m | 屋内、地下室、古い建物に、さりげない湿気と経年感を加えられます。 | decals-004 |
| コンクリート壁上部の黒カビ斑点群（密集）decal | `decal/concrete-wall-black-mold-cluster-upper-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-black-mold-cluster-upper-restaurant-overlay-114022 | 0.8 MB、1024×1024 px、1 枚 2×2 m | 天井近くや壁の上部に投影すると、リアルな湿気の表情になります。 | decals-002 |
| 打ち放しコンクリート壁床際の苔帯（深緑・高く這い上がる）decal | `decal/concrete-wall-moss-baseline-band-deep-green-dense-tall-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-moss-baseline-band-deep-green-dense-tall-restaurant-overlay-114022 | 1.0 MB、1024×1024 px、1 枚 2×2 m | 湿った屋外や荒れ果てた廃墟、手入れされていない和風建築の壁に向いています。 | decals-002 |
| 打ち放しコンクリート壁床際の苔帯（濃緑・高密度）decal | `decal/concrete-wall-moss-baseline-band-lush-green-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-moss-baseline-band-lush-green-restaurant-overlay-114022 | 0.5 MB、1024×512 px、1 枚 2×1 m | 和風飲食店の外壁や路地裏、中庭、廃墟など、リアルな環境シーンに湿り気と年月の重なりを加えたいときに向いています。 | decals-003 |
| 打ち放しコンクリート壁床際の苔と藻の混合帯（暗緑・不規則）decal | `decal/concrete-wall-moss-baseline-band-mixed-algae-dark-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-moss-baseline-band-mixed-algae-dark-restaurant-overlay-114022 | 0.4 MB、1024×512 px、1 枚 2×1 m | 和風飲食店の外壁、路地、地下室、廃ビルなどに湿って放置された雰囲気を加えます。 | decals-003 |
| 打ち放しコンクリート壁床際の苔帯（淡緑・まばら）decal | `decal/concrete-wall-moss-baseline-band-patchy-pale-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-moss-baseline-band-patchy-pale-restaurant-overlay-114022 | 0.3 MB、1024×512 px、1 枚 2×1 m | 和風飲食店のファサードや中庭、街の裏通りなどで、ほんのりとした湿り気を加えたいときに向いています。 | decals-004 |
| 打ち放しコンクリート壁床際の苔と土はねの混合帯decal | `decal/concrete-wall-moss-baseline-band-soil-splash-mix-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-moss-baseline-band-soil-splash-mix-restaurant-overlay-114022 | 0.4 MB、1024×512 px、1 枚 2×1 m | 雨で跳ね上がった泥や植物が地面際にたまった様子を表現でき、和風飲食店の外壁、路地、庭、屋外の壁に向いています。 | decals-003 |
| 打ち放しコンクリート壁床際の苔帯（黄緑・新しめ）decal | `decal/concrete-wall-moss-baseline-band-yellow-green-fresh-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-moss-baseline-band-yellow-green-fresh-restaurant-overlay-114022 | 0.4 MB、1024×512 px、1 枚 2×1 m | 新しめの明るい苔は、和風飲食店の外壁や中庭、日陰の庭壁など、風化し始めたばかりの面によく合います。 | decals-003 |
| コンクリート壁上部から垂れる水染み縦筋（苔混じり）decal | `decal/concrete-wall-top-rain-streak-mossy-vertical-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-top-rain-streak-mossy-vertical-restaurant-overlay-114022 | 0.4 MB、512×1024 px、1 枚 1×2 m | 長く湿った状態やゆっくり育った苔を思わせ、和風飲食店の外壁、日陰の中庭、手入れされていない建物に向いています。 | decals-003 |
| 側溝角の苔と土溜まり | `decal/drain-corner-moss-soil` | https://3d.freegameui.net/decals/drain-corner-moss-soil | 0.3 MB、1024×1024 px、1 枚 2×2 m | 側溝や縁石、舗装の端に投影すると、湿っぽく手入れされていない質感を加えられます。 | decals-004 |
| 側溝縁の藻 | `decal/drain-edge-algae-film` | https://3d.freegameui.net/decals/drain-edge-algae-film | 0.3 MB、1024×1024 px、1 枚 2×2 m | 溝の縁や濡れた舗装に投影すると、常に湿ってぬめりのある様子を表せます。 | decals-004 |
| 瓦屋根の地衣類パッチ | `decal/roof-tile-lichen-patches-localized` | https://3d.freegameui.net/decals/roof-tile-lichen-patches-localized | 0.4 MB、1024×1024 px、1 枚 2×2 m | 縁は透明になじむので、瓦に投影して狙った箇所だけ自然な経年変化を足せます。 | decals-003 |
| 歩道の桜の花びら | `decal/sidewalk-cherry-petal-scatter` | https://3d.freegameui.net/decals/sidewalk-cherry-petal-scatter | 0.2 MB、1024×1024 px、1 枚 2×2 m | 歩道や小道、道路に投影して、桜の木の下の春の町、公園、校庭の風景を作れます。 | decals-004 |
| 歩道のイチョウ落葉 | `decal/sidewalk-ginkgo-leaf-scatter` | https://3d.freegameui.net/decals/sidewalk-ginkgo-leaf-scatter | 0.3 MB、1024×1024 px、1 枚 2×2 m | 歩道や小道に投影して、日本の通りや公園、神社の参道に秋の気配を出せます。 | decals-004 |
| 歩道目地の小さな雑草汚れ | `decal/sidewalk-joint-weed-cluster` | https://3d.freegameui.net/decals/sidewalk-joint-weed-cluster | 0.2 MB、1024×1024 px、1 枚 2×2 m | 舗装面や縁石、敷石の継ぎ目に投影して、日本の通り、路地裏、廃れたエリアに手入れされていない荒れた雰囲気を加えられます。 | decals-004 |
| 木部のカビの黒点 | `decal/wood-mildew-black-spot-cluster-pigment-015110-20261008` | https://3d.freegameui.net/decals/wood-mildew-black-spot-cluster-pigment-015110-20261008 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 塀、壁、軒、床など、湿気や放置で傷んだ木材に投影して使えます。 | decals-004 |

### グラフィティ・アート / グラフィティ・落書き（22 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| チョーク絵（簡単なネコの絵） | `decal/chalk-doodle-animal-cat-simple-night-20261012-160129` | https://3d.freegameui.net/decals/chalk-doodle-animal-cat-simple-night-20261012-160129 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 路面や壁、黒板に投影して、手描きの楽しい雰囲気を加えられます。 | decals-003 |
| チョーク絵（花の群れ・ピンクと水色） | `decal/chalk-doodle-flower-cluster-pink-night-20261012-160129` | https://3d.freegameui.net/decals/chalk-doodle-flower-cluster-pink-night-20261012-160129 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 路面や壁、黒板に投影して、明るい手描きのディテールを加えられます。 | decals-002 |
| チョーク絵（三角屋根の家・シンプル） | `decal/chalk-doodle-house-triangle-roof-night-20261012-160129` | https://3d.freegameui.net/decals/chalk-doodle-house-triangle-roof-night-20261012-160129 | 0.4 MB、1024×1024 px、1 枚 2×2 m | アスファルトやコンクリート、黒板に投影して、子どもの落書きのような雰囲気を出せます。 | decals-003 |
| チョーク絵（太陽と放射線・黄色） | `decal/chalk-doodle-sun-rays-yellow-night-20261012-160129` | https://3d.freegameui.net/decals/chalk-doodle-sun-rays-yellow-night-20261012-160129 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 路面や壁、黒板に投影して、明るく子どもらしい雰囲気を加えられます。 | decals-003 |
| チョーク絵（けんけんぱの丸と数字・パステル） | `decal/chalk-hopscotch-grid-numbers-pastel-night-20261012-160129` | https://3d.freegameui.net/decals/chalk-hopscotch-grid-numbers-pastel-night-20261012-160129 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 路面や遊び場の地面に投影して、遊び心のある街のディテールを加えられます。 | decals-003 |
| バブルレター「GLOW」のグラフィティ（ピンク×オレンジの縦グラデーション）decal | `decal/graffiti-bubble-style-glow-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-bubble-style-glow-restaurant-overlay-104320 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 丸みのあるポップなスプレー風のスタイルで、壁やシャッター、フェンスに投影すれば、カラフルな街並みや飲食店の外観、カジュアルな都市ステージを華やかにします。 | decals-002 |
| バブルレター「STAY」のグラフィティ（水色×黄緑の縦グラデーション）decal | `decal/graffiti-bubble-style-stay-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-bubble-style-stay-restaurant-overlay-104320 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 壁やフェンス、シャッターに投影すれば、街並みや路地裏、飲食店の店先に爽やかな色のストリートアートを加えられます。 | decals-002 |
| 液だれドリップ文字「RIPPLE」（水色×白の2色）decal | `decal/graffiti-drip-letters-ripple-restaurant-overlay-145035` | https://3d.freegameui.net/decals/graffiti-drip-letters-ripple-restaurant-overlay-145035 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 垂れるペイントの表現で、路地裏やガード下、飲食店の外観、ざらついた街やスタイライズされた都市系ゲームの壁面に合います。 | decals-004 |
| ハンドスタイルタグ「ZOOM」（黒の単線・矢印添え）decal | `decal/graffiti-handstyle-tag-arrow-zoom-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-handstyle-tag-arrow-zoom-restaurant-overlay-104320 | 74 KB、1024×1024 px、1 枚 2×2 m | 壁や扉、シャッター、フェンスに投影すれば、路地裏や飲食店の外観など都市系シーンに本物らしいさっと書いたタグの味が出ます。 | decals-003 |
| ハンドスタイルタグ「FLEX」（黒の単線・王冠添え）decal | `decal/graffiti-handstyle-tag-crown-flex-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-handstyle-tag-crown-flex-restaurant-overlay-104320 | 99 KB、1024×1024 px、1 枚 2×2 m | 壁や扉、シャッターに合い、路地裏や飲食店の外観など、さりげなく本物らしいストリートタグを入れたい都市系シーンに向いています。 | decals-004 |
| ハンドスタイルタグ「KING」（白の単線・王冠添え）decal | `decal/graffiti-handstyle-tag-crown-king-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-handstyle-tag-crown-king-restaurant-overlay-104320 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 白は暗い壁やシャッター、扉で特に映え、路地裏や飲食店の外観など、都市系ゲームのシーンにストリートの気配を加えられます。 | decals-004 |
| ハンドスタイルタグ「VIBE」（白の単線・星添え）decal | `decal/graffiti-handstyle-tag-star-vibe-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-handstyle-tag-star-vibe-restaurant-overlay-104320 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 暗い壁や扉、シャッターに投影すれば、路地裏や飲食店の外観に、気取らない本物らしいストリートタグの雰囲気を出せます。 | decals-004 |
| シャッター街のスプレー落書き（抽象タグ風・多色重ね塗り）decal | `decal/graffiti-spray-tag-abstract-multicolor-restaurant-overlay-090042` | https://3d.freegameui.net/decals/graffiti-spray-tag-abstract-multicolor-restaurant-overlay-090042 | 0.3 MB、1024×1024 px、1 枚 2×2 m | シャッターや壁に投影すると、使い込まれた局所的な汚れや生活感を加えられます。 | decals-004 |
| スローアップ「BOLD」（ピンク×黒の2色）decal | `decal/graffiti-throwup-pink-black-bold-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-throwup-pink-black-bold-restaurant-overlay-104320 | 0.5 MB、1024×1024 px、1 枚 2×2 m | シャッターや壁、建物の外観に投影すると、さっと描いたようなストリートの雰囲気が出ます。 | decals-003 |
| スローアップ「JUMP」（水色×オレンジの2色）decal | `decal/graffiti-throwup-teal-orange-jump-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-throwup-teal-orange-jump-restaurant-overlay-104320 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 壁やシャッター、フェンスに投影すると、鮮やかなストリートアートの味わいが加わります。 | decals-003 |
| スローアップ「ZAP」（黄×紺の2色）decal | `decal/graffiti-throwup-yellow-navy-zap-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-throwup-yellow-navy-zap-restaurant-overlay-104320 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 壁やシャッター、ドアに投影すると、太く手描きらしいストリートの表情が出ます。 | decals-003 |
| ワイルドスタイル「FLOW」のグラフィティ（絡み合う鋭い書体・オレンジ×紺）decal | `decal/graffiti-wildstyle-flow-restaurant-overlay-104320` | https://3d.freegameui.net/decals/graffiti-wildstyle-flow-restaurant-overlay-104320 | 0.8 MB、1024×1024 px、1 枚 2×2 m | 壁やシャッターに投影すると、勢いのあるスプレーアートを加えられます。 | decals-002 |
| スプレーの抽象矢印・丸記号（コンクリート・アスファルト面の局所デカール）decal | `decal/spray-paint-directional-arrow-mark-restaurant-overlay-090042` | https://3d.freegameui.net/decals/spray-paint-directional-arrow-mark-restaurant-overlay-090042 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 多色のスプレーで描いた抽象的な矢印と丸の記号を、コンクリートやアスファルトに投影するデカールです。 | decals-003 |
| ステンシルのスプレー（工事現場の注意ダイヤ記号） | `decal/stencil-spray-construction-hazard-diamond-night-20261012-160129` | https://3d.freegameui.net/decals/stencil-spray-construction-hazard-diamond-night-20261012-160129 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 壁やバリア、床に投影すると、警告表示や表面のディテールを足せます。 | decals-003 |
| ステンシルのスプレー（二本並びの矢印） | `decal/stencil-spray-directional-arrow-double-night-20261012-160129` | https://3d.freegameui.net/decals/stencil-spray-directional-arrow-double-night-20261012-160129 | 0.2 MB、1024×512 px、1 枚 2×1 m | 床や壁、路面に投影して、進行方向などの案内表示を加えられます。 | decals-004 |
| ステンシルのスプレー（資材置き場の矢印と記号） | `decal/stencil-spray-warehouse-fragile-arrow-night-20261012-160129` | https://3d.freegameui.net/decals/stencil-spray-warehouse-fragile-arrow-night-20261012-160129 | 0.2 MB、1024×512 px、1 枚 2×1 m | 貨物ヤードや保管エリア、出荷用の木箱、パレット、工業系の壁に投影すると、物流現場らしいリアルな雰囲気が出せます。 | decals-004 |
| 落書き消しの塗り直しパッチ | `decal/wall-graffiti-paint-over-patch-localized` | https://3d.freegameui.net/decals/wall-graffiti-paint-over-patch-localized | 0.5 MB、1024×1024 px、1 枚 2×2 m | 街の路地、ガード下、都市部の壁面などのゲームシーンに投影して使えます。 | decals-003 |

### 標示・マーキング / 道路標識（21 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 道路標識 自転車および歩行者専用（市場前の通路）decal | `decal/road-sign-bicycle-pedestrian-only-market-path` | https://3d.freegameui.net/decals/road-sign-bicycle-pedestrian-only-market-path | 0.7 MB、1024×1024 px、1 枚 2×2 m | 標識板の面に投影して使えます。 | decals-002 |
| 道路標識（補助標識「ここから」・白地に黒文字） | `decal/road-sign-jp-auxiliary-plate-koko-kara` | https://3d.freegameui.net/decals/road-sign-jp-auxiliary-plate-koko-kara | 0.2 MB、1024×512 px、1 枚 2×1 m | 標識板の面に貼って、本標識と組み合わせて使えます。 | decals-004 |
| 道路標識・補助標識「学校前・速度30」 | `decal/road-sign-jp-auxiliary-school-zone-speed-30` | https://3d.freegameui.net/decals/road-sign-jp-auxiliary-school-zone-speed-30 | 60 KB、1024×512 px、1 枚 2×1 m | 標識板の面に投影して、通学路やスクールゾーンの表現に使えます。 | decals-005 |
| 道路標識（指定方向外進行禁止・青い円に直進と左折の矢印） | `decal/road-sign-jp-designated-direction-straight-left` | https://3d.freegameui.net/decals/road-sign-jp-designated-direction-straight-left | 0.6 MB、1024×1024 px、1 枚 2×2 m | 標識板の面に貼って、交差点や市街地の道路を演出できます。 | decals-002 |
| 道路標識（案内・方面と方向・青地に白文字・架空の地名） | `decal/road-sign-jp-guide-direction-blue-fictional-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-guide-direction-blue-fictional-push-20261031 | 15 KB、1024×512 px、1 枚 2×1 m | 標識板の面に貼って、道端や交差点、高速の入口まわりに。 | decals-005 |
| 道路標識（駐車禁止・青地に赤い輪と斜線） | `decal/road-sign-jp-no-parking-blue-red-slash-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-no-parking-blue-red-slash-push-20261031 | 53 KB、1024×1024 px、1 枚 2×2 m | 標識板に投影するだけで、市街地や住宅街の道路にそれらしい規制標識を加えられます。 | decals-005 |
| 道路標識（駐停車禁止・青地に赤い輪と×） | `decal/road-sign-jp-no-stopping-blue-red-cross-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-no-stopping-blue-red-cross-push-20261031 | 51 KB、1024×1024 px、1 枚 2×2 m | 標識板や看板に貼って、規制のある路肩や交通量の多い通りを表現できます。 | decals-005 |
| 道路標識（車両進入禁止・赤い円に白の横棒） | `decal/road-sign-jp-no-vehicle-entry-red-circle-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-no-vehicle-entry-red-circle-push-20261031 | 38 KB、1024×1024 px、1 枚 2×2 m | 標識板に投影して、一方通行の出口や路地、通行を制限した車線などに使えます。 | decals-005 |
| 道路標識（一方通行・青い横長板に白い矢印） | `decal/road-sign-jp-one-way-blue-arrow-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-one-way-blue-arrow-push-20261031 | 12 KB、1024×512 px、1 枚 2×1 m | 標識板に貼って、狭い路地や商店街、住宅街の通行方向を示せます。 | decals-005 |
| 道路標識（歩行者専用・青い円に白の親子ピクト） | `decal/road-sign-jp-pedestrians-only-blue-circle-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-pedestrians-only-blue-circle-push-20261031 | 42 KB、1024×1024 px、1 枚 2×2 m | 標識板に投影して、歩道や商店街、歩行者天国などを表現できます。 | decals-005 |
| 道路標識・車両進入禁止（校門前） | `decal/road-sign-jp-regulatory-no-entry-vehicles-school-gate` | https://3d.freegameui.net/decals/road-sign-jp-regulatory-no-entry-vehicles-school-gate | 0.5 MB、1024×1024 px、1 枚 2×2 m | 赤と白の平らな印刷調で、学校の入口や通学路、住宅街など日本の町並みシーンに合います。 | decals-003 |
| 道路標識（最高速度40・赤い輪に青い数字） | `decal/road-sign-jp-speed-limit-40-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-speed-limit-40-push-20261031 | 46 KB、1024×1024 px、1 枚 2×2 m | 標識板に貼って、道路脇のポールや幹線道路、郊外の道に使えます。 | decals-005 |
| 道路標識（止まれ・赤の逆三角） | `decal/road-sign-jp-stop-inverted-triangle-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-stop-inverted-triangle-push-20261031 | 44 KB、1024×1024 px、1 枚 2×2 m | 標識板に投影して、交差点や路地、横断部分などに使えます。 | decals-005 |
| 道路標識（警戒・動物が飛び出すおそれ・黄色のひし形に鹿） | `decal/road-sign-jp-warning-deer-crossing-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-warning-deer-crossing-push-20261031 | 58 KB、1024×1024 px、1 枚 2×2 m | 標識板に貼って、山道や田舎道、公園の周辺に使えます。 | decals-005 |
| 道路標識（警戒・踏切あり・黄色のひし形に機関車） | `decal/road-sign-jp-warning-railroad-crossing-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-warning-railroad-crossing-push-20261031 | 61 KB、1024×1024 px、1 枚 2×2 m | 標識板に投影して、線路や踏切の手前に置けます。 | decals-005 |
| 道路標識（警戒・右方屈曲・黄色のひし形に曲がる矢印） | `decal/road-sign-jp-warning-right-curve-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-warning-right-curve-push-20261031 | 59 KB、1024×1024 px、1 枚 2×2 m | 標識板に貼って、峠道や幹線道路、曲がりくねった道に使えます。 | decals-005 |
| 道路標識（警戒・学校あり・黄色のひし形に子ども2人） | `decal/road-sign-jp-warning-school-children-push-20261031` | https://3d.freegameui.net/decals/road-sign-jp-warning-school-children-push-20261031 | 50 KB、1024×1024 px、1 枚 2×2 m | 標識板に投影して、学校の近くや住宅街、横断歩道の手前に使えます。 | decals-001 |
| 道路標識（園内通路・自転車乗り入れ禁止） | `decal/road-sign-park-no-bicycle-castle-approach` | https://3d.freegameui.net/decals/road-sign-park-no-bicycle-castle-approach | 0.5 MB、1024×1024 px、1 枚 2×2 m | 公園の通路や城跡の参道などにある規制標識の板面に貼って使えます。 | decals-003 |
| 道路標識（園内通路・ペットのリード着用・放し飼い禁止） | `decal/road-sign-park-no-pets-off-leash-castle-approach` | https://3d.freegameui.net/decals/road-sign-park-no-pets-off-leash-castle-approach | 0.7 MB、1024×1024 px、1 枚 2×2 m | 平面印刷調の絵柄で、標識板や支柱、壁などに投影して使えます。 | decals-002 |
| 道路標識（園内通路・歩行者専用） | `decal/road-sign-park-pedestrian-only-castle-approach` | https://3d.freegameui.net/decals/road-sign-park-pedestrian-only-castle-approach | 0.5 MB、1024×1024 px、1 枚 2×2 m | 城や庭園へ続く園路を想定していて、標識板に投影すれば車両が入れない歩道を示せます。 | decals-003 |
| 道路標識 徐行（搬入レーン）decal | `decal/road-sign-slow-produce-delivery-lane` | https://3d.freegameui.net/decals/road-sign-slow-produce-delivery-lane | 0.5 MB、1024×1024 px、1 枚 2×2 m | 標識板に投影して、荷さばき場や市場の裏通り、業務用の出入口などを表現できます。 | decals-003 |

### 傷・劣化 / 錆・腐食（15 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| コンクリート壁上部から垂れる水染み縦筋（錆色混じり）decal | `decal/concrete-wall-top-rain-streak-rust-mixed-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-top-rain-streak-rust-mixed-restaurant-overlay-114022 | 0.3 MB、512×1024 px、1 枚 1×2 m | 上部の金属部品から錆が流れ落ちたような表情で、和風飲食店の外壁、工業地帯、古びた街の建物に向いています。 | decals-004 |
| 縦樋の継ぎ目の錆染み | `decal/downspout-joint-rust-stain-localized` | https://3d.freegameui.net/decals/downspout-joint-rust-stain-localized | 0.1 MB、1024×1024 px、1 枚 2×2 m | 管の継ぎ目の下の壁に投影すれば、水と腐食が流れ落ちた跡を表現できます。 | decals-004 |
| 留め具からの錆筋 | `decal/fastener-rust-drips` | https://3d.freegameui.net/decals/fastener-rust-drips | 0.3 MB、1024×1024 px、1 枚 2×2 m | ボルトやリベットなどの留め具から流れ落ちる錆の筋を表現した、透過付きの投影デカールです。 | decals-004 |
| 雨樋あふれの錆筋 | `decal/gutter-overflow-rust-streak-localized` | https://3d.freegameui.net/decals/gutter-overflow-rust-streak-localized | 0.3 MB、1024×1024 px、1 枚 2×2 m | 壁に投影すると、軒下や雨樋まわりの自然な経年変化を加えられます。 | decals-004 |
| 鉄板・シャッター下端の錆 | `decal/metal-rust-bottom-edge-corrosion-pigment-015110-20261008` | https://3d.freegameui.net/decals/metal-rust-bottom-edge-corrosion-pigment-015110-20261008 | 0.1 MB、1024×512 px、1 枚 2×1 m | 金属が地面に接する部分に投影すると、湿気による傷みと古さを表現できます。 | decals-004 |
| トタン屋根の錆斑 | `decal/roof-corrugated-iron-rust-patches-pigment-015110-20261008` | https://3d.freegameui.net/decals/roof-corrugated-iron-rust-patches-pigment-015110-20261008 | 0.9 MB、1024×1024 px、1 枚 2×2 m | トタン屋根の錆斑を表した、使い込まれた風合いのデカールです。 | decals-001 |
| 金属ドア枠のクリーム塗装が縁から膨れて剥げた錆斑点decal | `decal/rust-blister-paint-cream-door-frame-edge-spread-night-20261012-203410` | https://3d.freegameui.net/decals/rust-blister-paint-cream-door-frame-edge-spread-night-20261012-203410 | 0.3 MB、1024×512 px、1 枚 2×1 m | 枠や縁に沿って貼ると、放置されたドアの雰囲気が出ます。 | decals-004 |
| ドア下端の腐食（穴あき手前・橙〜黒褐色）decal | `decal/rust-corrosion-door-bottom-edge-near-perforation-night-20261012-203410` | https://3d.freegameui.net/decals/rust-corrosion-door-bottom-edge-near-perforation-night-20261012-203410 | 0.2 MB、1024×512 px、1 枚 2×1 m | 金属ドアの下部に投影すると、長年の湿気によるダメージが表現できます。 | decals-004 |
| 古い排気管の穴あき腐食の斑な群れ（黒〜赤褐色）decal | `decal/rust-perforation-cluster-exhaust-pipe-old-night-20261012-203410` | https://3d.freegameui.net/decals/rust-perforation-cluster-exhaust-pipe-old-night-20261012-203410 | 0.7 MB、1024×1024 px、1 枚 2×2 m | パイプやダクト、薄い金属に投影して、進行した腐食を表現できます。 | decals-002 |
| ダクト吊りボルトから垂れる錆の縦筋（短く密集）decal | `decal/rust-streak-duct-hanger-bolt-night-20261012-203410` | https://3d.freegameui.net/decals/rust-streak-duct-hanger-bolt-night-20261012-203410 | 0.3 MB、1024×1024 px、1 枚 2×2 m | ボルトやブラケット、天井設備の下に投影すると、水が伝った跡を表現できます。 | decals-004 |
| ガス配管フランジ継ぎ目から垂れる錆の縦筋decal | `decal/rust-streak-gas-pipe-flange-joint-night-20261012-203410` | https://3d.freegameui.net/decals/rust-streak-gas-pipe-flange-joint-night-20261012-203410 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 配管の接続部やバルブ、フランジの下に貼ると、説得力のある経年変化が出せます。 | decals-004 |
| パイプクランプ跡から垂れる錆の縦筋（細く長い）decal | `decal/rust-streak-pipe-clamp-thin-long-night-20261012-203410` | https://3d.freegameui.net/decals/rust-streak-pipe-clamp-thin-long-night-20261012-203410 | 0.1 MB、1024×1024 px、1 枚 2×2 m | クランプやブラケット、配管の支持部の下に投影すると、さりげないリアルな流れ跡になります。 | decals-004 |
| 銅パイプ継ぎ目の緑青（筋状に垂れる）decal | `decal/rust-verdigris-copper-pipe-joint-drip-night-20261012-203410` | https://3d.freegameui.net/decals/rust-verdigris-copper-pipe-joint-drip-night-20261012-203410 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 配管の接続部や銅の金具に貼ると、経年による酸化を表現できます。 | decals-004 |
| 亜鉛メッキダクトの白錆斑（粉状）decal | `decal/rust-white-galvanized-duct-powdery-patches-night-20261012-203410` | https://3d.freegameui.net/decals/rust-white-galvanized-duct-powdery-patches-night-20261012-203410 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 亜鉛メッキの金属やダクト、板金パネルに投影して酸化を加えられます。 | decals-003 |
| 路上設備のボルト錆輪 | `decal/street-fixture-bolt-rust-ring` | https://3d.freegameui.net/decals/street-fixture-bolt-rust-ring | 0.2 MB、1024×1024 px、1 枚 2×2 m | ポールや標識、手すりなどの路上設備に投影して、風化した質感を加えられます。 | decals-004 |

### 看板・ロゴ / 店の看板（13 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 架空バーの看板（カクテルグラスイラスト・紺地） | `decal/signage-bar-board-cocktail-glass-navy-night-20261012-153429` | https://3d.freegameui.net/decals/signage-bar-board-cocktail-glass-navy-night-20261012-153429 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 塗装風のフラットな見た目で、町並みや都市のシーンに合います。 | decals-004 |
| 架空理髪店の看板（ポールストライプ・赤青） | `decal/signage-barbershop-board-pole-stripe-red-blue-night-20261012-153429` | https://3d.freegameui.net/decals/signage-barbershop-board-pole-stripe-red-blue-night-20261012-153429 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 店先、壁面サイン、吊り看板に使えば、通りや町並みにクラシックな床屋の雰囲気が出ます。 | decals-003 |
| 架空ハンバーガー店の看板（バーガーイラスト・黄地） | `decal/signage-burger-shop-board-patty-yellow-night-20261012-153429` | https://3d.freegameui.net/decals/signage-burger-shop-board-patty-yellow-night-20261012-153429 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 店先の看板や道路沿いのサイン、壁面ボードに投影して使えます。 | decals-003 |
| 架空カフェの看板（コーヒーカップイラスト・クリーム地） | `decal/signage-cafe-board-coffee-cup-cream-night-20261012-153429` | https://3d.freegameui.net/decals/signage-cafe-board-coffee-cup-cream-night-20261012-153429 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 店先や立て看板、壁面サインに投影すると、町並みや商店街に居心地のよいカフェの雰囲気を出せます。 | decals-002 |
| レトロなブリキ看板風（架空モーターオイル・青・使用感あり） | `decal/signage-enamel-tin-sign-motoroil-blue-worn-night-20261012-153429` | https://3d.freegameui.net/decals/signage-enamel-tin-sign-motoroil-blue-worn-night-20261012-153429 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 縁に使用感があり、ガレージの壁やガソリンスタンド、工房、路面店に投影すると、ヴィンテージなアメリカ風や昭和風の雰囲気を出せます。 | decals-003 |
| レトロなホーロー看板風（架空炭酸飲料・赤・使用感あり） | `decal/signage-enamel-tin-sign-soda-red-worn-night-20261012-153429` | https://3d.freegameui.net/decals/signage-enamel-tin-sign-soda-red-worn-night-20261012-153429 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 使用感のある色褪せた仕上がりで、商店の壁やダイナー、路地、古い店先に投影すると、昭和風の懐かしい雰囲気を加えられます。 | decals-003 |
| 架空コインランドリーの看板（洗濯機イラスト・青地） | `decal/signage-laundromat-board-washer-blue-night-20261012-153429` | https://3d.freegameui.net/decals/signage-laundromat-board-washer-blue-night-20261012-153429 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 店先の看板や建物の正面、壁パネルに投影すると、日本風の街並みに身近な商店の雰囲気を出せます。 | decals-003 |
| ネオンサイン風看板「24H」（シアン・配管表現） | `decal/signage-neon-24h-sign-cyan-night-20261012-153429` | https://3d.freegameui.net/decals/signage-neon-24h-sign-cyan-night-20261012-153429 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 店の壁や看板、窓枠に投影すると、24時間営業の雰囲気を出せます。 | decals-004 |
| ネオンサイン風看板「BAR」（マゼンタ・配管表現） | `decal/signage-neon-bar-sign-magenta-night-20261012-153429` | https://3d.freegameui.net/decals/signage-neon-bar-sign-magenta-night-20261012-153429 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 壁やドア、看板に投影して、歓楽街の飲み屋らしさを演出できます。 | decals-004 |
| ネオンサイン風看板「OPEN」（ライムグリーン・配管表現） | `decal/signage-neon-open-sign-lime-night-20261012-153429` | https://3d.freegameui.net/decals/signage-neon-open-sign-lime-night-20261012-153429 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 店の窓やドア、壁面ボードに投影すると、営業中の雰囲気を出せます。 | decals-004 |
| ネオンサイン風看板（架空店名「LUNA DINER」・オレンジ・配管表現） | `decal/signage-neon-shopname-sign-orange-luna-night-20261012-153429` | https://3d.freegameui.net/decals/signage-neon-shopname-sign-orange-luna-night-20261012-153429 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 配管（チューブ）風の表現で、外壁や屋上、看板に投影すると、ロードサイドのレストランに印象的な個性を与えられます。 | decals-004 |
| ホーロー看板（架空の「コトリ印 みかんサイダー」・レトロ） | `decal/signboard-enamel-retro-mikan-cider-push-20261031` | https://3d.freegameui.net/decals/signboard-enamel-retro-mikan-cider-push-20261031 | 0.3 MB、512×1024 px、1 枚 1×2 m | 古い商店の壁やフェンス、路地の面に投影すると、昭和の懐かしい雰囲気を出せます。 | decals-004 |
| 看板 縦長の張り出し看板（架空の麻雀店「MAHJONG 168」・牌のピクト・赤×黄） | `decal/signboard-projecting-mahjong-168-red-yellow` | https://3d.freegameui.net/decals/signboard-projecting-mahjong-168-red-yellow | 0.3 MB、512×1024 px、1 枚 1×2 m | 縦型の吊り看板パネルに投影すると街の雰囲気が出ます。 | decals-004 |

### 染み・汚れ / 足跡・タイヤ痕（10 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 鳥の三本指足跡の列decal | `decal/bird-foot-track-trail-pigeon-night-20261012-212137` | https://3d.freegameui.net/decals/bird-foot-track-trail-pigeon-night-20261012-212137 | 41 KB、1024×512 px、1 枚 2×1 m | 舗装、埃っぽい地面、縁などに投影すると、小さな生き物の気配が加わります。 | decals-005 |
| 横断歩道手前のタイヤ黒跡 | `decal/crosswalk-tire-black-marks-overlay-20261008` | https://3d.freegameui.net/decals/crosswalk-tire-black-marks-overlay-20261008 | 0.2 MB、1024×1024 px、1 枚 2×2 m | 路面に投影すると、交差点での急ブレーキや停止による汚れを加えられます。 | decals-004 |
| 縁石のタイヤ擦れ | `decal/curb-tire-scuff` | https://3d.freegameui.net/decals/curb-tire-scuff | 0.3 MB、1024×1024 px、1 枚 2×2 m | 角や駐車スペースの縁石に貼ると、車がこすれてきた年月を感じさせます。 | decals-004 |
| 小走りの犬の足跡の列decal | `decal/dog-paw-print-trail-trotting-night-20261012-212137` | https://3d.freegameui.net/decals/dog-paw-print-trail-trotting-night-20261012-212137 | 0.1 MB、1024×512 px、1 枚 2×1 m | 土やぬかるみ、雪、床、舗装に投影すれば、動物が通った痕跡を残せます。 | decals-004 |
| 泥はねした直進タイヤ痕（対の泥帯）decal | `decal/muddy-tire-track-pair-straight-splash-night-20261012-212137` | https://3d.freegameui.net/decals/muddy-tire-track-pair-straight-splash-night-20261012-212137 | 0.4 MB、1024×512 px、1 枚 2×1 m | 道路や畑、工事現場に投影すると、車両が通ったばかりの様子を表現できます。 | decals-003 |
| 白ペンキを踏んだ片足分の靴跡decal | `decal/paint-shoe-print-footstep-single-wet-white-restaurant-overlay-1527343529800000` | https://3d.freegameui.net/decals/paint-shoe-print-footstep-single-wet-white-restaurant-overlay-1527343529800000 | 0.5 MB、1024×1024 px、1 枚 2×2 m | マットな跡を床に投影すれば、最近の出来事や誰かが通った気配を示せます。 | decals-003 |
| 暗赤ペンキを踏んで徐々に薄くなる足跡の連なりdecal | `decal/paint-shoe-print-footstep-trail-fading-dark-red-restaurant-overlay-1527343529800000` | https://3d.freegameui.net/decals/paint-shoe-print-footstep-trail-fading-dark-red-restaurant-overlay-1527343529800000 | 0.3 MB、1024×1024 px、1 枚 2×2 m | 床に投影すると、誰かが立ち去った小さな物語を伝えられます。 | decals-004 |
| 急ブレーキのタイヤスキッド痕（対の黒い帯）decal | `decal/tire-skid-mark-pair-hard-brake-night-20261012-212137` | https://3d.freegameui.net/decals/tire-skid-mark-pair-hard-brake-night-20261012-212137 | 0.2 MB、1024×512 px、1 枚 2×1 m | アスファルトの道路や駐車場、交差点に貼ると、ヒヤリとした場面や事故の気配を演出できます。 | decals-004 |
| 途切れ途切れの短いタイヤスキッド痕decal | `decal/tire-skid-mark-short-stutter-abs-night-20261012-212137` | https://3d.freegameui.net/decals/tire-skid-mark-short-stutter-abs-night-20261012-212137 | 88 KB、1024×512 px、1 枚 2×1 m | 道路や駐車場、交差点に貼ると、さりげない路面の痕跡を加えられます。 | decals-005 |
| 急ハンドルで曲がったタイヤスキッド痕decal | `decal/tire-skid-mark-single-curved-swerve-night-20261012-212137` | https://3d.freegameui.net/decals/tire-skid-mark-single-curved-swerve-night-20261012-212137 | 0.3 MB、1024×1024 px、1 枚 2×2 m | アスファルトの道路や幹線道路、駐車場に貼ると、危険回避の場面を想像させます。 | decals-004 |

### 標示・マーキング / 機材・設備の表示（9 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 車両ラベル 救急車後部の反射シェブロン帯（赤と黄、架空） | `decal/decal-ambulance-rear-reflective-chevron-red-yellow` | https://3d.freegameui.net/decals/decal-ambulance-rear-reflective-chevron-red-yellow | 0.2 MB、1024×512 px、1 枚 2×1 m | 救急車などの緊急車両に目立つ模様を加えられ、市街地や病院の入口、事故現場を舞台にしたレースや救助、シミュレーション系のゲームに合います。 | decals-004 |
| 消防車機材庫の注意ラベル（赤地白文字、架空の機材名） | `decal/decal-fire-truck-equipment-compartment-label-caution-red` | https://3d.freegameui.net/decals/decal-fire-truck-equipment-compartment-label-caution-red | 0.2 MB、1024×512 px、1 枚 2×1 m | 消防車の機材庫に貼る注意ラベルのデカールです。 | decals-004 |
| ラベル 貨車の検査・荷重標記（白・架空の数値） | `decal/decal-freight-wagon-inspection-stencil-plate-white` | https://3d.freegameui.net/decals/decal-freight-wagon-inspection-stencil-plate-white | 0.2 MB、1024×512 px、1 枚 2×1 m | 数値は架空のものなので、そのまま使えます。 | decals-004 |
| ミニショベルの旋回範囲注意ラベル（黄地黒文字、架空） | `decal/decal-mini-excavator-swing-radius-caution-label-yellow` | https://3d.freegameui.net/decals/decal-mini-excavator-swing-radius-caution-label-yellow | 0.3 MB、1024×512 px、1 枚 2×1 m | 建設機械の銘板や警告パネル向けのフラットな印刷表現で、工事現場や資材置き場、作業車両のプロップ、シミュレーションゲームなどにリアルな安全表示を加えるのに適しています。 | decals-004 |
| 日本語ラベル 火気厳禁 NO FIRE | `decal/label-katakana-no-fire-flame-yellow-20561022` | https://3d.freegameui.net/decals/label-katakana-no-fire-flame-yellow-20561022 | 0.1 MB、1024×1024 px、1 枚 2×2 m | タンクや機械、壁の看板面として使え、和風テイストのSFや工業地帯、ディストピアな都市シーンに向いています。 | decals-004 |
| 配管ラベル 壁面配管の内容物表示と流れ矢印（コード生成） | `decal/label-pipe-wall-content-flow-arrow` | https://3d.freegameui.net/decals/label-pipe-wall-content-flow-arrow | 51 KB、1024×512 px、1 枚 2×1 m | 壁面の配管に貼る、内容物表示と流れ矢印つきの配管ラベルのデカールです。 | decals-005 |
| ハザード警告ラベル DANGER 高電圧 | `decal/label-signal-danger-bolt-danger-20261022` | https://3d.freegameui.net/decals/label-signal-danger-bolt-danger-20261022 | 68 KB、1024×512 px、1 枚 2×1 m | 変圧器やパネル、ドアに貼って感電の危険を示すのに使え、SFや工業系のシーンに向いています。 | decals-005 |
| ハザード警告ラベル 配電箱の高電圧警告（DANGER・高電圧・コード生成） | `decal/label-signal-junction-box-high-voltage` | https://3d.freegameui.net/decals/label-signal-junction-box-high-voltage | 63 KB、1024×512 px、1 枚 2×1 m | 配電箱や信号機の制御箱などに貼る、白・赤・黄の高電圧警告ラベルのデカールです。 | decals-005 |
| 埋設配管マーキング記号（水色のV字切り返し線・使用感あり） | `decal/utility-line-marking-spray-v-notch-blue-worn-night-20261012-153429` | https://3d.freegameui.net/decals/utility-line-marking-spray-v-notch-blue-worn-night-20261012-153429 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 工事現場付近の道路や歩道、舗装面に投影してください。 | decals-003 |

### 傷・劣化 / 摩耗・傷（9 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| コンクリート壁の塗装剥離（大判・帯状に剥がれる）decal | `decal/concrete-wall-paint-peel-large-flaking-strips-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-paint-peel-large-flaking-strips-restaurant-overlay-114022 | 1.0 MB、1024×1024 px、1 枚 2×2 m | リアルな都市系・廃墟系のゲーム環境に向いています。 | decals-002 |
| コンクリート壁の塗装斑剥離（下地露出・中規模）decal | `decal/concrete-wall-paint-peel-patchy-exposed-substrate-restaurant-overlay-114022` | https://3d.freegameui.net/decals/concrete-wall-paint-peel-patchy-exposed-substrate-restaurant-overlay-114022 | 1.0 MB、1024×1024 px、1 枚 2×2 m | 和風飲食店の壁、路地、工場内部、廃屋などに説得力のある傷みを加えます。 | decals-002 |
| 扉まわりの手擦れ | `decal/doorway-hand-scuff` | https://3d.freegameui.net/decals/doorway-hand-scuff | 0.3 MB、1024×1024 px、1 枚 2×2 m | 塗装された金属の扉や枠になじみ、取っ手や縁の付近に投影すると、よく使われている様子が出ます。 | decals-004 |
| 掲示板の紙の剥がれ跡 | `decal/notice-board-paper-residue` | https://3d.freegameui.net/decals/notice-board-paper-residue | 0.3 MB、1024×1024 px、1 枚 2×2 m | 透過付きで貼れるので、掲示板や貼り紙用の壁に、古びて放置された雰囲気を加えられます。 | decals-004 |
| 塗装剥離の散布跡 | `decal/paint-flake-scatter` | https://3d.freegameui.net/decals/paint-flake-scatter | 0.6 MB、1024×1024 px、1 枚 2×2 m | 手すりやドア、機械などの金属面に向いています。 | decals-002 |
| 塗装金属の擦れ | `decal/painted-metal-rub` | https://3d.freegameui.net/decals/painted-metal-rub | 0.2 MB、1024×1024 px、1 枚 2×2 m | 塗装された金属の擦れや摩耗を表した、繰り返しのない投影デカールで、透明のアルファ付きです。 | decals-004 |
| ポスターの剥がれ跡 | `decal/poster-paper-peel` | https://3d.freegameui.net/decals/poster-paper-peel | 0.5 MB、1024×1024 px、1 枚 2×2 m | 貼られたポスターが破れて剥がれ、紙の跡が残った様子のデカールです。 | decals-003 |
| 塗装シャッターの擦過傷 | `decal/shutter-paint-scuffs` | https://3d.freegameui.net/decals/shutter-paint-scuffs | 87 KB、1024×1024 px、1 枚 2×2 m | 巻き上げシャッターや金属の扉に投影して、日本の商店街、路地裏、ガレージ、店先に使用感を足せます。 | decals-005 |
| 板塀の風化した灰色パッチ（色褪せ） | `decal/wood-fence-weathered-gray-patch` | https://3d.freegameui.net/decals/wood-fence-weathered-gray-patch | 0.6 MB、512×1024 px、1 枚 1×2 m | 板塀向けの、日焼けして色褪せた灰色の風化パッチを表現した投影デカールです。 | decals-002 |

### 看板・ロゴ / ロゴ・エンブレム（7 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 架空企業ロゴ（観覧施設の土産物店エンブレム） | `decal/corp-logo-fairytale-park-souvenir-shop-emblem` | https://3d.freegameui.net/decals/corp-logo-fairytale-park-souvenir-shop-emblem | 0.1 MB、1024×1024 px、1 枚 2×2 m | 金と紺を基調にしたフラットな印刷調で、店の看板やファサード、紙袋、壁面パネルなどに貼って使えます。 | decals-004 |
| 架空企業ロゴ(食品飲料「FIR & BARREL」マーク単体・緑)decal | `decal/corp-logo-foodbev-fir-and-barrel-mark-green-night-20261019-012653` | https://3d.freegameui.net/decals/corp-logo-foodbev-fir-and-barrel-mark-green-night-20261019-012653 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 看板や木箱、樽、店先、パッケージなどに投影できます。 | decals-003 |
| 架空企業ロゴ(焙煎「NUTSHELL ROASTERS」マーク単体・茶)decal | `decal/corp-logo-foodbev-nutshell-roasters-mark-brown-night-20261019-012653` | https://3d.freegameui.net/decals/corp-logo-foodbev-nutshell-roasters-mark-brown-night-20261019-012653 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 看板や麻袋、カップ、ショーウィンドウ、パッケージなどに投影できます。 | decals-003 |
| 架空企業ロゴ(飲食「RED KETTLE」丸型プレート地・赤)decal | `decal/corp-logo-foodbev-redkettle-bistro-plate-red-night-20261019-012653` | https://3d.freegameui.net/decals/corp-logo-foodbev-redkettle-bistro-plate-red-night-20261019-012653 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 看板やメニュー、窓、壁、食器などに投影できます。 | decals-002 |
| 架空企業ロゴ(レトロ商店「RIVERSIDE GENERAL STORE」マーク単体・マルーン)decal | `decal/corp-logo-retro-riverside-general-store-mark-maroon-night-20261019-012653` | https://3d.freegameui.net/decals/corp-logo-retro-riverside-general-store-mark-maroon-night-20261019-012653 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 店先や看板、木箱、パッケージなどに投影して使えます。 | decals-003 |
| 架空企業ロゴ SKYLINE ORBITAL 配送マーク | `decal/corp-logo-skyline-orbital-logistics-mark-night-20261024` | https://3d.freegameui.net/decals/corp-logo-skyline-orbital-logistics-mark-night-20261024 | 0.5 MB、1024×1024 px、1 枚 2×2 m | 貨物コンテナやドローン、配送車両、倉庫の壁、看板などに使えます。 | decals-003 |
| 架空企業ロゴ(銀行風「ANCHORSTONE TRUST」丸型プレート地・金)decal | `decal/corp-logo-town-bank-anchorstone-trust-plate-gold-night-20261019-012653` | https://3d.freegameui.net/decals/corp-logo-town-bank-anchorstone-trust-plate-gold-night-20261019-012653 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 建物の外壁やドア、窓、看板、カウンターなどに投影して、街に信頼感のある金融機関を演出できます。 | decals-002 |

### グラフィティ・アート / ストリートアート（7 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 果物クレートのステンシル産地スタンプ（紺）decal | `decal/streetart-crate-stencil-orchard-stamp-navy-night-20261031` | https://3d.freegameui.net/decals/streetart-crate-stencil-orchard-stamp-navy-night-20261031 | 0.2 MB、1024×512 px、1 枚 2×1 m | 木箱や段ボール箱に投影すると、市場や青果の取り扱いらしいリアルな細部が加わります。 | decals-004 |
| 鮮魚市場の壁画断片（魚モチーフ・青）decal | `decal/streetart-fish-market-mural-fragment-blue` | https://3d.freegameui.net/decals/streetart-fish-market-mural-fragment-blue | 0.3 MB、1024×512 px、1 枚 2×1 m | シャッターに描かれたようなフラットなインクの質感で、壁やシャッター、フェンスに投影して使います。 | decals-002 |
| 青果市場シャッターの壁画断片（果物モチーフ）decal | `decal/streetart-market-shutter-mural-orchard-fruit-night-20261101` | https://3d.freegameui.net/decals/streetart-market-shutter-mural-orchard-fruit-night-20261101 | 98 KB、1024×512 px、1 枚 2×1 m | フラットな色使いで、金属製のシャッターや市場の壁に手描きの明るい雰囲気を加えられます。 | decals-004 |
| ストリートアート ペーストアップ 破れた架空都市図の断片 | `decal/streetart-pasteup-torn-city-map-fragment-night-20261024` | https://3d.freegameui.net/decals/streetart-pasteup-torn-city-map-fragment-night-20261024 | 0.6 MB、512×1024 px、1 枚 1×2 m | フラットな紙の印刷の質感で、壁や看板、配電箱に合います。 | decals-002 |
| ペーストアップ(破れたポスターの断片・モノクロ×クリーム)decal | `decal/streetart-pasteup-torn-poster-fragment-mono-cream` | https://3d.freegameui.net/decals/streetart-pasteup-torn-poster-fragment-mono-cream | 1.0 MB、1024×1024 px、1 枚 2×2 m | 壁やフェンス、扉に投影すると、重ね貼りされて風化した街のポスターらしい細部が加わります。 | decals-002 |
| ベーカリー外壁のステンシル麦束マーク（クリーム）decal | `decal/streetart-stencil-bakery-wall-wheat-sheaf-cream` | https://3d.freegameui.net/decals/streetart-stencil-bakery-wall-wheat-sheaf-cream | 0.3 MB、1024×1024 px、1 枚 2×2 m | 商店街や小さな町の店先、食べ物の店がある日本の町並みシーンに向いています。 | decals-004 |
| ストリートアート（ガード下のステンシル・タグの断片・灰×黒） | `decal/streetart-stencil-tag-underpass-fragment` | https://3d.freegameui.net/decals/streetart-stencil-tag-underpass-fragment | 0.1 MB、1024×512 px、1 枚 2×1 m | コンクリート壁や柱、シャッターに貼るだけで、路地裏や高架下、都市の街並みに雑多な雰囲気を加えられます。 | decals-004 |

### 設置物 / 点検蓋・小型金物（7 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 点検蓋上面 小型金属プレート（角丸・使用感） | `decal/block-paving-small-metal-plate-worn-corners` | https://3d.freegameui.net/decals/block-paving-small-metal-plate-worn-corners | 0.4 MB、1024×512 px、1 枚 2×1 m | 舗道や道路、ブロック敷きの地面に投影して設置物のディテールを加えられます。 | decals-004 |
| 境界鋲・測量鋲(丸型・真鍮色・使用感)decal | `decal/boundary-survey-marker-round-brass-stud-worn-night-20261013-092810` | https://3d.freegameui.net/decals/boundary-survey-marker-round-brass-stud-worn-night-20261013-092810 | 0.9 MB、1024×1024 px、1 枚 2×2 m | 日本の町並みや市街地、路面や地面に投影できます。 | decals-002 |
| 消火栓小蓋上面(「止水」刻印・丸型・赤塗装剥げ)decal | `decal/fire-hydrant-valve-cover-round-painted-chipped-night-20261013-092810` | https://3d.freegameui.net/decals/fire-hydrant-valve-cover-round-painted-chipped-night-20261013-092810 | 1.6 MB、1024×1024 px、1 枚 2×2 m | 路面や地面メッシュに投影して、街中の設備蓋を配置できます。 | decals-001 |
| ガス点検蓋上面(丸型・黄色塗装・新品)decal | `decal/gas-utility-inspection-cover-round-yellow-fresh-night-20261013-092810` | https://3d.freegameui.net/decals/gas-utility-inspection-cover-round-yellow-fresh-night-20261013-092810 | 1.4 MB、1024×1024 px、1 枚 2×2 m | 道路や歩道に投影して、足元の設備ディテールを加えられます。 | decals-001 |
| 角形ハンドホール蓋上面(縞鋼板・四隅ボルト・使用感)decal | `decal/square-handhole-cover-checker-plate-bolted-worn-night-20261012-235134` | https://3d.freegameui.net/decals/square-handhole-cover-checker-plate-bolted-worn-night-20261012-235134 | 1.7 MB、1024×1024 px、1 枚 2×2 m | 舗装や地面に投影して、設備の細部として使えます。 | decals-001 |
| 角形点検蓋上面(鋳鉄・くぼみパネル・錆)decal | `decal/square-inspection-cover-cast-iron-recessed-panel-rusty-night-20261012-235134` | https://3d.freegameui.net/decals/square-inspection-cover-cast-iron-recessed-panel-rusty-night-20261012-235134 | 1.5 MB、1024×1024 px、1 枚 2×2 m | 舗装や地面に投影すると、道路や歩道にそれらしい設備が加わります。 | decals-001 |
| 雨水ます蓋上面(放射リブ・丸型・新品)decal | `decal/storm-catch-basin-lid-ribbed-round-fresh-printed` | https://3d.freegameui.net/decals/storm-catch-basin-lid-ribbed-round-fresh-printed | 1.9 MB、1024×1024 px、1 枚 2×2 m | 道路や歩道、舗装面に投影して使います。 | decals-001 |

### 設置物 / 排水ます・グレーチング（5 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 自転車対応細目グレーチング上面(細密メッシュ・鋼色・使用感)decal | `decal/bicycle-safe-fine-mesh-grate-steel-worn` | https://3d.freegameui.net/decals/bicycle-safe-fine-mesh-grate-steel-worn | 0.6 MB、1024×512 px、1 枚 2×1 m | 道路や歩道の側溝、排水口の蓋に投影すると、ジオメトリを増やさずに街のディテールを足せます。 | decals-002 |
| 集水ます蓋上面(角形ルーバー・苔と汚れ)decal | `decal/catch-basin-lid-square-louver-mossy-night-20261013-092810` | https://3d.freegameui.net/decals/catch-basin-lid-square-louver-mossy-night-20261013-092810 | 1.7 MB、1024×1024 px、1 枚 2×2 m | 道路や歩道、側溝に投影して街のディテールを加えられます。 | decals-001 |
| 側溝グレーチング上面(長方形スリット・溶融亜鉛めっき・新品)decal | `decal/curb-drain-slot-grate-galvanized-fresh-printed` | https://3d.freegameui.net/decals/curb-drain-slot-grate-galvanized-fresh-printed | 0.4 MB、1024×512 px、1 枚 2×1 m | 道路脇や歩道、舗装面に投影すると、形状を追加せずに排水設備の細部を加えられます。 | decals-003 |
| 重荷重用グレーチング上面(斜め格子バー・重錆)decal | `decal/heavy-load-bar-grate-diagonal-pattern-rusty` | https://3d.freegameui.net/decals/heavy-load-bar-grate-diagonal-pattern-rusty | 0.6 MB、1024×512 px、1 枚 2×1 m | 地面に投影するだけで、余分なジオメトリなしに排水溝や床の格子を表現できます。 | decals-002 |
| 排水グレーチング上面(格子メッシュ・黒鉄色・泥汚れ)decal | `decal/road-grating-square-mesh-black-iron-muddy-night-20261012-235134` | https://3d.freegameui.net/decals/road-grating-square-mesh-black-iron-muddy-night-20261012-235134 | 1.7 MB、1024×1024 px、1 枚 2×2 m | 道路や歩道、側溝に投影して、排水口のディテールを加えられます。 | decals-001 |

### 設置物 / マンホール蓋（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| マンホール蓋上面(「汚水」刻印・鋳鉄・泥汚れ)decal | `decal/manhole-cover-sewage-kanji-muddy-night-20261012-235134` | https://3d.freegameui.net/decals/manhole-cover-sewage-kanji-muddy-night-20261012-235134 | 1.8 MB、1024×1024 px、1 枚 2×2 m | 道路や舗装に投影して、街のディテールを加えられます。 | decals-001 |
| マンホール蓋上面(「雨水」刻印・鋳鉄・風化)decal | `decal/manhole-cover-storm-drain-kanji-weathered-night-20261012-235134` | https://3d.freegameui.net/decals/manhole-cover-storm-drain-kanji-weathered-night-20261012-235134 | 1.8 MB、1024×1024 px、1 枚 2×2 m | 車道・歩道の「雨水」マンホール。標準 2m は大きいので約 0.6m に縮める | decals-001 |
| マンホール蓋上面(亀甲模様・鋳鉄・使用感)decal | `decal/manhole-cover-tortoise-shell-cast-iron-worn-night-20261012-235134` | https://3d.freegameui.net/decals/manhole-cover-tortoise-shell-cast-iron-worn-night-20261012-235134 | 1.7 MB、1024×1024 px、1 枚 2×2 m | 無地（亀甲模様）のマンホール。約 0.6m に縮める | decals-001 |
| マンホール蓋上面(「上水」刻印・鋳鉄・新品)decal | `decal/manhole-cover-water-supply-kanji-fresh-night-20261012-235134` | https://3d.freegameui.net/decals/manhole-cover-water-supply-kanji-fresh-night-20261012-235134 | 1.4 MB、1024×1024 px、1 枚 2×2 m | 道路や舗装に投影して、くっきりとした設備のディテールを加えられます。 | decals-001 |

### 標示・マーキング / 注意・安全標示（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| ハザード警告サイン HIGH VOLTAGE（橙・高電圧） | `decal/label-danger-high-voltage-bolt-orange-20261021` | https://3d.freegameui.net/decals/label-danger-high-voltage-bolt-orange-20261021 | 96 KB、1024×1024 px、1 枚 2×2 m | サイバーパンクのネオンテック調で、配電盤、発電機、扉、壁などに使えます。 | decals-004 |
| ハザード枠の床標示 立入禁止 | `decal/label-stencilframe--f2c200-20961022` | https://3d.freegameui.net/decals/label-stencilframe--f2c200-20961022 | 40 KB、1024×512 px、1 枚 2×1 m | 床や地面、壁に投影して立入禁止区域を示せます。 | decals-005 |
| ペンキ標識(落石注意ピクトグラム・黄黒)decal | `decal/paint-stencil-warning-rockfall-yellow-black-push-20261031` | https://3d.freegameui.net/decals/paint-stencil-warning-rockfall-yellow-black-push-20261031 | 0.4 MB、1024×1024 px、1 枚 2×2 m | フラットな印刷風マーキングとして投影し、山道やトンネル、崖での危険を知らせます。 | decals-003 |
| 工場床 黄黒ハザード縞の帯（新品に近い） | `decal/warehouse-floor-hazard-stripe-yellow-black-band-night-20261012-150558` | https://3d.freegameui.net/decals/warehouse-floor-hazard-stripe-yellow-black-band-night-20261012-150558 | 0.2 MB、1024×512 px、1 枚 2×1 m | 工場や倉庫のコンクリート床に投影して、危険区域や段差、機械まわりを示せます。 | decals-004 |

### 看板・ロゴ / ポスター・札（2 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 貼り紙ポスター（架空の飲食店アルバイト募集・白・端が少し剥がれ） | `decal/signage-poster-job-wanted-staff-white-peel-night-20261012-153429` | https://3d.freegameui.net/decals/signage-poster-job-wanted-staff-white-peel-night-20261012-153429 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 架空の飲食店のアルバイト募集を告知する、白地の貼り紙ポスターのデカールです。 | decals-003 |
| 貼り紙ポスター（架空のライブイベント告知・黒地・端が少し剥がれ） | `decal/signage-poster-live-event-band-black-peel-night-20261012-153429` | https://3d.freegameui.net/decals/signage-poster-live-event-band-black-peel-night-20261012-153429 | 0.7 MB、1024×1024 px、1 枚 2×2 m | 架空のライブイベントを告知する、黒地で端が少し剥がれた貼り紙ポスターのデカールです。 | decals-002 |

### 看板・ロゴ / 案内サイン（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| ライブ会場サイン(壁掛け非常口表示「非常口」矢印付き・赤×白) | `decal/stage-sign-emergency-exit-wall-red-night-20261014-170023` | https://3d.freegameui.net/decals/stage-sign-emergency-exit-wall-red-night-20261014-170023 | 0.4 MB、1024×1024 px、1 枚 2×2 m | 壁や看板パネルに投影すると、本物らしい安全表示を加えられます。 | decals-003 |

## モデル（GLB）

### 建物・人工物 / 建物・外観（48 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 屋台キット | `model/cyber-street-food-stall-kit` | https://3d.freegameui.net/models/cyber-street-food-stall-kit | 27.3 MB、8,528 三角形、11.26×2.66×1.94 m | 麺・ラーメンの屋台、串焼きの屋台、キッチンカーに加え、丸椅子、提灯、暖簾といった小物も含みます。 | models-003 |
| 下町の長屋（外装＋内装） | `model/house-shitamachi-rowhouse-kit` | https://3d.freegameui.net/models/house-shitamachi-rowhouse-kit | 100.4 MB（重い）、54,852 三角形、17.27×7.73×8.72 m | 昭和レトロの町並みや路地裏のシーン、現代日本の住宅街のレベルに向いています。 | big-house-shitamachi-rowhouse-kit（分割） |
| 戸建Aの家（外装＋内装） | `model/house-suburban-a-kit` | https://3d.freegameui.net/models/house-suburban-a-kit | 62.4 MB（重い）、15,338 三角形、8.06×7.7×10.27 m | 現代日本の郊外の住宅街に合い、ライフシミュレーションや街づくりゲームなど、典型的な日本の家庭の家が欲しい場面に使えます。 | big-house-suburban-a-kit（分割） |
| 箱型Bの家（外装＋内装、6×8 m・2階） | `model/house-tokyo-box-b-kit` | https://3d.freegameui.net/models/house-tokyo-box-b-kit | 56.6 MB（重い）、15,334 三角形、6.38×6.7×8.34 m | 現代の東京の住宅街や都市の住まいのシーンに合い、ライフシミュレーションや街のシーン、現代日本の家が必要なゲームに向いています。 | big-house-tokyo-box-b-kit（分割） |
| 低層アパート（外装＋内装） | `model/house-tokyo-low-rise-apartment-kit` | https://3d.freegameui.net/models/house-tokyo-low-rise-apartment-kit | 71.2 MB（重い）、38,250 三角形、19.06×6.79×8.65 m | 外廊下と外階段を備え、現代日本の住宅街や一人暮らしの部屋の舞台づくりに向いています。 | big-house-tokyo-low-rise-apartment-kit（分割） |
| 狭小Cの家（外装＋内装、4×9 m・3階） | `model/house-tokyo-narrow-c-kit` | https://3d.freegameui.net/models/house-tokyo-narrow-c-kit | 76.7 MB（重い）、19,554 三角形、5.18×9.98×10.8 m | 現代日本の住宅街、生活シミュレーション、街づくりゲームに適しています。 | big-house-tokyo-narrow-c-kit（分割） |
| Kabukicho nightlife facade kit | `model/kabukicho-night-facade-kit` | https://3d.freegameui.net/models/kabukicho-night-facade-kit | 48.8 MB（重い）、11,364 三角形、10.64×20.69×11.2 m | 雑居ビル、ネオン看板や電飾看板、シャッターを備えた、歌舞伎町風の夜の繁華街ファサードを再現するリアルな3Dモデルキットです。 | big-kabukicho-night-facade-kit（分割） |
| ホームの待合室 | `model/railway-platform-waiting-room-kit` | https://3d.freegameui.net/models/railway-platform-waiting-room-kit | 22.5 MB、8,958 三角形、9.37×2.77×3.25 m | ベンチのある待合所として、駅構内や線路沿い、田舎のローカル駅や無人駅の風景に向いています。 | models-015 |
| 構内の売店（キオスク型・無銘） | `model/railway-station-kiosk-kit` | https://3d.freegameui.net/models/railway-station-kiosk-kit | 25.5 MB、4,216 三角形、3.79×2.6×3.07 m | 駅の構内やホーム、通勤圏の街並みを作るキットとして使えます。 | models-007 |
| 鉄筋コンクリート校舎キット（教室棟・階段室・昇降口） | `model/school-classroom-building-kit` | https://3d.freegameui.net/models/school-classroom-building-kit | 173.9 MB（重い）、136,106 三角形、28.86×14.69×14.77 m | 学校の敷地や日本の町並み、日常系・アドベンチャー系ゲームの舞台づくりに向いています。 | big-school-classroom-building-kit（分割） |
| 体育館の建物キット（大屋根・アーチ屋根） | `model/school-gymnasium-building-kit` | https://3d.freegameui.net/models/school-gymnasium-building-kit | 228.7 MB（重い）、263,492 三角形、107.66×12.68×27.76 m | 学園もの、日常系、シミュレーション、アドベンチャーなどのゲームの背景に向いています。 | big-school-gymnasium-building-kit（分割） |
| Shibuya stacked commercial facade kit | `model/shibuya-commercial-facade-kit` | https://3d.freegameui.net/models/shibuya-commercial-facade-kit | 38.6 MB（重い）、5,016 三角形、9.04×26.49×13.4 m | 日本の繁華街やネオンの映える夜景に向いており、現代の都市を舞台にしたゲームやシーンで歓楽街のにぎわいを演出できます。 | big-shibuya-commercial-facade-kit（分割） |
| 東京の町・1階のコインランドリー店舗モジュール（無銘） | `model/tokyo-coin-laundry-shopfront` | https://3d.freegameui.net/models/tokyo-coin-laundry-shopfront | 95.7 MB（重い）、4,424 三角形、8.7×3.6×7 m | 現代の東京の住宅街や商店街に合い、シティビルダー、ドライブ、探索ゲームで身近な店舗を並べるのに便利です。 | big-tokyo-coin-laundry-shopfront（分割） |
| Tokyo commercial corner-building kit | `model/tokyo-commercial-corner-kit` | https://3d.freegameui.net/models/tokyo-commercial-corner-kit | 43.4 MB（重い）、18,668 三角形、33.13×17.46×11.13 m | 店舗の入口や看板などのパーツを組み合わせて使えます。 | big-tokyo-commercial-corner-kit（分割） |
| 日本の町のコンビニエンスストア（無銘） | `model/tokyo-convenience-store-kit` | https://3d.freegameui.net/models/tokyo-convenience-store-kit | 22.6 MB、4,284 三角形、31.72×6×28.4 m | 住宅街や駅前、幹線沿いの敷地などに置けます。 | models-014 |
| 駅前の百貨店・大型商業ビル | `model/tokyo-department-store-building-kit` | https://3d.freegameui.net/models/tokyo-department-store-building-kit | 53.0 MB（重い）、27,816 三角形、48.64×46.3×39.38 m | 繁華街や駅前広場にぴったりで、現代でも昭和レトロな街でも使えます。 | big-tokyo-department-store-building-kit（分割） |
| 角地の曲面ファッションビル | `model/tokyo-fashion-building-rounded-corner-kit` | https://3d.freegameui.net/models/tokyo-fashion-building-rounded-corner-kit | 185.6 MB（重い）、248,932 三角形、37.41×45.69×29.42 m | 繁華街の交差点や駅前エリアなど、現代の日本の都市に似合います。 | big-tokyo-fashion-building-rounded-corner-kit（分割） |
| 超高層ガラスオフィスタワー（40階前後） | `model/tokyo-highrise-glass-office-tower-kit` | https://3d.freegameui.net/models/tokyo-highrise-glass-office-tower-kit | 21.5 MB、8,820 三角形、48.36×170×45.68 m | オフィス街や繁華街のスカイラインに向いています。 | models-019 |
| 超高層の格子外壁タワー（1970〜90年代型） | `model/tokyo-highrise-grid-facade-tower-kit` | https://3d.freegameui.net/models/tokyo-highrise-grid-facade-tower-kit | 5.8 MB、8,664 三角形、58×160.35×47.98 m | 新宿のようなオフィス街や繁華街に合い、現代にも昭和レトロにも対応します。 | models-039 |
| 高層ホテルタワー（25〜35階） | `model/tokyo-highrise-hotel-tower-kit` | https://3d.freegameui.net/models/tokyo-highrise-hotel-tower-kit | 44.6 MB（重い）、5,816 三角形、48.2×106.2×32.6 m | 現代の東京風の駅前や繁華街に向いています。 | big-tokyo-highrise-hotel-tower-kit（分割） |
| マンハッタン風セットバック複合タワー（低層商業＋高層オフィス） | `model/tokyo-highrise-mixeduse-podium-tower-kit` | https://3d.freegameui.net/models/tokyo-highrise-mixeduse-podium-tower-kit | 7.1 MB、18,112 三角形、43.3×148.4×39.05 m | マンハッタンやアールデコを思わせる石張りの外観で、現代日本の繁華街や駅前、オフィス街の背景に適しています。 | models-015 |
| 東京下町・看板建築の2〜3階建て商店 | `model/tokyo-kanban-kenchiku-shophouse-kit` | https://3d.freegameui.net/models/tokyo-kanban-kenchiku-shophouse-kit | 57.8 MB（重い）、9,556 三角形、13.66×8.91×10.21 m | 下町や商店街、現代から昭和レトロまでの街並みに向いており、懐かしい日本の通りづくりに役立ちます。 | big-tokyo-kanban-kenchiku-shophouse-kit（分割） |
| 東京下町の町工場（波板の小工場） | `model/tokyo-machi-koba-workshop-kit` | https://3d.freegameui.net/models/tokyo-machi-koba-workshop-kit | 48.8 MB（重い）、10,372 三角形、16.35×7.02×9.87 m | 下町の路地裏を舞台にした日本の町並みシーンで、工業的で昭和の雰囲気のある通りを作るのに向いています。 | big-tokyo-machi-koba-workshop-kit（分割） |
| Tokyo five-storey apartment facade kit | `model/tokyo-midrise-apartment-kit` | https://3d.freegameui.net/models/tokyo-midrise-apartment-kit | 48.6 MB（重い）、6,900 三角形、27.06×15.09×12.15 m | 現代の東京の住宅街や駅周辺のシーンに合います。 | big-tokyo-midrise-apartment-kit（分割） |
| Tokyo aging office facade kit | `model/tokyo-office-facade-kit` | https://3d.freegameui.net/models/tokyo-office-facade-kit | 46.0 MB（重い）、8,424 三角形、19.98×33.86×16.67 m | 現代の日本の都市にあるオフィス街や駅前の通りに向いています。 | big-tokyo-office-facade-kit（分割） |
| 日本の商店街アーケード（全蓋型・片側型）モジュール | `model/tokyo-shotengai-arcade-kit` | https://3d.freegameui.net/models/tokyo-shotengai-arcade-kit | 22.9 MB、8,832 三角形、36.15×9.34×7 m | 現代の日本の町にある屋根付きの商店街づくりに向いており、パーツを組み合わせて、都市や探索系のシーンに屋根付きの商業通りを作れます。 | models-013 |
| ターミナル駅の駅ビル | `model/tokyo-station-building-kit` | https://3d.freegameui.net/models/tokyo-station-building-kit | 24.7 MB、13,360 三角形、84.24×32×40.4 m | 現代の日本の駅前広場や繁華街のシーンに向いています。 | models-010 |
| タワーマンション（30〜45階） | `model/tokyo-tower-condominium-kit` | https://3d.freegameui.net/models/tokyo-tower-condominium-kit | 4.5 MB、17,182 三角形、38.4×117.6×43.7 m | 現代の住宅街や駅前に合うほか、未来的なサイバーパンクのスカイラインにも使えます。 | models-008 |
| Tokyo narrow mixed-use building kit | `model/tokyo-zakkyo-building-kit` | https://3d.freegameui.net/models/tokyo-zakkyo-building-kit | 47.4 MB（重い）、10,964 三角形、12.04×20.54×15.01 m | 現代の東京の繁華街や駅前の通りに合います。 | big-tokyo-zakkyo-building-kit（分割） |
| 町のパン屋・洋菓子店ファサード（候補） | `model/town-bakery-pastry-shopfront` | https://3d.freegameui.net/models/town-bakery-pastry-shopfront | 48.0 MB（重い）、716 三角形、3.6×3.66×6.92 m | 商店街や住宅街など、現代の日本の町並みに合います。 | big-town-bakery-pastry-shopfront（分割） |
| 町の理容店ファサード（候補） | `model/town-barbershop-storefront` | https://3d.freegameui.net/models/town-barbershop-storefront | 70.9 MB（重い）、832 三角形、3.6×3.5×6.69 m | 2パーツのキットで、商店街や下町、住宅街に向いています。 | big-town-barbershop-storefront（分割） |
| ビジネスホテル（細長い10階建て、小窓の格子） | `model/town-business-hotel-building` | https://3d.freegameui.net/models/town-business-hotel-building | 25.0 MB、6,524 三角形、10.36×33.98×22.78 m | 現代の日本の都市シーンの背景ビルやスカイラインの埋め草として、ドライブゲームやオープンワールドのマップにも使えます。 | models-009 |
| 団地の住棟（5階建て・階段室型） | `model/town-danchi-apartment-block` | https://3d.freegameui.net/models/town-danchi-apartment-block | 17.7 MB、21,000 三角形、48.16×14.69×10.85 m | 昭和レトロや現代の日本の住宅街、郊外マップ、懐かしさのある物語の舞台に使えます。 | models-028 |
| 地域の中規模病院 | `model/town-hospital-building-kit` | https://3d.freegameui.net/models/town-hospital-building-kit | 26.9 MB、13,976 三角形、61.08×31×35.08 m | 救急入口や病棟を備えた外観で、繁華街や郊外の街並みのランドマークや背景建物として使えます。 | models-004 |
| 日本の町の交番（小型の独立建物） | `model/town-koban-police-box` | https://3d.freegameui.net/models/town-koban-police-box | 19.7 MB、2,648 三角形、11.39×6.35×7.41 m | 駅前や交差点、住宅街に置くと、現代日本の町並みにわかりやすい目印を加えられます。 | models-022 |
| 軽量鉄骨プレハブの2階建て仮設事務所（長屋型・外廊下） | `model/town-lightweight-steel-prefab-two-storey-office` | https://3d.freegameui.net/models/town-lightweight-steel-prefab-two-storey-office | 10.4 MB、18,752 三角形、19.4×6.93×7.34 m | 工事現場や資材置き場、駐車場、仮設校舎など、現代日本の町並みやオフィス周辺のシーンに向いています。 | models-041 |
| 中層オフィス・テナントビル（10階前後、側面に鉄骨の外階段） | `model/town-midrise-office-external-stair-building` | https://3d.freegameui.net/models/town-midrise-office-external-stair-building | 5.8 MB、36,504 三角形、14.67×37.22×15.27 m | 10階前後の中層オフィス・テナントビルに、側面の鉄骨の外階段を備えた写実的な3Dモデルです。 | models-047 |
| 町の診療所・歯科医院ファサード（候補） | `model/town-neighborhood-clinic-shopfront` | https://3d.freegameui.net/models/town-neighborhood-clinic-shopfront | 19.1 MB、1,264 三角形、3.64×6.74×8.42 m | 住宅街や商店街の一角に建つ小さな医療施設で、現代日本の町並みに説得力のある商業・公共の建物を加えられます。 | models-024 |
| 日本の郊外・幹線道路沿いの小規模ガソリンスタンドキット（給油キャノピーとポンプ島、小さな管理棟） | `model/town-neighborhood-gas-station-kit` | https://3d.freegameui.net/models/town-neighborhood-gas-station-kit | 68.9 MB（重い）、7,652 三角形、20.65×5.39×11.9 m | ドライブゲームやオープンワールド、現代日本の郊外の町並みに向いています。 | big-town-neighborhood-gas-station-kit（分割） |
| 日本の住宅街・小さな郵便局支店の建物（候補） | `model/town-neighborhood-post-office-branch` | https://3d.freegameui.net/models/town-neighborhood-post-office-branch | 37.8 MB（重い）、2,932 三角形、10.08×3.69×9.45 m | 住宅街や郊外によく見られる公共施設で、静かな通りからオープンワールドのマップまで、現代日本の町並みに生活感のある建物を加えられます。 | big-town-neighborhood-post-office-branch（分割） |
| 町の薬局・ドラッグストアファサード（候補） | `model/town-pharmacy-drugstore-storefront` | https://3d.freegameui.net/models/town-pharmacy-drugstore-storefront | 26.1 MB、2,732 三角形、7.44×3.74×7.8 m | 日本の薬局・ドラッグストアのファサードを写実的に表現した3Dモデルです。 | models-006 |
| 町の青果店・花屋ファサード（候補） | `model/town-produce-flower-shopfront` | https://3d.freegameui.net/models/town-produce-flower-shopfront | 81.0 MB（重い）、2,608 三角形、3.66×3.66×7.58 m | 地元の商店街や下町によく見られる店構えで、現代日本の町並みに活気ある店先を加えられます。 | big-town-produce-flower-shopfront（分割） |
| 東京下町の銭湯（宮造りの入口と煙突） | `model/town-sento-bathhouse-kit` | https://3d.freegameui.net/models/town-sento-bathhouse-kit | 84.7 MB（重い）、9,944 三角形、17.57×23.63×25.9 m | 昭和レトロな下町の街並みや、ノスタルジックなアドベンチャー、写実的な都市シーンに適しています。 | big-town-sento-bathhouse-kit（分割） |
| 下町の定食屋・喫茶店1階ショップフロントモジュール（候補） | `model/town-shitamachi-diner-shopfront` | https://3d.freegameui.net/models/town-shitamachi-diner-shopfront | 77.9 MB（重い）、1,004 三角形、4.64×7.06×7.11 m | 暖簾やメニュースタンドで飾り付けでき、商店街や東京の下町、昭和の雰囲気を持つ写実的な街並みシーンに向いています。 | big-town-shitamachi-diner-shopfront（分割） |
| 郊外の小さな駅舎と駅前（橋上でない地上駅） | `model/town-suburban-station-building-kit` | https://3d.freegameui.net/models/town-suburban-station-building-kit | 76.8 MB（重い）、42,832 三角形、20.62×4.36×12.82 m | 写実的な現代の町並みで、郊外の駅前やアプローチのシーン作りに適しています。 | big-town-suburban-station-building-kit（分割） |
| タイル張りの分譲マンション（12階前後、連続バルコニー） | `model/town-tiled-condominium-tower` | https://3d.freegameui.net/models/town-tiled-condominium-tower | 51.2 MB（重い）、149,376 三角形、30.07×39.15×17.04 m | 住宅街や駅前、都市のスカイラインなどに配置でき、現代日本のシティ系・街づくり系ゲームの背景建物として活躍します。 | big-town-tiled-condominium-tower（分割） |
| 昭和の町角・たばこ屋の小窓店舗 | `model/town-tobacco-kiosk-shop` | https://3d.freegameui.net/models/town-tobacco-kiosk-shop | 87.2 MB（重い）、5,904 三角形、3.64×2.9×8.4 m | 単体の店舗として使え、下町や商店街の角に置くだけで、レトロでノスタルジックな日本の街並みを演出できます。 | big-town-tobacco-kiosk-shop（分割） |
| ユニットハウス（工事現場事務所・平屋の単棟） | `model/town-unit-house-site-office` | https://3d.freegameui.net/models/town-unit-house-site-office | 20.7 MB、3,712 三角形、5.96×2.89×2.82 m | 背景の小道具としても、建物キットの一部としても使えます。 | models-021 |

### 建物・人工物 / 街路の設備（27 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 発電機キット（開放フレーム・防音インバーター・トレーラー型ディーゼル） | `model/cyber-generator-kit` | https://3d.freegameui.net/models/cyber-generator-kit | 24.5 MB、22,500 三角形、4×2.19×3.98 m | 路地裏や工事現場、屋台、夜景のシーンで、臨時の電源や停電の演出に使えます。 | models-011 |
| 街灯・監視カメラ・ボラードキット | `model/cyber-street-fixture-kit` | https://3d.freegameui.net/models/cyber-street-fixture-kit | 10.8 MB、4,880 三角形、10.15×5.59×3.51 m | 繁華街の夜景やSF都市の環境づくりに向いています。 | models-040 |
| 日本の路側・駅前向け自転車駐輪ラックキット | `model/japan-bicycle-parking-rack-kit` | https://3d.freegameui.net/models/japan-bicycle-parking-rack-kit | 0.9 MB、4,356 三角形、1.48×0.41×0.65 m | 現代日本の町並みステージ、都市シミュレーション、街の背景づくりに便利です。 | models-036 |
| 百葉箱キット | `model/school-instrument-shelter-kit` | https://3d.freegameui.net/models/school-instrument-shelter-kit | 2.8 MB、4,080 三角形、0.9×1.97×0.9 m | 温度計などの気象観測機器を収める小さな観測小屋で、学校の敷地や理科の授業シーン、昭和レトロな雰囲気の場面に合います。 | models-004 |
| 駅前・住宅街の周辺案内地図板（単体・自立式） | `model/town-area-wayfinding-map-board` | https://3d.freegameui.net/models/town-area-wayfinding-map-board | 4.9 MB、132 三角形、1.36×1.94×0.4 m | 駅前の案内板。地図は架空で題字は文字化け（□□□）のため、絵の差し替えを勧める | models-048 |
| 日本の住宅街・古い家や神社の竹垣（建仁寺垣・四つ目垣）モジュールキット | `model/town-bamboo-garden-fence-kit` | https://3d.freegameui.net/models/town-bamboo-garden-fence-kit | 16.8 MB、7,236 三角形、7.12×1.95×0.21 m | パーツをつなげて、伝統的な雰囲気の境界の垣根や目隠しを作れます。 | models-030 |
| 日本の路線バス停留所キット | `model/town-bus-stop-kit` | https://3d.freegameui.net/models/town-bus-stop-kit | 4.4 MB、1,372 三角形、9.87×2.78×1.81 m | 現代の日本の道端や駅前の景観づくりに向いており、街並み、通勤シーン、ドライブゲーム、都市型オープンワールドの背景にも使えます。 | models-007 |
| 日本の町・空き地や月極駐車場を囲むチェーンリンクフェンスのモジュールキット | `model/town-chain-link-fence-kit` | https://3d.freegameui.net/models/town-chain-link-fence-kit | 18.4 MB、4,824 三角形、5.46×1.83×2.4 m | 空き地や月極駐車場を囲む用途に加え、資材置き場、学校、公園にも合います。 | models-025 |
| 日本の住宅街・町内会掲示板キット | `model/town-community-notice-board` | https://3d.freegameui.net/models/town-community-notice-board | 8.3 MB、1,056 三角形、8.66×2.17×0.41 m | 日常の地域らしさを加える小さな街路小物です。 | models-019 |
| 日本の駅前・集合住宅向け屋根付き大型駐輪場シェルターキット | `model/town-covered-bicycle-shelter-kit` | https://3d.freegameui.net/models/town-covered-bicycle-shelter-kit | 14.0 MB、1,456 三角形、12.55×2.74×4.78 m | パーツを組み合わせて、屋根付きの駐輪エリアを作れます。 | models-036 |
| 日本の住宅街・街区表示板と町名地番プレート | `model/town-district-nameplate-sign-kit` | https://3d.freegameui.net/models/town-district-nameplate-sign-kit | 8.5 MB、4,232 三角形、6×10×0.41 m | 電柱に取り付けるタイプも含む、日本の住宅街の街区表示板や町名地番プレートの3Dモデルのキットです。 | models-020 |
| 日本の住宅街・選挙ポスター掲示場（無地の区画板） | `model/town-election-poster-board` | https://3d.freegameui.net/models/town-election-poster-board | 19.6 MB、3,180 三角形、19.7×2.31×1.22 m | ポスターを貼るための無地の区画を備えた、日本の選挙ポスター掲示場の3Dモデルです。 | models-023 |
| Japanese neighborhood garbage collection cage | `model/town-garbage-collection-cage` | https://3d.freegameui.net/models/town-garbage-collection-cage | 1.9 MB、2,686 三角形、1.26×1.07×0.95 m | 単体で置ける街路小物です。 | models-043 |
| 日本の下町・路地の手押しポンプ井戸（井戸枠型・防災井戸の流し台型） | `model/town-hand-pump-well` | https://3d.freegameui.net/models/town-hand-pump-well | 6.2 MB、2,600 三角形、5.27×1.25×0.93 m | 写実的な日本の町並みや昭和の趣のある裏通り、防災をテーマにした舞台に使えます。 | models-018 |
| 和風の街路灯（行灯型・灯籠型、古い町並みの路地） | `model/town-japanese-style-andon-streetlight` | https://3d.freegameui.net/models/town-japanese-style-andon-streetlight | 14.9 MB、9,832 三角形、3.17×3.5×0.78 m | 古い町並みの路地や庭園、寺社の参道などにぴったりで、現代の街並みから昭和レトロ、時代劇風のステージまで幅広く使えます。 | models-036 |
| 日本の駅前・屋外喫煙所パーティションと灰皿スタンドキット | `model/town-outdoor-smoking-area-kit` | https://3d.freegameui.net/models/town-outdoor-smoking-area-kit | 6.1 MB、3,772 三角形、6.83×2.3×2.31 m | 駅前広場やオフィス街など、現代日本の都市の街路シーンに向いています。 | models-046 |
| 公園灯・ポールトップ灯と足元灯 | `model/town-park-post-top-light` | https://3d.freegameui.net/models/town-park-post-top-light | 7.8 MB、10,090 三角形、3.95×4.01×0.58 m | 日本の公園や遊歩道に置かれる、ポールトップ型の街灯と足元を照らす低い灯りをまとめた写実調の3Dモデルのキットです。 | models-046 |
| 日本の街路・駅前の無銘公衆電話ボックスキット | `model/town-public-phone-booth-kit` | https://3d.freegameui.net/models/town-public-phone-booth-kit | 11.9 MB、25,232 三角形、4.67×2.2×0.92 m | 駅前や歩道に置けます。 | models-039 |
| 日本の街路・自販機横リサイクルボックスキット | `model/town-recycling-bin-kit` | https://3d.freegameui.net/models/town-recycling-bin-kit | 4.1 MB、3,524 三角形、3.28×1.24×0.64 m | 写実的な造形で、駅前や公園、歩道に置けば、現代日本の町並みに生活感のある小物を加えられます。 | models-049 |
| 商店街の装飾街路灯（すずらん灯・フラッグアーム付き） | `model/town-shotengai-decorative-streetlight` | https://3d.freegameui.net/models/town-shotengai-decorative-streetlight | 2.4 MB、22,602 三角形、6.54×4.89×1.49 m | すずらん灯とフラッグアームを備えた、日本の商店街向け装飾街路灯の3Dモデルキットです。 | models-050 |
| 日本の商店街・住宅街の単独歩道ベンチ | `model/town-sidewalk-standalone-bench` | https://3d.freegameui.net/models/town-sidewalk-standalone-bench | 4.6 MB、728 三角形、6.2×0.84×0.57 m | 商店街、住宅街、駅前、公園などに置け、現代日本の街並みやシティ系ゲームのストリートファニチャーとして使いやすい素材です。 | models-045 |
| 路上設置型ATMボックス（独立筐体、単体） | `model/town-standalone-atm-kiosk` | https://3d.freegameui.net/models/town-standalone-atm-kiosk | 11.6 MB、2,370 三角形、0.74×1.8×0.82 m | 駅前や商店街、歩道など、現代日本の街並みや都市系ゲーム、シティシミュレーションのシーンに向いています。 | models-027 |
| 日本の商店街・駅前の独立防犯カメラポール | `model/town-standalone-security-camera-pole` | https://3d.freegameui.net/models/town-standalone-security-camera-pole | 1.6 MB、1,444 三角形、1.8×2.7×0.62 m | 住宅街、路地裏、広場などに置けば、防犯設備のある現代の街並みや都市シーンを自然に演出できます。 | models-049 |
| 駅の自動改札機（通常・端・仕切り柵） | `model/town-station-ticket-gate-kit` | https://3d.freegameui.net/models/town-station-ticket-gate-kit | 4.2 MB、14,918 三角形、4.28×1.01×1.62 m | ICカード式の改札をイメージしており、駅構内や通路、駅前など、現代日本の都市・電車系ゲームのシーンに適しています。 | models-048 |
| 駅の券売機（タッチパネル式） | `model/town-station-ticket-machine-kit` | https://3d.freegameui.net/models/town-station-ticket-machine-kit | 3.0 MB、4,498 三角形、0.82×1.75×0.6 m | 駅構内や駅前のシーンに向いており、自動改札機と組み合わせれば、現代日本の鉄道シーンをよりリアルに作れます。 | models-005 |
| 日本の街路・無銘の郵便差出箱（丸型・角型）キット | `model/town-street-post-box-kit` | https://3d.freegameui.net/models/town-street-post-box-kit | 3.7 MB、5,216 三角形、1.77×1.4×0.63 m | 街角の赤い郵便ポスト（角型・丸型の 2 種。〒マーク入り） | models-006 |
| 屋外飲料自動販売機（白・赤・青） | `model/town-vending-machine` | https://3d.freegameui.net/models/town-vending-machine | 8.2 MB、13,512 三角形、3.7×1.83×0.77 m | 道路沿いや駅前、住宅街の小物として使え、現代日本の街並みや都市探索系ゲームに、身近なディテールを加えられます。 | models-045 |

### 建物・人工物 / 道路・交通設備（17 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| Japanese pedestrian-signal and crossing kit | `model/japan-pedestrian-signal-kit` | https://3d.freegameui.net/models/japan-pedestrian-signal-kit | 2.7 MB、4,308 三角形、3.32×3.73×0.86 m | 現代日本の交差点や道路の再現に向いています。 | models-044 |
| Japanese urban road-sign and pole kit | `model/japan-road-sign-kit` | https://3d.freegameui.net/models/japan-road-sign-kit | 3.6 MB、6,104 三角形、7.95×2.78×0.18 m | 現代日本の町や都市の道路・交差点に合います。 | models-049 |
| ホームの床・縁石・点字ブロックのモジュール | `model/railway-platform-slab-kit` | https://3d.freegameui.net/models/railway-platform-slab-kit | 61.2 MB（重い）、1,392 三角形、36.61×1.5×15.5 m | ホームの床、縁石、点字ブロック、スロープ、階段を扱え、駅前や線路沿いのシーンづくりに使えます。 | big-railway-platform-slab-kit（分割） |
| 線路（レール・枕木・バラスト）のモジュール | `model/railway-track-module-kit` | https://3d.freegameui.net/models/railway-track-module-kit | 175.3 MB（重い）、31,512 三角形、36.12×0.59×4.9 m | PC枕木と木枕木の両方の雰囲気を備え、狭軌の路線づくりに向いています。 | big-railway-track-module-kit（分割） |
| 分岐器（ポイント） | `model/railway-turnout-kit` | https://3d.freegameui.net/models/railway-turnout-kit | 21.2 MB、24,316 三角形、30.08×1.39×8.26 m | トングレールやクロッシング、護輪軌条を備えた狭軌の線路キットで、駅構内や駅前、車両基地、昭和レトロから現代までの鉄道シーンに向いています。 | models-020 |
| 鉄道の高架とガードのモジュール | `model/tokyo-elevated-railway-kit` | https://3d.freegameui.net/models/tokyo-elevated-railway-kit | 43.4 MB（重い）、120,184 三角形、101.3×12.04×52.03 m | 現代の街並みにも昭和レトロな街並みにも合い、駅前や線路沿い、ガード下の道路シーンづくりに向いています。 | big-tokyo-elevated-railway-kit（分割） |
| Tokyo streetlight and utility-light kit | `model/tokyo-streetlight-kit` | https://3d.freegameui.net/models/tokyo-streetlight-kit | 1.6 MB、4,588 三角形、8.6×8.15×3.84 m | 道路や住宅街、商店街、特に夜景のシーンに向いています。 | models-050 |
| Tokyo vehicle traffic-signal kit | `model/tokyo-vehicle-signal-kit` | https://3d.freegameui.net/models/tokyo-vehicle-signal-kit | 4.3 MB、5,730 三角形、4.76×7.05×0.52 m | 現代の日本の街並みの交差点や道路に向いています。 | models-048 |
| 日本の街路・車止めポールキット | `model/town-bollard-car-stop-kit` | https://3d.freegameui.net/models/town-bollard-car-stop-kit | 1.0 MB、4,016 三角形、5.26×0.85×0.2 m | 歩道の車止めポール・ボラード・U 字型の柵 | models-050 |
| 日本の道路工事・仮設保安用品キット | `model/town-construction-barrier-kit` | https://3d.freegameui.net/models/town-construction-barrier-kit | 2.4 MB、3,704 三角形、7.67×1.45×0.91 m | 道路や歩道に置くだけで、工事現場や迂回路、道路補修のシーンを作れます。 | models-050 |
| Japanese convex traffic mirror with weathered orange pole | `model/town-convex-traffic-mirror` | https://3d.freegameui.net/models/town-convex-traffic-mirror | 0.9 MB、5,522 三角形、0.63×3.12×0.35 m | 現代の日本の住宅地、道路シーン、オープンワールドのマップに配置して使えます。 | models-050 |
| 日本のガードレール用反射板・視線誘導標（デリニエータ）キット | `model/town-guardrail-reflector-delineator-kit` | https://3d.freegameui.net/models/town-guardrail-reflector-delineator-kit | 1.0 MB、2,728 三角形、3.87×0.9×0.14 m | 道路や郊外の道に向いています。 | models-050 |
| 日本のコインパーキング・月極駐車場設備キット | `model/town-parking-lot-equipment-kit` | https://3d.freegameui.net/models/town-parking-lot-equipment-kit | 2.8 MB、492 三角形、9.13×2.2×1 m | コインパーキングのロック板・精算機・遮断機・無地の看板 | models-037 |
| 日本の歩道・横断防止柵とガードパイプ／ガードレールのモジュールキット | `model/town-pedestrian-guard-fence-kit` | https://3d.freegameui.net/models/town-pedestrian-guard-fence-kit | 8.2 MB、12,768 三角形、13.06×0.87×10.31 m | 歩道、道路、交差点など、現代日本の町並みシーンに向いています。 | models-040 |
| 日本の横断歩道橋（階段・桁・目隠し板）モジュール | `model/town-pedestrian-overpass-kit` | https://3d.freegameui.net/models/town-pedestrian-overpass-kit | 16.1 MB、3,980 三角形、21.94×6.96×35.52 m | モジュール式のパーツを組み合わせて、道路をまたぐ歩道橋を作れます。 | models-032 |
| 日本の郊外駅前・踏切の警報機と遮断機キット | `model/town-railway-level-crossing-kit` | https://3d.freegameui.net/models/town-railway-level-crossing-kit | 4.5 MB、5,740 三角形、9.5×5.96×0.75 m | 踏切警報機、遮断機、踏切標識をそろえた日本の踏切の3Dモデルキットで、点滅灯に使える発光パーツも含みます。 | models-038 |
| 日本の通学路・横断旗立てスタンドと通学路注意看板キット | `model/town-school-route-flag-stand-sign-kit` | https://3d.freegameui.net/models/town-school-route-flag-stand-sign-kit | 10.4 MB、764 三角形、2.42×1.4×0.34 m | 住宅街や交差点、学校周辺のシーンに使え、ドライブや探索、街づくり系のゲームで現代日本の街並みをリアルに演出できます。 | models-042 |

### 建物・人工物 / 建物パーツ（13 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| Tokyo external balcony and stair kit | `model/building-balcony-stair-kit` | https://3d.freegameui.net/models/building-balcony-stair-kit | 10.7 MB、5,660 三角形、2.18×4.3×4.42 m | 東京をイメージした現代の街並みで、住宅街や繁華街の建物にディテールを加えるモジュール式の建物パーツとして使えます。 | models-041 |
| Tokyo building HVAC and service kit | `model/building-hvac-service-kit` | https://3d.freegameui.net/models/building-hvac-service-kit | 11.1 MB、11,828 三角形、14.31×3.36×1.55 m | エアコン室外機（床置き・壁付け）、電気メーター、配管、ダクト。ガスメーターの近い代わり | models-026 |
| 東京の中低層ビル屋上・高置水槽と塔屋設備キット | `model/building-rooftop-water-tank-kit` | https://3d.freegameui.net/models/building-rooftop-water-tank-kit | 10.1 MB、6,086 三角形、17.73×4.95×6.05 m | 屋上はもちろん、住宅街や繁華街など、現代の東京風の街並みづくりに向いています。 | models-022 |
| Generic urban signage frame kit | `model/building-signage-frame-kit` | https://3d.freegameui.net/models/building-signage-frame-kit | 10.0 MB、5,244 三角形、9.67×4.5×1.89 m | 店舗の看板、袖看板、電飾看板、メニューボード、テント庇などをそろえた写実的な3Dモデルのキットです。 | models-042 |
| Tokyo building window and door module kit | `model/building-window-door-kit` | https://3d.freegameui.net/models/building-window-door-kit | 22.4 MB、12,972 三角形、27.19×3.06×0.45 m | 住宅街や商店街など、現代日本の街並みを組み立てる際に幅広く使えます。 | models-016 |
| 伸縮門扉キット（鉄閘の蛇腹格子・たたんだ鉄閘・横引きアコーディオン門扉・格子の開き戸） | `model/cyber-collapsible-gate-kit` | https://3d.freegameui.net/models/cyber-collapsible-gate-kit | 7.9 MB、22,352 三角形、9.54×2.25×0.45 m | 路地裏、店先、繁華街、駐車場など、サイバーパンク、現代、昭和レトロな街並みに合います。 | models-046 |
| 外階段・非常階段キット | `model/cyber-fire-escape-stair-kit` | https://3d.freegameui.net/models/cyber-fire-escape-stair-kit | 63.5 MB（重い）、2,976 三角形、8.99×4.05×8.29 m | 集合住宅や路地裏の壁に取り付けて縦方向のディテールを加えられ、夜の繁華街や密集した住宅街、SFのレベルデザインに向いています。 | big-cyber-fire-escape-stair-kit（分割） |
| 屋上設備キット | `model/cyber-rooftop-equipment-kit` | https://3d.freegameui.net/models/cyber-rooftop-equipment-kit | 56.7 MB（重い）、7,796 三角形、9.93×5.8×6.26 m | ビルの屋上に散りばめて説得力のある屋上空間を作れ、未来都市のスカイラインやアクション向けの屋上ステージ、夜景に向いています。 | big-cyber-rooftop-equipment-kit（分割） |
| 壁面配管・ダクトキット | `model/cyber-wall-pipe-duct-kit` | https://3d.freegameui.net/models/cyber-wall-pipe-duct-kit | 6.1 MB、7,196 三角形、5.63×1.02×0.37 m | 建物の壁を覆うように配置して、ざらついた路地裏、集合住宅、町工場の街並みを作れます。 | models-046 |
| 東京の集合住宅・2段式機械式駐車装置（昇降式） | `model/tokyo-two-level-lift-parking` | https://3d.freegameui.net/models/tokyo-two-level-lift-parking | 15.2 MB、1,932 三角形、5.3×3.58×4.84 m | 現代の東京のマンション敷地や月極駐車場に向いており、都市の環境に日常的な住宅まわりのディテールを加えられます。 | models-034 |
| 戸建て庭先の屋外収納庫（樹脂/金属製の小型物置、単体） | `model/town-residential-outdoor-storage-shed` | https://3d.freegameui.net/models/town-residential-outdoor-storage-shed | 34.1 MB（重い）、656 三角形、1.54×2×0.79 m | 単体で配置しやすく、住宅街や裏庭、郊外の街並みなど、現代日本の町や生活シミュレーション系のゲームに適しています。 | big-town-residential-outdoor-storage-shed（分割） |
| エスカレーター（商業施設のガラス欄干型・駅のステンレス欄干型） | `model/vehicle-escalator-kit` | https://3d.freegameui.net/models/vehicle-escalator-kit | 5.2 MB、33,128 三角形、4.38×5.45×12.6 m | 現代の商業施設や駅構内、売り場など、シティ系やシミュレーション、ウォークスルー系のゲームに適しています。 | models-047 |
| 乗用エレベーター（かごと乗り場） | `model/vehicle-passenger-elevator-kit` | https://3d.freegameui.net/models/vehicle-passenger-elevator-kit | 6.9 MB、25,360 三角形、2.4×3.04×1.61 m | オフィス、商業施設、マンション、駅構内など、現代の都市系やシミュレーション、探索系のゲームに使えます。 | models-013 |

### 建物・人工物 / インフラ（11 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 電線束・配電箱キット | `model/cyber-cable-junction-kit` | https://3d.freegameui.net/models/cyber-cable-junction-kit | 9.3 MB、13,764 三角形、7.04×4.53×1.14 m | 路地裏、繁華街、集合住宅の壁面ディテールに最適で、サイバーパンクや現代の街並みに使えます。 | models-043 |
| 電柱・腕金キット | `model/cyber-utility-pole-kit` | https://3d.freegameui.net/models/cyber-utility-pole-kit | 22.4 MB、16,536 三角形、4.72×8×0.56 m | 夜景のシーンや近未来の街並みのレベルで、頭上のインフラとして雰囲気を高めたいときに向いています。 | models-018 |
| Japan Town Utility Pole Kit Astra V001 | `model/japan-town-utility-pole-kit-astra-v001` | https://3d.freegameui.net/models/japan-town-utility-pole-kit-astra-v001 | 2.4 MB、1,216 三角形、2.5×10.32×1 m | 町並みシーン、都市シミュレーション、オープンワールドに、リアルなインフラを加えたいときにおすすめです。 | models-050 |
| 駅のエレベーター塔（ガラス張り） | `model/railway-elevator-tower-kit` | https://3d.freegameui.net/models/railway-elevator-tower-kit | 9.0 MB、16,072 三角形、2.8×10.42×2.7 m | 線路脇や駅構内、駅前広場に置けるバリアフリー設備として使えます。 | models-044 |
| 跨線橋（屋根付き階段・通路） | `model/railway-footbridge-kit` | https://3d.freegameui.net/models/railway-footbridge-kit | 26.9 MB、59,396 三角形、119.78×9.27×3.24 m | 屋根付きの階段と通路、橋脚のパーツを組み合わせて、線路上の橋を作れます。 | models-005 |
| ホーム上屋（屋根と柱） | `model/railway-platform-canopy-kit` | https://3d.freegameui.net/models/railway-platform-canopy-kit | 25.3 MB、15,520 三角形、30.77×4.5×12.43 m | 電車シミュレーターや駅構内、日本の街並みを舞台にしたゲームのレベル制作に向いています。 | models-008 |
| ホームドア・可動柵（腰高） | `model/railway-platform-door-kit` | https://3d.freegameui.net/models/railway-platform-door-kit | 13.5 MB、16,652 三角形、17.38×1.4×0.39 m | 線路への転落を防ぐ設備として、日本の駅構内やプラットホームの背景に使えます。 | models-032 |
| 日本の町・防災行政無線の屋外拡声子局（スピーカー柱） | `model/town-disaster-radio-speaker-pole` | https://3d.freegameui.net/models/town-disaster-radio-speaker-pole | 16.5 MB、6,552 三角形、6.34×14.3×1.75 m | 現代の日本の町、田舎のマップ、防災をテーマにしたゲームに、リアルなインフラの細部を加えられます。 | models-031 |
| 日本の街路・消防設備キット（地上式消火栓・消火器格納箱） | `model/town-fire-safety-street-kit` | https://3d.freegameui.net/models/town-fire-safety-street-kit | 2.2 MB、4,738 三角形、4.61×3.58×0.34 m | 写実的な現代の日本の町並みや都市型ゲームで、インフラの細部表現に使えます。 | models-050 |
| 東京の歩道・地上設置型の電力・通信キャビネットキット | `model/town-ground-utility-cabinet-kit` | https://3d.freegameui.net/models/town-ground-utility-cabinet-kit | 5.4 MB、1,596 三角形、3.85×1.3×1.13 m | 現代の日本の都市シーンやオープンワールドのマップに、リアルな設備の細部を加えられます。 | models-011 |
| 日本のコンクリート電柱・支線（支持線）とアンカーブロック | `model/town-utility-pole-guy-wire-anchor` | https://3d.freegameui.net/models/town-utility-pole-guy-wire-anchor | 10.8 MB、1,728 三角形、2.75×10.02×0.41 m | 住宅街や路地裏、郊外の道路に置けば、電線まわりのインフラが加わり、現代日本の街並みにリアリティが出ます。 | models-024 |

### 自然・環境 / 植物（9 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 竹キット | `model/nature-bamboo-kit` | https://3d.freegameui.net/models/nature-bamboo-kit | 1.7 MB、4,003 三角形、18.25×11.4×5.48 m | 竹林や竹藪、竹の群生を作れる写実系の竹の3Dモデルキットです。 | models-046 |
| シダ・木性シダキット | `model/nature-fern-kit` | https://3d.freegameui.net/models/nature-fern-kit | 2.2 MB、1,376 三角形、2.9×0.9×1.45 m | 森の下草を埋めて、林や熱帯エリアに緑の密度を加えるのに向いています。 | models-047 |
| 草花キット（野の花・花畑） | `model/nature-flower-kit` | https://3d.freegameui.net/models/nature-flower-kit | 3.2 MB、2,606 三角形、3.97×1.83×0.7 m | 1本ずつ置いても花畑として敷き詰めても使え、開けた地面に彩りを添えます。 | models-049 |
| 草・葦キット | `model/nature-grass-reed-kit` | https://3d.freegameui.net/models/nature-grass-reed-kit | 3.4 MB、6,493 三角形、7.57×2.5×1.2 m | 水辺や開けた土地に草むらを加えるのに使えます。 | models-049 |
| 地面の雑草キット（Terrain のディテール用） | `model/nature-terrain-grass-detail-kit` | https://3d.freegameui.net/models/nature-terrain-grass-detail-kit | 2.5 MB、1,990 三角形、4.59×0.52×0.32 m | エノコログサ、オオバコ、タンポポ、芝草の株など、地面の雑草を集めた写実系の3Dモデルキットで、Terrainのディテール用に使えます。 | models-048 |
| 盆栽キット | `model/room-bonsai-kit` | https://3d.freegameui.net/models/room-bonsai-kit | 3.5 MB、11,826 三角形、1.02×0.44×0.34 m | 松やもみじの盆栽、苔玉など、小さな鉢植えをそろえた写実的な3Dモデルのキットです。 | models-049 |
| 観葉植物キット | `model/room-houseplant-kit` | https://3d.freegameui.net/models/room-houseplant-kit | 0.9 MB、2,970 三角形、1.83×1.32×0.79 m | リビングや玄関、オフィスに置けば、現代や昭和レトロの日本の室内に緑を添えられ、生活シミュレーションから住居・オフィスのシーンまで活躍します。 | models-050 |
| 日本の路地・軒先の鉢植えと発泡スチロールプランター群 | `model/town-alley-potted-plant-cluster` | https://3d.freegameui.net/models/town-alley-potted-plant-cluster | 13.8 MB、23,756 三角形、4.01×0.98×2 m | 軒先の植木鉢・プランター・発泡スチロール箱の鉢。重めなので必要な部品だけ使うとよい | models-037 |
| 日本の街路樹（ハナミズキ・イチョウ）と植樹ます・保護格子 | `model/town-street-tree-kit` | https://3d.freegameui.net/models/town-street-tree-kit | 11.9 MB、8,242 三角形、21.03×6.47×3.8 m | 歩道や道路沿いの緑を写実的に表現でき、現代日本の街並みや住宅街、都市シーンの制作に適しています。 | models-039 |

### 自然・環境 / 樹木（8 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 丸太・倒木キット | `model/nature-log-kit` | https://3d.freegameui.net/models/nature-log-kit | 44.5 MB（重い）、4,000 三角形、10.59×1.52×7 m | 森の地面に自然な散らかりを加えられます。 | big-nature-log-kit（分割） |
| ヤシキット（ココヤシ・ナツメヤシ・ロイヤル・ワシントン・ソテツ） | `model/nature-palm-kit` | https://3d.freegameui.net/models/nature-palm-kit | 12.5 MB、4,964 三角形、47.35×18.6×10.7 m | 熱帯エリアやビーチ、公園など、現代やファンタジーのゲームに向いています。 | models-030 |
| 切り株キット | `model/nature-stump-kit` | https://3d.freegameui.net/models/nature-stump-kit | 24.0 MB、4,802 三角形、10.85×1.04×2.88 m | 森・林や田舎のシーンで、現代、和風、ファンタジーなどのゲームに使えます。 | models-012 |
| 広葉樹キット（オーク・ブナ・シナノキ・白樺） | `model/nature-tree-broadleaf-kit` | https://3d.freegameui.net/models/nature-tree-broadleaf-kit | 8.8 MB、9,198 三角形、77.52×18.48×22.15 m | 温帯の森や公園、丘陵を、自然な樹種の混ざりで作れます。 | models-045 |
| 桜キット（ソメイヨシノ・シダレザクラ・ヤエザクラ・ヤマザクラ） | `model/nature-tree-cherry-kit` | https://3d.freegameui.net/models/nature-tree-cherry-kit | 4.9 MB、20,617 三角形、57.45×15×14.48 m | 日本らしい季節感のある風景を手軽に作れます。 | models-048 |
| 針葉樹キット（トウヒ・ヨーロッパアカマツ・モミ） | `model/nature-tree-conifer-kit` | https://3d.freegameui.net/models/nature-tree-conifer-kit | 7.5 MB、7,018 三角形、37.06×19.7×9.47 m | 常緑の森や雪をかぶった高地の風景づくりに使えます。 | models-016 |
| 日本の針葉樹キット（スギ・ヒノキ・アカマツ・クロマツ） | `model/nature-tree-japan-conifer-kit` | https://3d.freegameui.net/models/nature-tree-japan-conifer-kit | 9.0 MB、7,928 三角形、62.35×29.6×10.8 m | 現代、昭和レトロ、時代劇、ファンタジー、SFなど幅広いゲームの屋外シーンに向いています。 | models-044 |
| 桜・紅葉・イチョウ・シダレヤナギキット | `model/nature-tree-seasonal-kit` | https://3d.freegameui.net/models/nature-tree-seasonal-kit | 9.0 MB、9,321 三角形、50.68×15.02×13.63 m | 公園や庭園、森に向いており、四季が移ろう日本風のシーンにも適しています。 | models-043 |

### 小物 / 装飾・サイン・小物（7 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| ベルトパーテーション・案内スタンドキット | `model/office-belt-stanchion-kit` | https://3d.freegameui.net/models/office-belt-stanchion-kit | 8.2 MB、13,604 三角形、4.63×1.4×0.54 m | 日本のオフィスの受付やロビーで使える、ベルトパーテーションと案内スタンドの写実的な3Dモデルキットです。 | models-045 |
| 幟・旗指物キット | `model/period-nobori-flag-kit` | https://3d.freegameui.net/models/period-nobori-flag-kit | 13.1 MB、2,672 三角形、2.31×3.5×0.11 m | リアルなPBR調で、城下町や神社、城の敷地など戦国時代のシーンに合います。 | models-038 |
| 発車標・案内表示器（天井吊り下げ型） | `model/railway-departure-display-kit` | https://3d.freegameui.net/models/railway-departure-display-kit | 15.3 MB、11,336 三角形、5.85×1.2×0.42 m | 駅構内やホーム、電車を題材にしたゲーム、現代日本の街並みシーンに向いています。 | models-033 |
| 駅名標（自立型） | `model/railway-station-name-sign-kit` | https://3d.freegameui.net/models/railway-station-name-sign-kit | 13.2 MB、9,372 三角形、8.7×3.02×0.28 m | 現代の駅はもちろん、昭和レトロな雰囲気の駅や電車がテーマのシーンにも合います。 | models-037 |
| Restaurant Entrance Accessories | `model/restaurant-entrance-accessories` | https://3d.freegameui.net/models/restaurant-entrance-accessories | 4.7 MB、2,960 三角形、3.86×1.8×1.21 m | 飲食店の入口まわりを飾る、写実的な3Dモデルのキットです。 | models-009 |
| Restaurant Signage Partition | `model/restaurant-signage-partition` | https://3d.freegameui.net/models/restaurant-signage-partition | 10.9 MB、2,792 三角形、4.83×2.4×1.61 m | メニューボードやスタンドメニュー、壁掛けメニュー、暖簾、縄暖簾、短冊メニュー、格子の衝立をそろえた飲食店向けの写実的な3Dモデルキットです。 | models-040 |
| 日本の正月飾り（簡略門松ペア・玄関用しめ縄飾り） | `model/town-new-year-kadomatsu-shimenawa-set` | https://3d.freegameui.net/models/town-new-year-kadomatsu-shimenawa-set | 5.9 MB、42,506 三角形、1.06×0.78×0.43 m | 簡略化した門松のペアと、玄関用のしめ縄飾りをそろえた日本の正月飾りの3Dモデルセットです。 | models-012 |

### 建物・人工物 / 住宅まわり（6 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の住宅街・コンクリートブロック塀キット | `model/town-concrete-block-wall-kit` | https://3d.freegameui.net/models/town-concrete-block-wall-kit | 29.1 MB、976 三角形、24.73×1.75×1.03 m | 住宅街や路地裏に並ぶ、日本ではおなじみの風景を作れます。 | models-002 |
| 日本の住宅街・戸建て用カーポートと機能門柱キット | `model/town-house-carport-gatepost-kit` | https://3d.freegameui.net/models/town-house-carport-gatepost-kit | 5.5 MB、1,364 三角形、14.56×2.88×5 m | カーポート（1 台・2 台用）、門扉、機能門柱 | models-047 |
| 日本の住宅・表札とインターホンパネル（単体・候補） | `model/town-house-nameplate-intercom-panel` | https://3d.freegameui.net/models/town-house-nameplate-intercom-panel | 1.0 MB、132 三角形、0.38×1.61×0.45 m | 戸建ての門柱（郵便受け・インターホン・表札。表札は無地） | models-050 |
| 日本の住宅裏手・プロパンボンベ・灯油タンク・給湯器・物干し台キット | `model/town-house-service-yard-kit` | https://3d.freegameui.net/models/town-house-service-yard-kit | 9.1 MB、13,604 三角形、10.04×1.91×1.04 m | 家の壁沿いや路地裏にモジュール式で置けます。 | models-021 |
| 日本の集合住宅向け集合郵便受け・宅配ボックスキット | `model/town-mailbox-delivery-locker-kit` | https://3d.freegameui.net/models/town-mailbox-delivery-locker-kit | 3.4 MB、2,556 三角形、3.32×1.83×0.64 m | アパート・マンションの集合郵便受けと宅配ボックス | models-049 |
| 日本の壁付け牛乳受け箱（昭和レトロ住宅・長屋向け） | `model/town-milk-box-wall-mount` | https://3d.freegameui.net/models/town-milk-box-wall-mount | 0.5 MB、992 三角形、0.21×0.27×0.15 m | 昭和レトロな住宅や長屋、下町の路地、戸建ての玄関先に似合います。 | models-001 |

### 建物・人工物 / 神社・信仰（6 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の町の小さな仏教寺院・山門と本堂・鐘楼キット（候補） | `model/town-buddhist-temple-gate-hall-kit` | https://3d.freegameui.net/models/town-buddhist-temple-gate-hall-kit | 60.3 MB（重い）、10,608 三角形、22.95×8.25×11.5 m | 写実的な日本の町マップや観光シーン、探索ゲーム、雰囲気重視の物語の舞台に使えます。 | big-town-buddhist-temple-gate-hall-kit（分割） |
| 日本の住宅街・小さな町内神社の鳥居と参道設備キット | `model/town-neighborhood-shrine-torii-kit` | https://3d.freegameui.net/models/town-neighborhood-shrine-torii-kit | 22.4 MB、4,598 三角形、12.99×4.18×4.99 m | パーツを組み合わせて、住宅街にある身近な神社の入口を作れます。 | models-017 |
| 日本の住宅街・路傍のお地蔵さんと小祠 | `model/town-roadside-jizo-hokora` | https://3d.freegameui.net/models/town-roadside-jizo-hokora | 14.7 MB、17,004 三角形、2.41×1.4×0.9 m | 住宅街や路地裏、下町のシーンに置くだけで、地域の素朴な信仰の雰囲気を加えられます。 | models-034 |
| 日本の町の小さな神社・狛犬一対（阿形・吽形）と台座 | `model/town-shrine-komainu-pair` | https://3d.freegameui.net/models/town-shrine-komainu-pair | 13.3 MB、12,120 三角形、3.71×1.4×1.17 m | 町の小さな神社のシーンに向いており、日本の街並みや探索ゲーム、和風ファンタジー寄りの神社の舞台にも使えます。 | models-031 |
| 日本の町の小さな神社・社殿（拝殿・本殿）と賽銭箱 | `model/town-shrine-small-hall-kit` | https://3d.freegameui.net/models/town-shrine-small-hall-kit | 44.2 MB（重い）、5,582 三角形、6.5×5.79×12.33 m | 伝統的な木造の趣があり、現代日本の街並みの神社境内や、探索ゲーム、日本文化を扱う舞台づくりに適しています。 | big-town-shrine-small-hall-kit（分割） |
| 日本の町の小さな神社・石灯籠と手水鉢 | `model/town-shrine-stone-lantern-chozubachi` | https://3d.freegameui.net/models/town-shrine-stone-lantern-chozubachi | 15.2 MB、12,460 三角形、2.97×2×0.83 m | 町の小さな神社や伝統的な日本の風景づくりに向いており、探索・アドベンチャー・街づくり系のゲームで活躍します。 | models-035 |

### 小物 / 小物・雑貨（5 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 路地の置き物キット | `model/cyber-alley-clutter-kit` | https://3d.freegameui.net/models/cyber-alley-clutter-kit | 12.2 MB、3,608 三角形、4.41×1.3×2.71 m | 路地裏や繁華街、資材置き場など、サイバーパンクや現代の街のゲームに向いています。 | models-038 |
| 日本の商店街・裏路地のビールケース・コンテナ・パレット小物キット | `model/town-back-alley-crate-clutter-kit` | https://3d.freegameui.net/models/town-back-alley-crate-clutter-kit | 9.4 MB、7,286 三角形、7.14×0.86×1.76 m | 現代の日本の商店街の路地裏に向いています。 | models-042 |
| 日本のごみ集積所・半透明ごみ袋の山 | `model/town-garbage-bag-pile` | https://3d.freegameui.net/models/town-garbage-bag-pile | 1.5 MB、1,660 三角形、5.42×0.65×1.45 m | ごみ置き場、住宅街、路地裏に置ける小さな散らかり小物です。 | models-050 |
| 商店街・駅前の自転車用空気入れスタンド（単体・自立式） | `model/town-standalone-bicycle-air-pump-stand` | https://3d.freegameui.net/models/town-standalone-bicycle-air-pump-stand | 0.2 MB、1,320 三角形、0.26×0.7×0.15 m | フロアポンプ型で写実的に作られており、商店街や駅前、駐輪場周辺など現代の街並みに日常的なディテールを加えられます。 | models-002 |
| いろいろな段ボール箱（8種：宅配サイズ箱・かぶせ蓋・開封箱・平箱・畳んだ束・積み箱） | `model/town-standalone-delivery-box-kit` | https://3d.freegameui.net/models/town-standalone-delivery-box-kit | 6.2 MB、524 三角形、3.02×0.72×1.54 m | 住宅街や店先、路地裏、玄関先の小物として使え、資源ごみや宅配のシーンづくりに便利です。 | models-017 |

### 乗り物 / 自動車（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本のタクシー（無銘） | `model/tokyo-taxi-sedan-kit` | https://3d.freegameui.net/models/tokyo-taxi-sedan-kit | 14.4 MB、23,464 三角形、1.76×1.71×4.68 m | 現代の東京の道路や駅前、交差点、幹線道路に似合います。 | models-033 |
| 日本の2t平ボディトラック（空荷／あおりを下げた状態、無銘） | `model/town-flatbed-truck-kit` | https://3d.freegameui.net/models/town-flatbed-truck-kit | 42.8 MB（重い）、14,332 三角形、2.31×2.17×4.89 m | 資材置き場、町工場、工事現場、道路などに合い、現代の町を舞台にしたゲーム、ドライブゲーム、オープンワールドに向いています。 | big-town-flatbed-truck-kit（分割） |
| 日本の住宅街・駐車中の軽自動車（トールワゴン） | `model/town-parked-kei-car` | https://3d.freegameui.net/models/town-parked-kei-car | 17.0 MB、33,902 三角形、3.81×1.79×3.46 m | 住宅街の道路や駐車場、路肩に置けます。 | models-029 |
| 日本の町・駐車中の軽トラック（空荷／シート掛け荷物） | `model/town-parked-kei-truck` | https://3d.freegameui.net/models/town-parked-kei-truck | 33.0 MB（重い）、38,424 三角形、4.07×1.76×3.48 m | 空荷の荷台と、シートを掛けた荷物の2種類をそろえた、駐車中の日本の軽トラックの写実系3Dモデルです。 | big-town-parked-kei-truck（分割） |

### 建物・人工物 / 店先・装飾（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の商店街・店先のカプセルトイ自販機（無銘・段積み） | `model/town-capsule-toy-machine-bank` | https://3d.freegameui.net/models/town-capsule-toy-machine-bank | 1.3 MB、10,192 三角形、3.45×1.28×0.51 m | 日本のカプセルトイ（ガチャガチャ）の自販機を、無銘のまま段積みにした3Dモデルのキットです。 | models-018 |
| 日本の飲み屋街・居酒屋の店先装飾（暖簾・赤提灯・行灯看板・縄のれん） | `model/town-izakaya-shopfront-dressing-kit` | https://3d.freegameui.net/models/town-izakaya-shopfront-dressing-kit | 12.1 MB、13,180 三角形、8.54×2.85×0.79 m | 日本の居酒屋の店先を飾る暖簾、縄のれん、赤提灯、行灯看板、すだれ、盛り塩などをまとめた写実系の3Dモデルキットです。 | models-028 |
| 日本の商店街・店先ののぼり旗スタンドと置き看板・陳列台キット | `model/town-shopfront-display-kit` | https://3d.freegameui.net/models/town-shopfront-display-kit | 5.1 MB、3,648 三角形、6.77×2.52×0.7 m | 日本の商店街の店先を彩る、のぼり旗スタンド、A型の置き看板、メニュースタンド、陳列ワゴン・陳列台をそろえた3Dモデルキットです。 | models-010 |
| 日本の商店街・店先の信楽狸と招き猫の置物 | `model/town-shopfront-lucky-statues` | https://3d.freegameui.net/models/town-shopfront-lucky-statues | 3.6 MB、26,544 三角形、2.68×0.89×0.56 m | 商店街や繁華街のシーンに置くことで、現代日本の街並みに親しみのある地域らしさを加えられます。 | models-049 |

### 家具・食器 / 家具（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| プランターパーティションキット（低いプランター・ルーバー衝立付き・格子トレリス付き） | `model/office-planter-divider-kit` | https://3d.freegameui.net/models/office-planter-divider-kit | 11.1 MB、9,180 三角形、4.67×1.6×0.75 m | 緑を添えながら空間をゆるやかに仕切るパーティションとして使えます。 | models-025 |
| ホームのベンチ | `model/railway-platform-bench-kit` | https://3d.freegameui.net/models/railway-platform-bench-kit | 5.4 MB、14,804 三角形、6.39×0.82×0.63 m | 現代や昭和レトロの駅構内、ホーム、待合の場面づくりに向き、街歩きやアドベンチャー、鉄道系のゲームに使えます。 | models-047 |
| Restaurant Outdoor Terrace | `model/restaurant-outdoor-terrace` | https://3d.freegameui.net/models/restaurant-outdoor-terrace | 14.4 MB、1,488 三角形、5.5×2.41×2.21 m | テラス席や歩道沿いのカフェ、カジュアルな屋外の食事シーンに向いています。 | models-035 |
| Restaurant Waiting Area | `model/restaurant-waiting-area` | https://3d.freegameui.net/models/restaurant-waiting-area | 2.6 MB、368 三角形、4.05×1.3×0.86 m | 店の入口やロビーに置けば、人気店らしい行列待ちの空間を現代のシーンで表現できます。 | models-003 |

### 建物・人工物 / 公園（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| うんていキット | `model/school-monkey-bars-kit` | https://3d.freegameui.net/models/school-monkey-bars-kit | 4.5 MB、7,748 三角形、9.51×2.2×2.12 m | 写実的な作りで、現代の学校や公園はもちろん、昭和レトロな街並みにも合います。 | models-048 |
| 日本の住宅街・街区公園の遊具と水飲み場キット | `model/town-neighborhood-park-play-kit` | https://3d.freegameui.net/models/town-neighborhood-park-play-kit | 8.7 MB、8,512 三角形、17.57×2.36×2.6 m | 現代日本の町並みやコミュニティ空間を作るシーンに向いています。 | models-041 |
| 日本の街区公園の藤棚・時計柱・ベンチ・公衆トイレ | `model/town-park-furniture-kit` | https://3d.freegameui.net/models/town-park-furniture-kit | 29.3 MB、4,280 三角形、24.91×4.54×4.35 m | モジュール式のパーツを組み合わせて小さな公園を作れます。 | models-001 |

### 乗り物 / 自転車・バイク（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の大型バイク（ネイキッド型、標準仕様とツーリング仕様、無銘） | `model/town-motorcycle-kit` | https://3d.freegameui.net/models/town-motorcycle-kit | 7.1 MB、52,296 三角形、2.55×1.43×4.88 m | 住宅街の道端や駐車場、道路に停めた二輪車として、街並みやオープンワールド、昭和レトロな町の背景にも使えます。 | models-014 |
| 日本の町・駐輪中のママチャリ（前カゴ・子乗せ付き変種） | `model/town-parked-bicycle-kit` | https://3d.freegameui.net/models/town-parked-bicycle-kit | 9.5 MB、29,640 三角形、3.56×1.24×8.2 m | 駅前の駐輪場や住宅街の路地に置くのにぴったりで、現代日本の町並みに日常の空気感を加えられます。 | models-043 |
| 日本の住宅街・駐輪中の50cc原付スクーター | `model/town-parked-scooter` | https://3d.freegameui.net/models/town-parked-scooter | 9.0 MB、20,320 三角形、2.97×1.03×1.84 m | 住宅街の通りや駅前、商店街に置けます。 | models-044 |

### 機械 / 照明・天井・設備（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 投光器キット（三脚の 2 灯・床置きの 1 灯・照明塔トレーラー） | `model/cyber-floodlight-kit` | https://3d.freegameui.net/models/cyber-floodlight-kit | 33.0 MB（重い）、33,480 三角形、6.01×8.41×4.25 m | 工事現場や夜の路地、屋台、駐車場など、夜景シーンの小物として使えます。 | big-cyber-floodlight-kit（分割） |
| 提灯キット | `model/period-paper-lantern-kit` | https://3d.freegameui.net/models/period-paper-lantern-kit | 12.8 MB、31,800 三角形、1.94×0.5×0.28 m | 城下町や宿場町、長屋を舞台にした時代劇風のゲームはもちろん、昭和レトロや現代日本の夜の場面にも合います。 | models-029 |
| レトロな外灯キット（グースネック・ブラケット・コーチランタン・ガード付き） | `model/town-retro-wall-lantern-kit` | https://3d.freegameui.net/models/town-retro-wall-lantern-kit | 5.7 MB、13,556 三角形、2.58×1.19×0.64 m | 商店街や玄関先、路地、住宅街の演出に使えます。 | models-047 |

### 小物 / 日用品（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 室内物干しキット | `model/room-clothes-drying-rack-kit` | https://3d.freegameui.net/models/room-clothes-drying-rack-kit | 0.2 MB、1,644 三角形、3.17×1.6×0.58 m | 日本の家庭でよく見かけるアイテムで、浴室・洗面所やリビングに合います。 | models-009 |
| 脚立・踏み台キット | `model/room-step-ladder-kit` | https://3d.freegameui.net/models/room-step-ladder-kit | 1.2 MB、5,948 三角形、2.35×0.85×0.7 m | 現代や昭和レトロの日本の住まいのリビング、台所、玄関に置ける日用品です。 | models-017 |
| 傘立てキット | `model/room-umbrella-stand-kit` | https://3d.freegameui.net/models/room-umbrella-stand-kit | 0.4 MB、1,418 三角形、0.73×0.55×0.21 m | 現代や昭和レトロの住宅の玄関や玄関先に合います。 | models-002 |

### 小物 / スポーツ・遊具（2 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| バスケットゴールキット | `model/school-basketball-goal-kit` | https://3d.freegameui.net/models/school-basketball-goal-kit | 18.2 MB、14,130 三角形、6.6×3.95×3.62 m | 校庭や体育館、公園のコートに置けるほか、現代の学校から昭和レトロな雰囲気の学園シーンまで幅広く使えます。 | models-027 |
| サッカーゴールキット | `model/school-soccer-goal-kit` | https://3d.freegameui.net/models/school-soccer-goal-kit | 10.2 MB、11,040 三角形、18.91×2.58×2.12 m | 学校や公園、体育の授業、運動会のステージ、現代や昭和レトロの街並みを舞台にしたゲームに合います。 | models-023 |

### 建物・人工物 / ステージ・舞台装置（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 朝礼台キット | `model/school-assembly-platform-kit` | https://3d.freegameui.net/models/school-assembly-platform-kit | 18.4 MB、3,200 三角形、5.2×1.67×2.53 m | 学校を舞台にしたゲームや、昭和レトロな町並み、現代の日本の校庭シーンに向いています。 | models-026 |

### 乗り物 / 鉄道（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 通勤電車の車両（無銘） | `model/tokyo-commuter-train-kit` | https://3d.freegameui.net/models/tokyo-commuter-train-kit | 52.5 MB（重い）、260,438 三角形、3.06×4.16×40.52 m | 線路や駅構内など現代の都市シーンに向き、電車シミュレーターや街づくり、オープンワールドの背景車両に使えます。 | big-tokyo-commuter-train-kit（分割） |

### 乗り物 / 作業車・重機（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の小型ショベル（ミニユンボ、キャノピー型とキャブ型） | `model/town-mini-excavator-kit` | https://3d.freegameui.net/models/town-mini-excavator-kit | 31.6 MB（重い）、13,504 三角形、4.17×2.4×4.24 m | 現代日本の町並みに、重機の小道具として加えられます。 | big-town-mini-excavator-kit（分割） |

### 自然・環境 / 岩・石（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 岩の形状キット | `model/nature-boulder-rounded-kit` | https://3d.freegameui.net/models/nature-boulder-rounded-kit | 132.0 MB（重い）、14,142 三角形、47.93×6.01×8.87 m | 山や森、河原、公園、庭園など幅広い世界観のシーンで使えます。 | big-nature-boulder-rounded-kit（分割） |

### 機械 / 事務機器（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| セキュリティゲートキット（フラップ式・スイング式の入退室ゲート） | `model/office-security-gate-kit` | https://3d.freegameui.net/models/office-security-gate-kit | 4.2 MB、7,768 三角形、4.43×1.01×1.3 m | ビルの入口やロビー、受付に合います。 | models-048 |

### 建物・人工物 / 内装・建具（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 玄関土間・上がり框キット | `model/room-genkan-kit` | https://3d.freegameui.net/models/room-genkan-kit | 3.6 MB、564 三角形、6.6×0.33×1.32 m | 現代の住宅や古民家、昭和レトロの家、時代劇の舞台などに合い、玄関まわりや住宅内装のベースとして使えます。 | models-049 |

## 見つからなかった物・入れなかった物

- ガスメーター、モルタルの名の壁材、コンクリートの輪止めは、ライブラリにありませんでした。近い物は `building-hvac-service-kit`（電気メーター）、`rough-plaster-warm-gray`、`town-bollard-car-stop-kit` です。
- 武器、ファンタジー、SF・近未来風、ライブ舞台、衣装、料理、厨房、室内の家具や家電は入れていません。
