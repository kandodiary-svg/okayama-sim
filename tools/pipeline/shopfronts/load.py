import os
SFD=os.environ.get('SFW','/tmp/sf'); REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import numpy as np, base64
def load(p=os.path.join(SFD,'bexp.txt')):
    s=open(p).read().strip().split('|')
    if s[0].startswith('i32:'):  # v144: 半径5km は int16×10（±3276m）に入らないので int32×10
        a=np.frombuffer(base64.b64decode(s[0][4:]),np.int32).astype(np.float32).reshape(-1,3,3)/10
    else:
        a=np.frombuffer(base64.b64decode(s[0]),np.int16).astype(np.float32).reshape(-1,3,3)/10
    ids=np.frombuffer(base64.b64decode(s[1]),np.int32)
    return a,ids
