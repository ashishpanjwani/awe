# Notification icon from the line-art deer: the drawing filled solid, with its
# inner lines cut out, so it stays legible at 24dp. Smaller sizes get wider cuts.
import sys
from PIL import Image, ImageFilter, ImageDraw, ImageChops
def mask(src, cut):
    a=Image.open(src).convert('RGBA').getchannel('A')
    a=a.crop(a.getbbox())
    s=max(a.size); pad=int(s*0.05)
    lines=Image.new('L',(s+2*pad,s+2*pad),0); lines.paste(a,((s+2*pad-a.size[0])//2,(s+2*pad-a.size[1])//2))
    lines=lines.point(lambda v:255 if v>100 else 0)
    # Close small gaps in the outer outline so the fill doesn't leak in.
    closed=lines.filter(ImageFilter.MaxFilter(9))
    f=closed.copy(); ImageDraw.floodfill(f,(0,0),128)
    solid=f.point(lambda v:0 if v==128 else 255).filter(ImageFilter.MinFilter(9))
    solid=ImageChops.lighter(solid,lines)
    inner=solid.filter(ImageFilter.MinFilter(71))            # clear of the thick outer outline
    cuts=ImageChops.multiply(lines.filter(ImageFilter.MaxFilter(cut)) if cut else lines, inner)
    return ImageChops.subtract(solid,cuts)
def icon(src,size,cut):
    return mask(src,cut).resize((size,size),Image.LANCZOS)
if __name__=='__main__':
    # Run from awe-app/: python3 icon_source/make_notification_icon.py
    R='android/app/src/main/res'
    # Smaller icons get wider cuts, so the face still reads after shrinking.
    for d,z,c in (('mdpi',24,17),('hdpi',36,15),('xhdpi',48,13),('xxhdpi',72,9),('xxxhdpi',96,5)):
        out=Image.new('RGBA',(z,z),(255,255,255,0)); out.putalpha(icon('icon_source/notification_deer_lines.png',z,c))
        out.save(f'{R}/drawable-{d}/ic_notification.png',optimize=True)
