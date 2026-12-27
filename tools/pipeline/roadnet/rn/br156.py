"""国道2号の下り坂（橋 156、(-2690,4131) → (-2600,4101)）の床版が、地面へ下りずに 3m 上で終わっていたのを、地面まで下ろして短くする: python3 br156.py DATA"""
import sys,json; f=sys.argv[1]+"/bridges.json"; b=json.load(open(f)); B=b["b"][156]; n=len(B["p"])//3
if n==624:
    i0=575; y0=B["p"][i0*3+1]; m=i0+1
    while True:
        y=y0-.225*(m-i0); B["p"][m*3+1]=round(y,2); m+=1
        if y<1.75: break
    B["p"]=B["p"][:m*3]
    for k in("wl","wr","g","sl","sr","ol","or"): B[k]=B[k][:m]
    B["pier"]=[p for p in B["pier"] if p<i0-1]; json.dump(b,open(f,"w"),ensure_ascii=False,separators=(",",":")); print("短くした",n,"→",m)
