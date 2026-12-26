#!/usr/bin/env python3
"""ナビの検索に使う読み（data/walknav.json の yo・yw）を入れる。snapall / spx / links で walknav.json を作り直した後に実行する。
バス停のかな: 両備・岡電・中鉄の GTFS（CC BY 4.0）の translations.txt。駅と電停・名所のローマ字は下の表。
使い方: python3 -I yomi.py <okayama-bus-01-gtfs-claude.zip> <data フォルダー>"""
import csv, io, json, sys, zipfile
Z = zipfile.ZipFile(sys.argv[1]); D = sys.argv[2]; K = {}
for n in ("raw/chutetsu.zip", "raw/okaden.zip", "raw/ryobi.zip"):
    z = zipfile.ZipFile(io.BytesIO(Z.read(n)))
    for q in csv.DictReader(io.StringIO(z.read("translations.txt").decode("utf-8-sig"))):
        if "Hrkt" in (q.get("language") or q.get("lang") or ""): K[q.get("field_value") or q.get("trans_id")] = q["translation"]
hira = lambda s: "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)
yo = {n: hira(K[n]).replace(" ", "") for n in json.load(open(D + "/bus_tt.json"))["names"] if n in K}
ST = """新神戸 shinkobe 西明石 nishiakashi 姫路 himeji 相生 aioi 岡山 okayama 新倉敷 shinkurashiki 福山 fukuyama 新尾道 shinonomichi 三原 mihara 東広島 higashihiroshima 広島 hiroshima 英賀保 agaho はりま勝原 harimakatsuhara 網干 aboshi 竜野 tatsuno 有年 une 上郡 kamigori 三石 mitsuishi 吉永 yoshinaga 和気 wake 熊山 kumayama 万富 mantomi 瀬戸 seto 上道 joto 東岡山 higashiokayama 高島 takashima 西川原 nishigawara 北長瀬 kitanagase 庭瀬 niwase 中庄 nakasho 倉敷 kurashiki 西阿知 nishiachi 金光 konko 鴨方 kamogata 里庄 satosho 笠岡 kasaoka 大門 daimon 東福山 higashifukuyama 播州赤穂 banshuako 天和 tenwa 備前福河 bizenfukukawa 寒河 sogo 日生 hinase 伊里 iri 備前片上 bizenkatakami 西片上 nishikatakami 伊部 inbe 香登 kagato 長船 osafune 邑久 oku 大富 odomi 西大寺 saidaiji 大多羅 odara 清音 kiyone 総社 soja 豪渓 gokei 日羽 hiwa 美袋 minagi 備中広瀬 bitchuhirose 備中高梁 bitchutakahashi 木野山 kinoyama 備中川面 bitchukawamo 方谷 hokoku 井倉 ikura 石蟹 ishiga 新見 niimi 宇野 uno 備前田井 bizentai 八浜 hachihama 常山 tsuneyama 迫川 hazakawa 備前片岡 bizenkataoka 彦崎 hikosaki 茶屋町 chayamachi 久々原 kuguhara 早島 hayashima 備中箕島 bitchumishima 妹尾 senoo 備前西市 bizennishiichi 大元 omoto 高松 takamatsu 香西 kozai 鬼無 kinashi 端岡 hashioka 国分 kokubu 讃岐府中 sanukifuchu 鴨川 kamogawa 八十場 yasoba 坂出 sakaide 児島 kojima 上の町 kaminocho 木見 kimi 植松 uematsu 宇多津 utazu 東総社 higashisoja 服部 hattori 足守 ashimori 備中高松 bitchutakamatsu 吉備津 kibitsu 備前一宮 bizenichinomiya 大安寺 daianji 備前三門 bizenmikado 津山 tsuyama 津山口 tsuyamaguchi 佐良山 sarayama 亀甲 kamenoko 小原 obara 誕生寺 tanjoji 弓削 yuge 神目 kome 福渡 fukuwatari 建部 takebe 金川 kanagawa 野々口 nonokuchi 牧山 makiyama 玉柏 tamagashi 備前原 bizenhara 法界院 hokaiin
岡山駅前 okayamaekimae 西川緑道公園 nishigawaryokudokoen 柳川 yanagawa 城下 shiroshita 県庁通り kenchodori 西大寺町 saidaijicho 小橋 kobashi 中納言 chunagon 門田屋敷 kadotayashiki 東山 higashiyama 郵便局前 yubinkyokumae 田町 tamachi 新西大寺町筋 shinsaidaijichosuji 大雲寺前 daiunjimae 東中央町 higashichuocho 清輝橋 seikibashi""".split()
yo.update({a: b for a, b in zip(ST[::2], ST[1::2]) if a not in yo})
YW = "後楽園 korakuen 岡山城 okayamajo 天満屋 tenmaya 高島屋 takashimaya 県庁 kencho 市役所 shiyakusho 区役所 kuyakusho 大学 daigaku 病院 byoin 美術館 bijutsukan 博物館 hakubutsukan 図書館 toshokan 公園 koen 神社 jinja 神宮 jingu 小学校 shogakko 中学校 chugakko 高等学校 kotogakko 高校 koko 郵便局 yubinkyoku 警察署 keisatsusho 消防署 shobosho 公民館 kominkan 交番 koban 空港 kuko 動物園 dobutsuen 夢二 yumeji 林原 hayashibara 吉備津彦 kibitsuhiko 護国 gokoku 岡山 okayama 倉敷 kurashiki 表町 omotecho 奉還町 hokancho 問屋町 toiyacho 附属 fuzoku イオン aeon セブン-イレブン seveneleven ローソン lawson ファミリーマート familymart マクドナルド mcdonalds 郷土 kyodo 文化 bunka 中央 chuo 市民 shimin 運動 undo 体育館 taiikukan 幼稚園 yochien 保育園 hoikuen 寺 ji 駅 eki".split()
f = D + "/walknav.json"; J = json.load(open(f)); J["yo"] = yo; J["yw"] = [[a, b] for a, b in zip(YW[::2], YW[1::2])]
s = json.dumps(J, ensure_ascii=False, separators=(",", ":")); open(f, "w").write(s); print(len(yo), "names", len(s), "bytes")
