#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "outputs" / "store-campaign-recommendation-v2"
SLIDES = ROOT / "outputs" / "winelio-presentation-grand-public-v3"
LOGO = ROOT / "logo" / "png" / "winelio-logo-on-dark.png"
APPLE = (1320, 2868)
GOOGLE = (1080, 1920)
ORANGE = "#FF6B35"
AMBER = "#F7931E"
DARK = "#20272A"
CREAM = "#FFF7F1"


def font(size, bold=False):
    path = Path("/System/Library/Fonts/Avenir Next.ttc")
    return ImageFont.truetype(str(path), size, index=0 if bold else 7)


def cover(image, size, focus_x=0.5, focus_y=0.5):
    image = image.convert("RGB")
    scale = max(size[0] / image.width, size[1] / image.height)
    image = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
    left = round((image.width - size[0]) * focus_x)
    top = round((image.height - size[1]) * focus_y)
    return image.crop((left, top, left + size[0], top + size[1]))


def gradient_overlay(size, top_alpha=210, bottom_alpha=245):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    px = layer.load()
    for y in range(size[1]):
        t = y / max(1, size[1] - 1)
        a = round(top_alpha * (1 - t) + bottom_alpha * t)
        for x in range(size[0]):
            px[x, y] = (19, 26, 29, a)
    return layer


def wrap(draw, text, face, max_width):
    lines, current = [], ""
    for word in text.split():
        candidate = word if not current else current + " " + word
        if draw.textbbox((0, 0), candidate, font=face)[2] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return "\n".join(lines)


def add_logo(canvas, width):
    logo = Image.open(LOGO).convert("RGBA")
    logo.thumbnail((width, width // 3), Image.Resampling.LANCZOS)
    canvas.alpha_composite(logo, ((canvas.width - logo.width) // 2, round(canvas.height * 0.045)))


def add_top_copy(canvas, eyebrow, title, subtitle, compact=False):
    draw = ImageDraw.Draw(canvas)
    w, h = canvas.size
    pad = round(w * 0.075)
    y = round(h * (0.13 if compact else 0.145))
    draw.text((pad, y), eyebrow.upper(), font=font(round(w * 0.033), True), fill=ORANGE)
    y += round(w * 0.075)
    title_face = font(round(w * (0.078 if compact else 0.084)), True)
    title = wrap(draw, title, title_face, w - pad * 2)
    draw.multiline_text((pad, y), title, font=title_face, fill="white", spacing=round(w * 0.016))
    box = draw.multiline_textbbox((pad, y), title, font=title_face, spacing=round(w * 0.016))
    y = box[3] + round(w * 0.045)
    draw.rounded_rectangle((pad, y, pad + round(w * 0.16), y + round(w * 0.012)), radius=8, fill=ORANGE)
    y += round(w * 0.055)
    sub_face = font(round(w * 0.038))
    subtitle = wrap(draw, subtitle, sub_face, w - pad * 2)
    draw.multiline_text((pad, y), subtitle, font=sub_face, fill="#E9ECEE", spacing=round(w * 0.014))
    return y


def footer(canvas, text="Recommandez. Connectez. Gagnez."):
    draw = ImageDraw.Draw(canvas)
    w, h = canvas.size
    face = font(round(w * 0.032), True)
    box = draw.textbbox((0, 0), text, font=face)
    draw.text(((w - (box[2] - box[0])) / 2, h - round(h * 0.055)), text, font=face, fill=AMBER)


def save_both(name, builder):
    for platform, size in (("apple-iphone-6.9-1320x2868", APPLE), ("google-play-1080x1920", GOOGLE)):
        image = builder(size).convert("RGB")
        target = OUT / platform / name
        target.parent.mkdir(parents=True, exist_ok=True)
        image.save(target, "PNG", optimize=True)


def poster_photo(size, source, eyebrow, title, subtitle, focus_x=0.5, focus_y=0.5, lower_alpha=235):
    base = cover(Image.open(source), size, focus_x, focus_y).convert("RGBA")
    base = Image.alpha_composite(base, gradient_overlay(size, 150, lower_alpha))
    add_logo(base, round(size[0] * 0.27))
    add_top_copy(base, eyebrow, title, subtitle, compact=size[1] < 2200)
    footer(base)
    return base


def poster_flow(size):
    w, h = size
    base = Image.new("RGBA", size, DARK)
    glow = Image.new("RGBA", size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-w * .45, h * .5, w * .65, h * 1.03), fill=(255, 107, 53, 64))
    gd.ellipse((w * .45, h * .22, w * 1.22, h * .76), fill=(247, 147, 30, 48))
    glow = glow.filter(ImageFilter.GaussianBlur(round(w * .12)))
    base = Image.alpha_composite(base, glow)
    add_logo(base, round(w * .27))
    add_top_copy(base, "Un parcours concret", "Un conseil devient une affaire suivie.", "Winelio organise la mise en relation et rend chaque étape visible.", compact=h < 2200)
    draw = ImageDraw.Draw(base)
    cards_y = round(h * (0.50 if h > 2200 else 0.53))
    gap = round(w * .035)
    margin = round(w * .07)
    card_w = (w - margin * 2 - gap * 2) // 3
    labels = [("01", "RECOMMANDER", "Créer la rencontre"), ("02", "SUIVRE", "Voir l'avancement"), ("03", "PARTAGER", "Reconnaître la valeur")]
    for i, (num, label, desc) in enumerate(labels):
        x = margin + i * (card_w + gap)
        draw.rounded_rectangle((x, cards_y, x + card_w, cards_y + round(h * .22)), radius=round(w * .025), fill="#30383B", outline=(255, 255, 255, 70), width=2)
        draw.ellipse((x + round(card_w*.31), cards_y + round(card_w*.12), x + round(card_w*.69), cards_y + round(card_w*.50)), fill=ORANGE if i < 2 else AMBER)
        nf = font(round(w*.033), True)
        nb = draw.textbbox((0,0), num, font=nf)
        draw.text((x + card_w/2 - (nb[2]-nb[0])/2, cards_y + round(card_w*.22)), num, font=nf, fill="white")
        lf = font(round(w*.027), True)
        lb = draw.textbbox((0,0), label, font=lf)
        draw.text((x + card_w/2 - (lb[2]-lb[0])/2, cards_y + round(h*.115)), label, font=lf, fill="white")
        df = font(round(w*.022))
        desc_wrapped = wrap(draw, desc, df, card_w-round(w*.025))
        db = draw.multiline_textbbox((0,0), desc_wrapped, font=df, align="center")
        draw.multiline_text((x + card_w/2-(db[2]-db[0])/2, cards_y + round(h*.15)), desc_wrapped, font=df, fill="#C9CED0", align="center", spacing=5)
    footer(base)
    return base


def poster_example(size):
    base = cover(Image.open(SLIDES / "slide-10.png"), size, .55, .5).convert("RGBA")
    base = Image.alpha_composite(base, Image.new("RGBA", size, (255, 247, 241, 175)))
    draw = ImageDraw.Draw(base)
    w, h = size
    logo = Image.open(ROOT / "logo" / "png" / "winelio-logo-color.png").convert("RGBA")
    logo.thumbnail((round(w*.27), round(w*.1)), Image.Resampling.LANCZOS)
    base.alpha_composite(logo, ((w-logo.width)//2, round(h*.045)))
    pad = round(w*.075)
    y = round(h*.15)
    draw.text((pad,y), "UN EXEMPLE CONCRET", font=font(round(w*.032),True), fill=ORANGE)
    y += round(w*.075)
    title_face=font(round(w*.082),True)
    title=wrap(draw,"Vous recommandez un couvreur de confiance.",title_face,w-pad*2)
    draw.multiline_text((pad,y),title,font=title_face,fill=DARK,spacing=round(w*.016))
    y=draw.multiline_textbbox((pad,y),title,font=title_face,spacing=round(w*.016))[3]+round(w*.07)
    panel=(pad,y,w-pad,y+round(h*.25))
    draw.rounded_rectangle(panel,radius=round(w*.035),fill=(255,255,255,235))
    draw.text((pad+round(w*.05),y+round(h*.035)),"L'affaire est validée",font=font(round(w*.033),True),fill="#636E72")
    value_face=font(round(w*.078),True)
    draw.text((pad+round(w*.05),y+round(h*.09)),"10 000 €",font=value_face,fill=DARK)
    arrow_y=y+round(h*.125)
    draw.rounded_rectangle((round(w*.49),arrow_y,round(w*.59),arrow_y+round(w*.014)),radius=8,fill=AMBER)
    draw.polygon([(round(w*.59),arrow_y-round(w*.018)),(round(w*.63),arrow_y+round(w*.007)),(round(w*.59),arrow_y+round(w*.032))],fill=AMBER)
    draw.text((round(w*.63),y+round(h*.09)),"600 €",font=value_face,fill=ORANGE)
    draw.text((round(w*.64),y+round(h*.175)),"pour le recommandeur",font=font(round(w*.027),True),fill=DARK)
    small="Exemple illustratif selon le plan présenté. Aucune promesse ni garantie de gain."
    draw.multiline_text((pad,y+round(h*.29)),wrap(draw,small,font(round(w*.025)),w-pad*2),font=font(round(w*.025)),fill="#52595C",spacing=8)
    draw.text((pad,h-round(h*.065)),"Une affaire réelle. Une valeur reconnue.",font=font(round(w*.033),True),fill=ORANGE)
    return base


def poster_network(size):
    w,h=size
    base=Image.new("RGBA",size,DARK)
    add_logo(base,round(w*.27))
    add_top_copy(base,"L'effet réseau","Une recommandation peut aller plus loin.","Développez un réseau de confiance sur cinq niveaux.",compact=h<2200)
    draw=ImageDraw.Draw(base)
    cx,cy=w//2,round(h*.66)
    max_r=round(min(w*.41,h*.25))
    for level in range(5,0,-1):
        r=round(max_r*level/5)
        color=(247,147,30,95+level*20)
        draw.ellipse((cx-r,cy-r,cx+r,cy+r),outline=color,width=max(2,round(w*.004)))
        for k in range(level+2):
            angle=(k/(level+2))*6.283+level*.42
            x=cx+int(r*__import__('math').cos(angle)); y=cy+int(r*__import__('math').sin(angle))
            rr=round(w*.012)
            draw.ellipse((x-rr,y-rr,x+rr,y+rr),fill=AMBER if k%2 else ORANGE)
    cr=round(w*.075)
    draw.ellipse((cx-cr,cy-cr,cx+cr,cy+cr),fill=ORANGE,outline="#FFC096",width=3)
    vf=font(round(w*.026),True); vb=draw.textbbox((0,0),"VOUS",font=vf)
    draw.text((cx-(vb[2]-vb[0])/2,cy-(vb[3]-vb[1])/2),"VOUS",font=vf,fill="white")
    note="Les commissions proviennent des affaires validées, jamais des inscriptions."
    panel_y=round(h*.84)
    draw.rounded_rectangle((round(w*.07),panel_y,round(w*.93),panel_y+round(h*.085)),radius=round(w*.025),fill="#30383B",outline=(255,255,255,65),width=2)
    nf=font(round(w*.026),True); nw=wrap(draw,note,nf,round(w*.77))
    nb=draw.multiline_textbbox((0,0),nw,font=nf,spacing=6,align="center")
    draw.multiline_text((w/2-(nb[2]-nb[0])/2,panel_y+round(h*.018)),nw,font=nf,fill="#E8EAEB",spacing=6,align="center")
    return base


def contact_sheet():
    apple=OUT/"apple-iphone-6.9-1320x2868"
    files=sorted(apple.glob("*.png"))
    sheet=Image.new("RGB",(1800,900),(16,11,32)); draw=ImageDraw.Draw(sheet)
    draw.text((55,35),"Winelio — La recommandation a de la valeur",font=font(54,True),fill="white")
    draw.text((58,105),"Campagne App Store orientée téléchargement · concept avant interface",font=font(28),fill="#CFC6D9")
    x=55
    for p in files:
        im=Image.open(p).convert("RGB"); im.thumbnail((300,650),Image.Resampling.LANCZOS)
        sheet.paste(im,(x,175)); x+=340
    sheet.save(OUT/"preview-contact-sheet.png","PNG",optimize=True)


save_both("01-vos-recommandations-ont-de-la-valeur.png", lambda s: poster_photo(s, SLIDES/"slide-2.png", "Vous le faites déjà", "Vous recommandez des pros tous les jours.", "Winelio reconnaît enfin la valeur créée par votre mise en relation.", .18, .5))
save_both("02-du-conseil-a-laffaire.png", poster_flow)
save_both("03-une-affaire-une-valeur.png", poster_example)
save_both("04-la-force-de-votre-reseau.png", poster_network)
save_both("05-activez-le-reseau-qui-existe-deja.png", lambda s: poster_photo(s, SLIDES/"slide-1.png", "Votre réseau existe déjà", "Activez-le avec Winelio.", "Recommandez les bons professionnels. Suivez les affaires. Gagnez quand elles aboutissent.", .80, .5, 238))
contact_sheet()
print("Série générée : 5 Apple + 5 Google Play + planche de contact")
