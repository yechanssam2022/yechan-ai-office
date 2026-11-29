"""AI 비서실 앱 아이콘 생성 (Pillow)"""
from PIL import Image, ImageDraw

S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# 배경 (둥근 사각형 + 따뜻한 그라데이션)
bg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
bgd = ImageDraw.Draw(bg)
for y in range(S):
    t = y / S
    r = int(252 - t * 14)
    g = int(243 - t * 22)
    b = int(230 - t * 30)
    bgd.line([(0, y), (S, y)], fill=(r, g, b, 255))
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=255)
img.paste(bg, (0, 0), mask)

# 바닥
d.rounded_rectangle([110, 690, 914, 860], radius=40, fill=(226, 193, 156, 255))
d.rounded_rectangle([110, 690, 914, 716], radius=16, fill=(211, 174, 133, 255))

# 창문
d.rounded_rectangle([250, 150, 520, 400], radius=28, fill=(178, 214, 234, 255))
d.rounded_rectangle([250, 150, 520, 400], radius=28, outline=(255, 250, 240, 255), width=18)
d.line([(385, 158), (385, 392)], fill=(255, 250, 240, 255), width=14)
d.line([(258, 275), (512, 275)], fill=(255, 250, 240, 255), width=14)
d.ellipse([300, 185, 360, 245], fill=(255, 246, 214, 255))

# 책상
d.rounded_rectangle([160, 560, 700, 610], radius=16, fill=(201, 141, 90, 255))
d.rectangle([205, 610, 235, 700], fill=(150, 104, 66, 255))
d.rectangle([625, 610, 655, 700], fill=(150, 104, 66, 255))

# 모니터
d.rounded_rectangle([205, 400, 400, 540], radius=22, fill=(68, 54, 44, 255))
d.rounded_rectangle([220, 414, 385, 522], radius=12, fill=(122, 168, 160, 255))
d.rounded_rectangle([245, 436, 330, 448], radius=6, fill=(255, 250, 243, 210))
d.rounded_rectangle([245, 462, 355, 472], radius=5, fill=(255, 250, 243, 160))
d.rounded_rectangle([245, 486, 320, 496], radius=5, fill=(255, 250, 243, 160))

# 비서 캐릭터
d.ellipse([470, 400, 620, 550], fill=(255, 225, 201, 255))          # 얼굴
d.ellipse([470, 386, 620, 480], fill=(74, 53, 41, 255))             # 머리카락
d.rounded_rectangle([462, 530, 632, 690], radius=60, fill=(224, 138, 91, 255))
d.ellipse([505, 450, 535, 480], fill=(59, 47, 42, 255))
d.ellipse([558, 450, 588, 480], fill=(59, 47, 42, 255))
d.ellipse([492, 490, 524, 512], fill=(243, 164, 143, 255))
d.ellipse([568, 490, 600, 512], fill=(243, 164, 143, 255))
d.arc([520, 495, 575, 535], 20, 160, fill=(201, 112, 92, 255), width=9)

# 화분
d.rounded_rectangle([720, 590, 820, 690], radius=18, fill=(201, 123, 94, 255))
d.ellipse([745, 470, 795, 540], fill=(121, 173, 109, 255))
d.ellipse([760, 430, 810, 500], fill=(95, 147, 86, 255))
d.ellipse([720, 470, 770, 530], fill=(95, 147, 86, 255))
d.rectangle([766, 520, 774, 596], fill=(108, 138, 82, 255))

# 반짝이
for cx, cy, r in [(190, 330, 12), (880, 260, 14), (850, 380, 9)]:
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 217, 138, 220))

for size, name in [(512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")]:
    out = img.resize((size, size), Image.LANCZOS)
    out.save("yechan-ai-office/icons/" + name, "PNG")

# maskable (여백 있는 버전)
maskable = Image.new("RGBA", (S, S), (247, 237, 224, 255))
inner = img.resize((int(S * 0.78), int(S * 0.78)), Image.LANCZOS)
maskable.paste(inner, ((S - inner.width) // 2, (S - inner.height) // 2), inner)
maskable.resize((512, 512), Image.LANCZOS).save("yechan-ai-office/icons/icon-maskable-512.png", "PNG")
print("icons written")
