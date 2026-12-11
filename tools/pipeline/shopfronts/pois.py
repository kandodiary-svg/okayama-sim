def inreg(x,z):
    """v142: 範囲 = 中心部の箱（岡山駅〜表町〜後楽園）＋岡山駅 (-181,-87) から半径 5km（v142 は 3km、v140 は 1km）"""
    return (-130<x<1700 and -460<z<980) or (x+181)**2+(z+87)**2<5000**2
import os
SFD=os.environ.get('SFW','/tmp/sf'); REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import json, re
SKIP_AM={'parking','bench','vending_machine','bicycle_parking','bicycle_rental','post_box','telephone','toilets','shelter','waste_basket','waste_disposal','recycling','drinking_water','fountain','clock','parking_entrance','motorcycle_parking','car_sharing','atm','taxi','smoking_area','loading_dock','parking_space','charging_station','grit_bin','fire_hydrant','public_bookcase','water_point','bus_station','ticket_validator','give_box','letter_box','lounger','dog_toilet','table','sanitary_dump_station','photo_booth','car_rental','luggage_locker','street_lamp','compressed_air','emergency_phone','grave_yard','check_in','money_transfer','payment_terminal','kneipp_water_cure','hunting_stand','animal_training','baby_hatch','post_depot','food_sharing'}
def xy(e):
    lat=e.get('lat') or e['center']['lat']; lon=e.get('lon') or e['center']['lon']
    return (lon-133.91968)*91545,(34.66551-lat)*110540
def load(p=os.path.join(SFD,'poi.json')):
    out=[]
    for e in json.load(open(p))['elements']:
        t=e.get('tags',{}); nm=t.get('name') or t.get('brand')
        if not nm: continue
        x,z=xy(e)
        if not inreg(x,z): continue
        cat=None
        for k in ('shop','amenity','office','craft','healthcare','tourism','leisure'):
            if k in t: cat=(k,t[k]); break
        if not cat and t.get('building') and re.search(r'(ビル|ビルディング|会館|センター|プラザ|タワー|ホール|BLDG|Bldg|ビル[0-9０-９]*号館)$', nm): cat=('building','name')
        if not cat: continue
        if cat[0]=='amenity' and cat[1] in SKIP_AM: continue
        if cat[0]=='tourism' and cat[1] not in('hotel','hostel','guest_house','museum','gallery','motel','apartment'): continue
        if cat[0]=='leisure' and cat[1] not in('fitness_centre','sports_centre','amusement_arcade','adult_gaming_centre','bowling_alley','dance','sauna','escape_game','indoor_play','hackerspace'): continue
        out.append(dict(id=e['type'][0]+str(e['id']),name=nm,x=x,z=z,cat=cat,tags=t,way=e['type']!='node'))
    return out
if __name__=='__main__':
    import collections
    P=load(); print(len(P))
    c=collections.Counter(p['cat'] for p in P)
    for k,v in c.most_common(): print(v,k)
