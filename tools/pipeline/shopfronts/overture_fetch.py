"""Overture Maps Places の範囲だけを読む（認証なしの https。環境の AWS 鍵は使わない）-> $SFW/places.json"""
import os, duckdb, urllib.request, re
SFD=os.environ.get('SFW','/tmp/sf'); REL=os.environ.get('OVT_REL','2026-11-18.0')
B='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
x=urllib.request.urlopen(B+'?list-type=2&prefix=release/'+REL+'/theme=places/type=place/').read().decode()
urls=[B+k for k in re.findall(r'<Key>([^<]*parquet)</Key>',x)]
con=duckdb.connect(); con.execute("INSTALL httpfs; LOAD httpfs;")
lst="["+",".join("'"+u+"'" for u in urls)+"]"
con.execute(f"""COPY (SELECT id, names.primary AS name, taxonomy, basic_category, confidence, bbox.xmin lon, bbox.ymin lat, addresses, brand, operating_status
FROM read_parquet({lst}) WHERE bbox.xmin BETWEEN 133.882 AND 133.953 AND bbox.ymin BETWEEN 34.638 AND 34.6935) TO '{os.path.join(SFD,'places.json')}' (FORMAT JSON, ARRAY true)""")
