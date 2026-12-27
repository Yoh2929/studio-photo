from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(viewport={'width':3000,'height':4000})
    g.goto('file:///home/claude/rue/rue2.svg'); g.wait_for_timeout(1500); g.screenshot(path='rue2.png'); b.close()
im=Image.open('rue2.png').convert('RGB'); im.save('Plouescat jour de marche.jpg',quality=93,dpi=(254,254)); im.resize((1125,1500),1).save('prev2.jpg')
