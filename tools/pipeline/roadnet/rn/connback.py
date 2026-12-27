"""指した線を公開中の形（端が動いていれば元の道すじ）へ戻す: python3 connback.py 公開中のND ND 番号... （番号は走行の中の番号 = 車線の本数 + 線の番号）"""
import sys,json; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,lnio; from trackpath import track
O,D=sys.argv[1:3]; A=ln.load(O); B=ln.load(D); n=len(B["lanes"]); new={}
for k in map(int,sys.argv[3:]):
    i=k-n; b=B["conns"][i]; new["conns",i]=track(A["lanes"][b["a"]]["p"],A["conns"][i]["p"],A["lanes"][b["b"]]["p"],b["p"][0],b["p"][-1])
J=json.load(open(D+"/traffic.json")); J.pop("wz",None); lnio.save(D,J,new); print("戻した線",len(new))
