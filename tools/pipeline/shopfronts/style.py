import os
SFD=os.environ.get('SFW','/tmp/sf'); REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import re, hashlib
def H(s,n=1000): return int(hashlib.md5(s.encode()).hexdigest()[:8],16)%n
# brand: regex on name/brand -> (display text, bg, fg, stripes/accent, font, extra)
BR=[
 (r'ローソン|LAWSON', dict(tx='LAWSON',bg='#1d5fae',fg='#ffffff',fs='l')),
 (r'セブン.?イレブン|7-ELEVEN', dict(tx='7-ELEVEN',bg='#ffffff',fg='#00804a',st=['#f39800','#00a040','#e60012'],fs='l')),
 (r'ファミリーマート|FamilyMart', dict(tx='FamilyMart',bg='#ffffff',fg='#0068b7',st=['#00a040','#0068b7'],fs='l')),
 (r'ポプラ', dict(tx='ポプラ',bg='#e60012',fg='#ffffff')),
 (r'ミニストップ', dict(tx='MINISTOP',bg='#ffffff',fg='#004098',st=['#ffd800','#004098'],fs='l')),
 (r'デイリーヤマザキ', dict(tx='デイリーヤマザキ',bg='#ffffff',fg='#e60012',st=['#e60012'])),
 (r'マツモトキヨシ', dict(tx='マツモトキヨシ',bg='#ffe100',fg='#1d2c8f')),
 (r'ダイコクドラッグ', dict(tx='ダイコクドラッグ',bg='#e60012',fg='#ffffff')),
 (r'ドラッグストアモリ|ザグザグ', dict(bg='#ffffff',fg='#e60012',st=['#e60012'])),
 (r'ココカラファイン', dict(tx='ココカラファイン',bg='#ffffff',fg='#00479d',st=['#e4007f'])),
 (r'吉野家', dict(tx='吉野家',sb='YOSHINOYA',bg='#f18d00',fg='#5a2a0c')),
 (r'松屋', dict(tx='松屋',bg='#ffffff',fg='#003f98',st=['#ffd400','#e60012'])),
 (r'すき家', dict(tx='すき家',bg='#e60012',fg='#ffffff')),
 (r'なか卯', dict(tx='なか卯',bg='#c8102e',fg='#ffffff')),
 (r'CoCo壱番屋', dict(tx='CoCo壱番屋',bg='#ffd400',fg='#5a3216')),
 (r'餃子の王将', dict(tx='餃子の王将',bg='#d7000f',fg='#ffe600')),
 (r'サイゼリヤ', dict(tx='サイゼリヤ',sb='Saizeriya',bg='#ffffff',fg='#00843d',st=['#00843d'])),
 (r'牛角', dict(tx='牛角',bg='#111111',fg='#ffffff',st=['#c8102e'])),
 (r'一風堂', dict(tx='一風堂',sb='IPPUDO',bg='#0d0d0d',fg='#ffffff',fs='m')),
 (r'スターバックス|STARBUCKS', dict(tx='STARBUCKS COFFEE',bg='#00623b',fg='#ffffff',fs='l')),
 (r'タリーズ', dict(tx="TULLY'S COFFEE",bg='#1c2541',fg='#ffffff',fs='l')),
 (r'サンマルク', dict(tx='ST.MARC CAFE',bg='#6b1f1f',fg='#ffffff',fs='l')),
 (r'ドトール', dict(tx='DOUTOR',bg='#ffffff',fg='#231815',st=['#f6ab00'],fs='l')),
 (r'コメダ', dict(tx='コメダ珈琲店',bg='#5a3a22',fg='#ffffff')),
 (r'エクセルシオール', dict(tx='EXCELSIOR CAFFE',bg='#1d3c2a',fg='#ffffff',fs='l')),
 (r'マクドナルド|McDonald', dict(tx="McDonald's",bg='#da291c',fg='#ffc72c',fs='l')),
 (r'モスバーガー', dict(tx='MOS BURGER',bg='#ffffff',fg='#d7000f',st=['#00873c'],fs='l')),
 (r'ケンタッキー', dict(tx='KFC',bg='#c8102e',fg='#ffffff',fs='l')),
 (r'ミスタードーナツ', dict(tx='mister Donut',bg='#f39800',fg='#ffffff',fs='l')),
 (r'ビッグエコー', dict(tx='BIG ECHO',bg='#e60012',fg='#ffffff',fs='l')),
 (r'ジャンカラ|ジャンボカラオケ', dict(tx='ジャンカラ',bg='#e60012',fg='#ffffff')),
 (r'カラオケまねきねこ', dict(tx='カラオケまねきねこ',bg='#ffe100',fg='#e60012')),
 (r'chocoZAP', dict(tx='chocoZAP',bg='#c8d400',fg='#1a1a1a',fs='l')),
 (r'無印良品', dict(tx='無印良品',bg='#7f0019',fg='#ffffff')),
 (r'3COINS', dict(tx='3COINS',bg='#ffffff',fg='#1a1a1a',fs='l')),
 (r'アニメイト', dict(tx='animate',bg='#ffffff',fg='#0062b1',st=['#0062b1'],fs='l')),
 (r'TSUTAYA', dict(tx='TSUTAYA',bg='#0b1f4f',fg='#ffd800',fs='l')),
 (r'快活CLUB', dict(tx='快活CLUB',bg='#ffd800',fg='#00479d')),
 (r'SoftBank|ソフトバンク', dict(tx='SoftBank',bg='#ffffff',fg='#1a1a1a',st=['#b5b5b5'],fs='l')),
 (r'ドコモ|docomo', dict(tx='docomo',bg='#ffffff',fg='#cc0033',fs='l')),
 (r'au ショップ|auショップ|^au ', dict(tx='au',bg='#ffffff',fg='#eb5505',fs='l')),
 (r'アパマンショップ', dict(tx='アパマンショップ',bg='#00a040',fg='#ffffff')),
 (r'ホームメイト', dict(tx='ホームメイト',bg='#ffffff',fg='#e85298',st=['#e85298'])),
 (r'CENTURY ?21', dict(tx='CENTURY 21',bg='#252526',fg='#beaf87',fs='l')),
 (r'三井のリハウス', dict(tx='三井のリハウス',bg='#ffffff',fg='#004b8d',st=['#004b8d'])),
 (r'東横', dict(tx='東横INN',bg='#00479d',fg='#ffffff')),
 (r'ルートイン', dict(tx='ROUTE INN',bg='#1d2f6f',fg='#ffffff',fs='l')),
 (r'エイチ・アイ・エス|H\.I\.S', dict(tx='H.I.S.',bg='#0068b7',fg='#ffffff',fs='l')),
 (r'日本銀行', dict(tx='日本銀行 岡山支店',bg='#d8d2c4',fg='#3a3328',fs='m',gl=0)),
 (r'中国銀行', dict(tx='中国銀行',bg='#ffffff',fg='#004ea2',st=['#004ea2'])),
 (r'トマト銀行', dict(tx='トマト銀行',bg='#ffffff',fg='#e60012',st=['#e60012'])),
 (r'みずほ', dict(tx='みずほ銀行',bg='#00287a',fg='#ffffff')),
 (r'三井住友銀行', dict(tx='三井住友銀行',bg='#004831',fg='#ffffff')),
 (r'三菱UFJ', dict(tx='三菱UFJ銀行',bg='#ffffff',fg='#e60012',st=['#e60012'])),
 (r'りそな', dict(tx='りそな銀行',bg='#ffffff',fg='#00a040',st=['#ff7f00'])),
 (r'ゆうちょ', dict(tx='ゆうちょ銀行',bg='#ffffff',fg='#00873c',st=['#00873c'])),
 (r'香川銀行', dict(tx='香川銀行',bg='#ffffff',fg='#1d2088',st=['#1d2088'])),
 (r'百十四銀行', dict(tx='百十四銀行',bg='#ffffff',fg='#004c97',st=['#004c97'])),
 (r'広島銀行', dict(tx='広島銀行',bg='#ffffff',fg='#00479d',st=['#00479d'])),
 (r'伊予銀行', dict(tx='伊予銀行',bg='#ffffff',fg='#e60012',st=['#e60012'])),
 (r'鳥取銀行', dict(tx='鳥取銀行',bg='#ffffff',fg='#00873c',st=['#00873c'])),
 (r'山陰合同銀行', dict(tx='山陰合同銀行',bg='#ffffff',fg='#004098',st=['#004098'])),
 (r'おかやま信用金庫', dict(tx='おかやま信用金庫',bg='#ffffff',fg='#004098',st=['#e60012'])),
 (r'郵便局', dict(bg='#ffffff',fg='#1a1a1a',st=['#e60012'],pre='〒 ')),
 (r'ENEOS', dict(tx='ENEOS',bg='#ffffff',fg='#ee7700',fs='l')),
 (r'宝くじ', dict(tx='宝くじ',bg='#e60012',fg='#ffe600')),
 (r'魚民', dict(tx='魚民',bg='#1a1a1a',fg='#ffffff',fs='m',st=['#e60012'])),
 (r'笑笑', dict(tx='笑笑',bg='#e60012',fg='#ffffff',fs='m')),
 (r'庄や', dict(tx='庄や',bg='#1a1a1a',fg='#ffffff',fs='m')),
 (r'目利きの銀次', dict(tx='目利きの銀次',bg='#14365d',fg='#ffffff',fs='m')),
 (r'白木屋', dict(tx='白木屋',bg='#ffffff',fg='#e60012',fs='m')),
 (r'鳥貴族', dict(tx='鳥貴族',bg='#ffd800',fg='#e60012')),
 (r'鳥メロ', dict(tx='鳥メロ',bg='#ffd800',fg='#5a3216')),
 (r'丸善', dict(tx='丸善',bg='#ffffff',fg='#00305f',st=['#00305f'])),
 (r'紀伊國屋', dict(tx='紀伊國屋書店',bg='#ffffff',fg='#003f8e')),
 (r'ロフト|LOFT', dict(tx='LOFT',bg='#ffe100',fg='#1a1a1a',fs='l')),
 (r'ドン・キホーテ', dict(tx='ドン・キホーテ',bg='#ffd800',fg='#e60012')),
 (r'メガネの三城|パリミキ', dict(tx='メガネの三城',bg='#ffffff',fg='#1a1a1a')),
 (r'オンデーズ|OWNDAYS', dict(tx='OWNDAYS',bg='#ffffff',fg='#1a1a1a',fs='l')),
 (r'ホープメガネ', dict(tx='ホープメガネ',bg='#ffffff',fg='#00479d')),
 (r'ダイヤクリーニング', dict(tx='ダイヤクリーニング',bg='#ffffff',fg='#00479d',st=['#00479d'])),
 (r'個別教室のトライ', dict(tx='個別教室のトライ',bg='#ffd800',fg='#e60012')),
 (r'ヤマハ音楽教室', dict(tx='ヤマハ音楽教室',bg='#ffffff',fg='#4b2d84')),
 (r'らしんばん', dict(tx='らしんばん',bg='#ffffff',fg='#e60012')),
 (r'とらのあな', dict(tx='とらのあな',bg='#ffd800',fg='#1a1a1a')),
 (r'ソフマップ', dict(tx='Sofmap',bg='#ffffff',fg='#00479d',fs='l')),
 (r'コミック・バスター', dict(tx='コミック・バスター',bg='#1a1a1a',fg='#ffd800')),
 (r'乃が美', dict(tx='乃が美',bg='#ffffff',fg='#5a3a22',fs='m')),
 (r'ASICS', dict(tx='ASICS',bg='#001e62',fg='#ffffff',fs='l')),
 (r'The North Face', dict(tx='THE NORTH FACE',bg='#1a1a1a',fg='#ffffff',fs='l')),
 (r'Columbia', dict(tx='Columbia',bg='#ffffff',fg='#1a1a1a',fs='l')),
 (r'ユニクロ|UNIQLO', dict(tx='UNIQLO',bg='#ff0000',fg='#ffffff',fs='l')),
 (r'ローソンストア100', dict(tx='LAWSON STORE 100',bg='#f39800',fg='#ffffff',fs='l')),
 (r'ドトール', dict(tx='DOUTOR',bg='#ffffff',fg='#231815',st=['#f6ab00'],fs='l')),
]
JAPC=('japanese','ramen','udon','soba','sushi','noodle','tempura','yakitori','izakaya','okonomiyaki','donburi','tonkatsu','kaiseki','unagi','oden','teishoku','yakiniku','shabu','gyoza')
PAL_DARK=['#1f1a17','#2b2320','#14213d','#3b0d11','#0f2d25','#2a2a2a','#3d2b1f','#1d3557']
PAL_LIGHT=['#ffffff','#f5f0e6','#fffaf0','#eef3f6','#f7f3ea']
PAL_FG_ON_LIGHT=['#1a1a1a','#8b1e1e','#1d3557','#2d6a4f','#7a4b2a','#5b3a7a','#b5651d','#0b6e99']
PAL_BRIGHT=['#e63946','#f4a261','#2a9d8f','#e9c46a','#d62828','#0077b6','#ff006e','#3a86ff','#fb8500','#8ac926']
PAL_AWN=['#7a1f1f','#1d3557','#2d6a4f','#3d2b1f','#b5651d','#5b3a7a','#264653','#9b2226','#386641','#6d597a']
def isjp(s): return bool(re.search(r'[぀-ヿ一-鿿]',s))
def clean(nm):
    """看板に出る名前に寄せる: 検索向けの説明・読み仮名・英訳を落とす"""
    s=nm.strip()
    m=re.search(r'「([^」]{2,})」',s)
    if m: return m.group(1)
    m=re.match(r'^【([^】]+)】\s*(.+)$',s)
    if m: s=m.group(2) if re.search(r'[・、]',m.group(1)) else m.group(1)
    s=re.sub(r'[【〔][^】〕]*[】〕]','',s).strip(' &＆') or s
    s=re.sub(r'^[〜～][^〜～]+[〜～]\s*','',s) or s
    s=re.sub(r'\s*[〜～][^〜～]+[〜～]\s*$','',s) or s
    s=re.sub(r'^(特定非営利活動法人|一般社団法人|公益社団法人|一般財団法人|公益財団法人|社会福祉法人|医療法人(社団|財団)?|学校法人|株式会社|有限会社|[(（]株[)）])\s*','',s) or s
    a=s.split('　')
    if len(a)==2 and min(len(a[0]),len(a[1]))>=2:
        j=[isjp(x) for x in a]
        if j[0]!=j[1]: s=a[0] if j[0] else a[1]
    r=re.sub(r'\s*[（(][^）)]*[）)]\s*',' ',s).strip()
    if len(r)>=2: s=re.sub(r'\s+',' ',r)
    a=re.split(r'\s+[-－|｜]\s*|\s*[|｜]\s*',s)
    if len(a)>1 and len(a[0].strip())>=2: s=a[0].strip()
    s=re.sub(r'(?<=[A-Za-z])\s*[-－][゠-ヿ]{2,}[-－]?$','',s).strip()
    s=re.sub(r'(?<=[぀-ヿ一-鿿])[-－][A-Za-z][A-Za-z .]*$','',s).strip()
    m=re.match(r'^((?:[A-Za-z0-9\'&.]+ ){0,4}[A-Za-z0-9\'&.]+)\s+(\S+)$',s)
    if m and (re.fullmatch(r'[゠-ヿ&＆]+',m.group(2)) or ('岡山' in m.group(2) and not re.search(r'(店|支店)$',m.group(2)))): s=m.group(1)
    if len(s)>18:
        a=s.split(' ')
        if len(a)==2 and all(len(x)>=2 and isjp(x) for x in a):
            b=sorted(a,key=len)
            if not b[0].startswith('岡山'): s=b[0]
    return s.strip()
def display(p):
    t=p['tags']; nm=clean(p['name'])
    for rx,d in BR:
        if re.search(rx, (t.get('brand','')+' '+t.get('brand:ja','')+' '+nm)):
            d=dict(d); d.setdefault('tx', nm); 
            if 'pre' in d: d['tx']=d.pop('pre')+d['tx']
            return d, True
    # strip branch: "XXX 岡山駅前店" -> tx XXX, sb branch
    m=re.match(r'^(.+?)[ 　]+(\S*(店|本店|支店|営業所|出張所))$', nm)
    if m and len(m.group(1))>=2: return dict(tx=m.group(1), sb=m.group(2)), False
    return dict(tx=nm), False
def style(p):
    d,brand=display(p); k,v=p['cat']; t=p['tags']; cu=t.get('cuisine','')
    h=H(p['id'])
    jpfood = (k=='amenity' and v in('restaurant','fast_food') and any(c in cu for c in JAPC)) or (k=='amenity' and v=='pub')
    extra=dict(awn=None, noren=False, lant=0)
    if not brand:
        if jpfood:
            if h%3==0: d.update(bg='#2b1d14',fg='#f3e6cf',fs='m',wood=1)
            elif h%3==1: d.update(bg='#f3ead8',fg='#1a1a1a',fs='m',wood=1)
            else: d.update(bg='#1a1a1a',fg='#ffffff',fs='m')
            extra['noren']=True
            if v=='pub' and h%5<3: extra['lant']=2
        elif k=='amenity' and v in('bar','nightclub'):
            d.update(bg='#111111',fg=['#ff4fa0','#4fd8ff','#ffe066','#ffffff','#b388ff'][h%5],neon=1)
        elif k=='amenity' and v in('restaurant','fast_food','cafe','ice_cream') or (k=='shop' and v in('bakery','confectionery','coffee','tea','deli','pastry','chocolate')):
            if h%2: d.update(bg=PAL_LIGHT[h%5],fg=PAL_FG_ON_LIGHT[h%8])
            else: d.update(bg=PAL_DARK[h%8],fg='#ffffff')
            if v in('cafe','bakery','confectionery','ice_cream','pastry','chocolate','coffee','tea','deli') or h%10<4:
                extra['awn']=PAL_AWN[(h//7)%10]
        elif k=='amenity' and v in('doctors','dentist','clinic','hospital','pharmacy') or k=='healthcare':
            d.update(bg='#ffffff',fg=['#00843d','#0068b7','#1d3557'][h%3],gl=0 if v!='pharmacy' else 1)
            if v=='pharmacy': d['st']=['#00843d']
        elif k=='shop' and v in('hairdresser','beauty','cosmetics','massage','nails'):
            d.update(bg=['#ffffff','#f5f0e6','#1a1a1a'][h%3],fg=['#1a1a1a','#5b4636','#ffffff'][h%3],fs='l' if not isjp(d['tx']) else 'g')
        elif k=='shop' and v in('clothes','shoes','bag','fashion_accessories','jewelry','watches','boutique'):
            d.update(bg=['#111111','#ffffff','#2b2b2b','#efe9df'][h%4],fg=['#ffffff','#111111','#e8d9b0','#3a2e22'][h%4],fs='l' if not isjp(d['tx']) else 'g')
            if h%5==0: extra['awn']=PAL_AWN[(h//7)%10]
        elif k=='shop' and v in('florist','greengrocer','butcher','seafood','rice','alcohol','tobacco'):
            d.update(bg='#ffffff',fg=PAL_FG_ON_LIGHT[h%8]); extra['awn']=PAL_AWN[(h//7)%10]
        elif k=='amenity' and v=='bank':
            d.update(bg='#ffffff',fg='#1d3557',st=['#1d3557'])
        elif k=='amenity' and v=='police':
            d.update(tx='交番' if '交番' in p['name'] else d['tx'], sb='KOBAN' if '交番' in p['name'] else '', bg='#ffffff',fg='#1a1a1a',st=['#1d3557'])
        elif k=='tourism' and v in('hotel','hostel','guest_house','motel'):
            d.update(bg='#ffffff' if h%2 else '#1d2f4f',fg='#1d2f4f' if h%2 else '#ffffff')
        elif k=='office' or k=='craft':
            d.update(bg='#ffffff',fg=['#1d3557','#1a1a1a','#2d6a4f'][h%3],gl=0)
        elif k=='amenity' and v in('karaoke_box','amusement_arcade') or (k=='leisure'):
            d.update(bg=PAL_BRIGHT[h%10],fg='#ffffff')
        else:
            if h%3==0: d.update(bg=PAL_BRIGHT[h%10],fg='#ffffff')
            elif h%3==1: d.update(bg=PAL_LIGHT[h%5],fg=PAL_FG_ON_LIGHT[h%8])
            else: d.update(bg=PAL_DARK[h%8],fg='#ffffff')
    d.setdefault('fs','l' if not isjp(d['tx']) else 'g'); d.setdefault('gl',1); d.setdefault('sb','')
    return d, extra
def em(s):
    return sum(0.62 if ord(c)<0x2000 else 1.0 for c in s)
