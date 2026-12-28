"""wz（車体から求めた交わる所）を traffic.json へ: python3 wzput.py ND 書き出し先の頭（_0〜_3.json）"""
import json,sys
D,H=sys.argv[1:3]; W=[]; bad=0
for k in range(4): J=json.load(open(f'{H}_{k}.json')); W+=J['wz']; bad+=len(J['bad'])
T=json.load(open(D+'/traffic.json')); T['wz']=sorted(T.get('wz',[])+W); json.dump(T,open(D+'/traffic.json','w'),ensure_ascii=False,separators=(',',':')); print('当たりうる組',bad,'書いた数',len(W))
