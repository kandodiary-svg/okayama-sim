"""Overture Maps Places（CDLA Permissive 2.0）を OSM の POI と同じ形にして足す。OSM に同じ名前が 60m 以内にあれば OSM を使う。
取得: overture_fetch.py（DuckDB で公開の parquet を範囲だけ読む）-> $SFW/places.json"""
from pois import inreg
import os, json, re, math
SFD=os.environ.get('SFW','/tmp/sf')
SKIP={'parking','atm','park','bridge','train_station','bus_station','historic_site','monument','rental_kiosk','package_locker','christian_place_of_worship','buddhist_place_of_worship','shinto_shrine','landmark_and_historical_building','river','lake','structure_and_geography','public_toilet','parking_lot','bicycle_sharing_location','travel_and_transportation','transportation','taxi_service','car_rental_service','charging_station','gas_station','auto_dealer','plaza','public_plaza','playground','residential_building','apartment_building','office_building','building','community_and_government'}
JP={'japanese_restaurant':'japanese','sushi_restaurant':'sushi','ramen_restaurant':'ramen','barbecue_restaurant':'yakiniku','sake_bar':'izakaya','noodles_restaurant':'noodle','udon_restaurant':'udon','soba_restaurant':'soba','tempura_restaurant':'tempura','yakitori_restaurant':'yakitori','izakaya':'izakaya','okonomiyaki_restaurant':'okonomiyaki','tonkatsu_restaurant':'tonkatsu','donburi_restaurant':'donburi'}
def cat(t,b):
    t=t or b or ''
    if t in JP: return ('amenity','pub' if t in('sake_bar','izakaya') else 'restaurant'), JP[t]
    if t in('bar','pub','lounge','cocktail_bar','wine_bar','beer_bar','sports_bar','whiskey_bar','hookah_bar'): return ('amenity','bar' if t!='pub' else 'pub'),''
    if t in('dance_club','night_club'): return ('amenity','nightclub'),''
    if t in('cafe','coffee_shop','tea_room'): return ('amenity','cafe'),''
    if t.endswith('_restaurant') or t in('restaurant','steakhouse','diner','bistro','buffet_restaurant','eatery','food_court'): return ('amenity','restaurant'),t.replace('_restaurant','')
    if t in('fast_food_restaurant','burger_restaurant','casual_eatery','sandwich_shop','hot_dog_stand','food_stand'): return ('amenity','fast_food'),''
    if t in('bakery',): return ('shop','bakery'),''
    if t in('dessert_shop','candy_store','ice_cream_shop','confectionery','chocolate_shop','patisserie_cake_shop','cake_shop'): return ('shop','confectionery'),''
    if t in('delicatessen','grocery_store','food_and_beverage_store','specialty_food_store','butcher_shop','seafood_market','fruits_and_vegetables','liquor_store','wine_store'): return ('shop','deli' if t!='liquor_store' else 'alcohol'),''
    if t=='convenience_store': return ('shop','convenience'),''
    if t in('supermarket','discount_store'): return ('shop','supermarket' if t=='supermarket' else 'variety_store'),''
    if t in('pharmacy','drugstore','pharmacy_and_drug_store'): return ('amenity','pharmacy'),''
    if t in('hair_salon','barber','beauty_salon','nail_salon','hair_removal','spa','massage_therapy','eyelash_service','tanning_salon','personal_or_beauty_service','skin_care','makeup_artist'): return ('shop','hairdresser' if t in('hair_salon','barber') else 'beauty'),''
    if 'clothing' in t or t in('fashion_boutique','fashion_accessories_store','shoe_store','jewelry_store','bag_store','watch_store','fashion_and_apparel_store','eyewear_store','cosmetics_and_fragrance_store','beauty_supply_store'): return ('shop','clothes' if 'cloth' in t or t=='fashion_boutique' or t=='fashion_and_apparel_store' else t.replace('_store','')),''
    if t in('hotel','hostel','motel','bed_and_breakfast','inn','resort','capsule_hotel','love_hotel'): return ('tourism','hotel'),''
    if t in('dental_clinic','general_dentistry','orthodontist','cosmetic_dentist','pediatric_dentist'): return ('amenity','dentist'),''
    if t in('doctors_office','health_care','outpatient_care_facility','medical_center','clinic','acupuncture','naturopathic_medicine','chiropractor','physical_therapy','dermatologist','ophthalmologist','pediatrician','psychiatrist','internal_medicine','plastic_surgeon','obstetrician_and_gynecologist','urologist','otolaryngologist','orthopedist','counseling_and_mental_health','complementary_and_alternative_medicine','wellness_service'): return ('amenity','doctors'),''
    if t=='hospital': return ('amenity','hospital'),''
    if t in('bank','bank_or_credit_union','financial_service','credit_union'): return ('amenity','bank'),''
    if t=='post_office': return ('amenity','post_office'),''
    if t in('karaoke_venue','karaoke'): return ('amenity','karaoke_box'),''
    if t in('music_venue','arts_and_entertainment','movie_theater','theatre','performing_arts'): return ('amenity','theatre'),''
    if t in('art_gallery',): return ('tourism','gallery'),''
    if t in('museum',): return ('tourism','museum'),''
    if t in('gym','fitness_center','yoga_studio','dance_studio','martial_arts_club','pilates_studio','boxing_gym'): return ('leisure','fitness_centre'),''
    if t in('school','high_school','elementary_school','preschool','college_university','education','middle_school','kindergarten'): return ('amenity','school'),''
    if t in('tutoring_service','language_school','specialty_school','driving_school','music_school','cooking_school','art_school','vocational_and_technical_school'): return ('amenity','prep_school'),''
    if t in('government_office','social_or_community_service','community_center','police_station','fire_station','library','courthouse','city_hall'): return ('amenity','townhall'),''
    if t.endswith('_store') or t.endswith('_shop') or t in('shopping','second_hand_store','antique_store','flowers_and_gifts_store','bookstore','florist','gift_shop','toy_store','furniture_store','electronics','mobile_phone_store','hardware_home_and_garden_store','sporting_goods_store','books_music_and_video_store','department_store','shopping_mall','thrift_store','pawn_shop','optician'): return ('shop', 'mall' if t in('shopping_mall','department_store') else 'yes'),''
    return ('office','company'),''
def load(osm):
    d=json.load(open(os.path.join(SFD,'places.json')))
    def nm(s): return re.sub(r'[\s・\-ー_.,!！&＆\'’()（）]','',s or '').lower()
    out=[]; seen=[]
    O=[(nm(p['name']),p['x'],p['z']) for p in osm]
    import collections
    HOT=collections.Counter((round(e['lon'],3),round(e['lat'],3)) for e in d)   # v140: 住所の地区の代表点に集まった点（区役所の位置などに数十件が重なる）は位置が分からないので使わない
    HOT2=collections.Counter((round(e['lon'],4),round(e['lat'],4)) for e in d)
    for e in sorted(d,key=lambda e:-e['confidence']):
        if e['confidence']<0.6 or not e.get('name'): continue
        if HOT2[(round(e['lon'],4),round(e['lat'],4))]>=12: continue
        if e.get('operating_status') in('permanently_closed','temporarily_closed','closed'): continue
        t=(e.get('taxonomy') or {}).get('primary'); b=e.get('basic_category')
        if (t or b) in SKIP or b in SKIP: continue
        ff=' '.join((ad.get('freeform') or '') for ad in (e.get('addresses') or []))
        if re.search(r'(玉野|倉敷|総社|赤磐|備前|瀬戸内|津山|笠岡|井原|高梁|新見|真庭|美作|浅口)市', ff): continue   # v142: 住所が岡山市の外（位置が間違っている）
        x=(e['lon']-133.91968)*91545; z=(34.66551-e['lat'])*110540
        if not inreg(x,z): continue
        n=nm(e['name'])
        if len(n)<1: continue
        if re.fullmatch(r'[\x20-\x7e]+',e['name']) and len(e['name'].split())>=4: continue   # ローマ字に直した長い名前（看板とちがう）
        if re.search(r"[〜~～][^〜~～]*フェス|^特急\s|Castle|Korakuen|Kōrakuen|^岡山城$|^岡山後楽園$", e["name"]): continue   # 催し物・列車名（店の名前ではない）
        if re.search(r"\s{3,}", e["name"]):   # 店名＋説明文 → 説明に / があれば店名だけ、無ければ空白を 1 つに
            a = re.split(r"\s{3,}", e["name"].strip(), 1); e["name"] = a[0] if "/" in a[1] else a[0] + " " + a[1]
        e["name"] = re.sub(r"\s*[〜～][^〜～]+[〜～]\s*$", "", e["name"]).strip()   # 末尾の 〜副題〜
        n=nm(e["name"])
        def same(a,b): return a==b or (len(a)>=3 and len(b)>=3 and (a in b or b in a))
        if any(same(n,o[0]) and math.hypot(o[1]-x,o[2]-z)<70 for o in O): continue
        if any(same(n,s[0]) and math.hypot(s[1]-x,s[2]-z)<40 for s in seen): continue
        (k,v),cu=cat(t,b)
        tags={'name':e['name'],k:v}
        if cu: tags['cuisine']=cu
        bn=((e.get('brand') or {}).get('names') or {}).get('primary')
        if bn: tags['brand']=bn
        seen.append((n,x,z))
        out.append(dict(id='o'+e['id'][:13],name=e['name'],x=x,z=z,cat=(k,v),tags=tags,way=False,src='ovt'))
    return out
