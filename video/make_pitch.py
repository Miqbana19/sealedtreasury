from PIL import Image, ImageDraw, ImageFont
import os, subprocess
W,H=1280,720
def font(s):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf","/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        if os.path.exists(p): return ImageFont.truetype(p,s)
    return ImageFont.load_default()
slides=[
 ("SealedTreasury","Community treasury. Sealed amounts.","BNB Privacy Hackathon - Zama track"),
 ("The problem","Public treasuries expose every giver.","Small givers shamed. Large givers targeted."),
 ("The fix","Amounts stay encrypted with Zama FHE.","The contract adds ciphertexts. It never sees numbers."),
 ("Treasurer view","Total only. No breakdown.","Who gave how much stays sealed forever."),
 ("Auditor access","Temporary, total-only, one-time code.","Accountability without exposure. No fund movement."),
 ("Verified 10/10","Public hides amounts. Wrong role denied.","Auditor code cannot be reused."),
]
os.makedirs("video",exist_ok=True)
for i,(t,a,b) in enumerate(slides):
    im=Image.new("RGB",(W,H),(11,18,32)); d=ImageDraw.Draw(im)
    d.rectangle([0,0,W,14],fill=(45,212,191))
    d.text((80,180),t,font=font(72),fill=(45,212,191))
    d.text((80,300),a,font=font(40),fill=(230,237,243))
    d.text((80,370),b,font=font(34),fill=(148,163,184))
    d.text((80,640),f"SealedTreasury  {i+1}/6",font=font(26),fill=(100,116,139))
    im.save(f"video/slide{i}.png")
# logo
im=Image.new("RGB",(1024,1024),(11,18,32)); d=ImageDraw.Draw(im)
d.rounded_rectangle([212,180,812,760],60,fill=(17,26,46),outline=(45,212,191),width=14)
d.ellipse([412,330,612,530],fill=(13,148,136))
d.rectangle([482,420,542,500],fill=(11,18,32)); d.ellipse([482,400,542,460],fill=(11,18,32))
d.text((512,830),"SealedTreasury",font=font(72),fill=(230,237,243),anchor="mm")
d.text((512,910),"SEALED AMOUNTS",font=font(40),fill=(45,212,191),anchor="mm")
im.save("logo.png"); im.save("public/logo.png")
with open("video/list.txt","w") as f:
    for i in range(6): f.write(f"file 'slide{i}.png'\nduration 4.5\n")
    f.write("file 'slide5.png'\n")
subprocess.run(["ffmpeg","-y","-f","concat","-safe","0","-i","video/list.txt","-vf","fps=30,format=yuv420p","-c:v","libx264","video/sealedtreasury-pitch.mp4"],check=True,capture_output=True)
print("video+logo ok")
