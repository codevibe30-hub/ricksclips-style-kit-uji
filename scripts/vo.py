#!/usr/bin/env python3
import json, subprocess, os, sys
ROOT = os.path.expanduser("~/workspace/ricksclips-style-kit-uji")
SENT = [
 (0,"Di musim kemarau, Ibu Wati menjual air hujan, lima ratus rupiah segayung."),
 (0,"Padahal hujan terakhir turun tiga bulan lalu, dan sumur kampung sudah kering kerontang."),
 (1,"Begini caranya. Tiap subuh, Wati membuka gentong raksasa di belakang rumahnya."),
 (1,"Airnya bening, dingin, dan tidak pernah berkurang, walau diambil seratus gayung."),
 (2,"Tetangga awalnya tertawa. Air hujan kok dijual, Ti? Itu namanya jualan langit!"),
 (2,"Tapi seminggu kemudian, antrean pembeli memanjang sampai ke ujung gang."),
 (3,"Wati sampai menyewa gerobak, dan penghasilannya naik tiga kali lipat dalam sebulan."),
 (3,"Pak RT mulai curiga. Jangan-jangan gentongmu nyambung ke danau!"),
 (4,"Malam itu Pak RT mengintip dari atas pohon mangga, membawa senter dan teropong."),
 (4,"Ternyata, talang rumah Wati menyambung ke tangki air tetangga sebelah yang bocor!"),
 (5,"Wati kaget, lalu tertawa. Selama ini dia menjual air yang bukan miliknya."),
 (5,"Besoknya, Wati mengembalikan semua uang pembeli, plus bonus segayung gratis."),
 (6,"Anehnya, malam itu hujan beneran turun, deras sekali, untuk pertama kalinya."),
 (6,"Warga menari di jalanan, dan gentong Wati penuh lagi dalam semalam."),
 (0,"Sejak hari itu Wati menjual es teh. Air hujan, katanya, biar langit yang urus."),
]
def dur(p):
    r=subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",p],capture_output=True,text=True)
    return float(r.stdout.strip())
os.makedirs(f"{ROOT}/voice",exist_ok=True)
items=[]; t=0.25
for i,(scene,text) in enumerate(SENT):
    out=f"{ROOT}/voice/s{i:02d}.wav"
    if not os.path.exists(out):
        r=subprocess.run(["python3",os.path.expanduser("~/workspace/custom-connectors/custom.speko/bin/speko_tts.py"),
          "say","--text",text,"--lang","id","--voice","Puck","--speed","1.0",
          "--instructions","Energetic Indonesian storytelling narrator, clear and expressive, natural pace.",
          "--out",out],capture_output=True,text=True,timeout=180)
        print(i,r.stdout[-400:],r.stderr[-200:])
        if not os.path.exists(out): sys.exit(f"VO gagal kalimat {i}")
    d=dur(out)
    words=text.replace("!","").replace(",","").replace(".","").replace("?","").split()
    weights=[len(w)+1.5 for w in words]; tot=sum(weights); wt=t; wlist=[]
    for w,ww in zip(words,weights):
        wd=d*ww/tot; wlist.append({"w":w,"s":round(wt,3),"e":round(wt+wd,3)}); wt+=wd
    items.append({"i":i,"scene":scene,"text":text,"start":round(t,3),"dur":round(d,3),"words":wlist})
    t+=d+0.12
    print(i,scene,round(d,2),text)
total=t+0.5
json.dump({"sentences":items,"total":round(total,3),"frames":int(total*30)},open(f"{ROOT}/timing.json","w"),ensure_ascii=False,indent=1)
json.dump([w for s in items for w in s["words"]],open(f"{ROOT}/words.json","w"),ensure_ascii=False)
print("TOTAL",round(total,2),"frames",int(total*30),"words",sum(len(s['words']) for s in items))
