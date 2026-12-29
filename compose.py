"""Original instrumental alt-rock demo. No imported songs or melodic reference."""
import struct, random
from pathlib import Path
R=random.Random(20261229)
PPQ=480; BPM=116; bars=32
def vlq(n):
    out=[n&127]; n>>=7
    while n: out.append(128|(n&127));n>>=7
    return bytes(out[::-1])
def meta(t,data): return bytes([255,t])+vlq(len(data))+data
def track(name,ch=None,program=None,volume=100,pan=64):
    e=[(0,0,meta(3,name.encode()))]
    if ch is not None:
        if program is not None: e.append((0,1,bytes([0xc0+ch,program])))
        for k,v in [(7,volume),(10,pan)]: e.append((0,2,bytes([0xb0+ch,k,v])))
    return e
def note(e,ch,n,b,d,v):
    t=round(b*PPQ); u=max(t+1,round((b+d)*PPQ))
    e += [(t,4,bytes([0x90+ch,n,max(1,min(127,v))])),(u,1,bytes([0x80+ch,n,0]))]
def pack(e):
    last=0; data=b''
    e.sort(key=lambda x:(x[0],x[1]))
    for t,_,v in e: data+=vlq(t-last)+v;last=t
    data+=vlq(max(0,bars*4*PPQ-last))+meta(47,b'')
    return b'MTrk'+struct.pack('>I',len(data))+data
con=track('NEON CIRCUIT / Original Demo')
con.extend([(0,0,meta(81,round(60_000_000/BPM).to_bytes(3,'big'))),(0,0,meta(88,bytes([4,2,24,8]))),(0,0,meta(89,bytes([1,1])))])
for b,name in [(0,'INTRO'),(4,'VERSE'),(12,'CHORUS'),(20,'BRIDGE / SOLO'),(28,'FINALE')]: con.append((b*4*PPQ,1,meta(6,name.encode())))
g=track('Distortion Guitar',0,30,104,40);bass=track('Electric Bass',1,33,112,68);keys=track('Rock Organ',2,18,82,92);voc=track('Lead Vocal',3,53,112,64);dr=track('Drums',9,None,110,64)
# E minor based, with Cmaj7, G and D changes; bridge explores Am, B7.
intro=[40,43,48,45]
verse=[40,40,48,43,45,48,50,47]
chorus=[48,43,40,50,48,43,45,47]
bridge=[45,40,48,47,45,50,43,47]
roots=intro+verse+chorus+bridge+[48,50,47,40]
lead_patterns=[
 [(0,76,.75),(1,79,.4),(1.5,81,.35),(2,83,1.0),(3.5,79,.42)],
 [(0,74,1.0),(1.5,71,.45),(2,76,.9),(3,74,.9)],
 [(0,71,.5),(0.75,76,.45),(1.5,78,.45),(2.25,79,.7),(3.25,83,.6)],
 [(0,81,.8),(1,79,.4),(1.5,78,.4),(2,76,1.7)],
]
vocal_verse=[
 [(0,64,.8),(1,67,.65),(1.75,69,.55),(2.5,71,1.15)],
 [(0,71,.65),(0.75,69,.55),(1.5,67,.85),(2.5,64,1.2)],
 [(0,67,.75),(1,71,.65),(1.75,74,.6),(2.5,72,1.2)],
 [(0,71,.65),(1,69,.65),(1.75,67,.55),(2.5,66,1.25)],
]
vocal_chorus=[
 [(0,76,.85),(1,79,.65),(1.75,76,.55),(2.5,74,1.2)],
 [(0,74,.75),(1,71,.65),(1.75,74,.55),(2.5,76,1.25)],
 [(0,79,.85),(1,78,.6),(1.75,76,.6),(2.5,74,1.15)],
 [(0,72,.7),(0.75,74,.65),(1.5,76,.95),(2.75,79,1.05)],
]
vocal_bridge=[
 [(0,69,.9),(1.25,72,.8),(2.25,76,1.4)],
 [(0,74,.85),(1.25,71,.85),(2.25,67,1.4)],
]
for i,r in enumerate(roots):
    o=i*4; b=r-12; chorus_flag=12<=i<20 or i>=28; solo=20<=i<28
    if i<4: hits=[(0,.68),(1.5,.23),(2,.55),(3,.36),(3.5,.32)]
    elif solo: hits=[(0,.72),(1,.28),(2.5,.35)]
    elif chorus_flag: hits=[(0,.82),(1,.34),(1.5,.35),(2,.82),(3,.36),(3.5,.35)]
    else: hits=[(0,.32),(.5,.18),(1.25,.2),(2,.5),(3,.19),(3.5,.27)]
    for j,(t,d) in enumerate(hits):
        for k,p in enumerate([r,r+7,r+12] if (j==0 or chorus_flag) else [r,r+7]):
            note(g,0,p,o+t+k*.012,d, (104 if chorus_flag else 89)+R.randint(-5,5))
    if solo or chorus_flag:
        for t,p,d in lead_patterns[(i+int(solo))%4]:
            if i==31 and t>1: continue
            note(g,0,p,o+t,d,94+R.randint(-7,7))
    for j,t in enumerate([0,.5,1,1.5,2,2.75,3.25,3.5]):
        p=b+(7 if j==3 else 12 if j==5 else 0)
        note(bass,1,p,o+t,.34 if j!=0 else .43,97+R.randint(-6,5))
    third=4 if r%12 in (0,7,2,11) else 3
    chord=[r+24,r+24+third,r+31]
    if i>=2:
        for j,t in enumerate([0,2] if not chorus_flag else [0,1.5,2.5]):
            for p in chord: note(keys,2,p,o+t,1.3 if not chorus_flag else .76,66+R.randint(-5,5))
    if 4<=i<12:
        for t,p,d in vocal_verse[(i-4)%len(vocal_verse)]:
            note(voc,3,p,o+t,d,96+R.randint(-5,5))
    elif chorus_flag:
        for t,p,d in vocal_chorus[(i-12)%len(vocal_chorus)]:
            if i==31 and t>1.5: continue
            note(voc,3,p,o+t,d,106+R.randint(-5,5))
    elif 20<=i<24:
        for t,p,d in vocal_bridge[(i-20)%len(vocal_bridge)]:
            note(voc,3,p,o+t,d,92+R.randint(-4,4))
    for h in range(8):
        p=46 if h==7 and i%2 else 42
        note(dr,9,p,o+h*.5,.105,69+(13 if h%2==0 else 0)+R.randint(-6,6))
    for t in [0,1.5,2,2.75] if chorus_flag else [0,1.5,2.5]:
        note(dr,9,36,o+t,.13,112+R.randint(-5,2))
    for t in [1,3]: note(dr,9,38,o+t,.16,116+R.randint(-4,3))
    if i in (0,4,12,20,28,31): note(dr,9,49,o,.5,117)
    if i%4==3 and i!=31:
        for t,p in [(3.25,45),(3.5,47),(3.75,50)]: note(dr,9,p,o+t,.12,95)
# sustained final chord
for p in (40,47,52,64,76): note(g,0,p,127,0.9,108)
note(bass,1,28,127,.93,112)
note(voc,3,76,126.5,1.4,108)
note(dr,9,49,127,.95,119)
out=b'MThd'+struct.pack('>IHHH',6,1,6,PPQ)+b''.join(pack(x) for x in [con,g,bass,keys,voc,dr])
Path(__file__).parent.joinpath('dist/neon-circuit.mid').write_bytes(out)
print('MIDI:',len(out),'bytes, 32 bars, 116 BPM, original 5 instruments (Korean band)')
