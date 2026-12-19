"""Składa nagrania i zrzuty w pliki WebP. Użycie: python zloz.py <folder roboczy> <folder docelowy>"""
import glob, json, os, sys
from PIL import Image

src, dst = sys.argv[1:3]
os.makedirs(dst, exist_ok=True)
for path in glob.glob(os.path.join(src, 'lista*.json')):
    for item in json.load(open(path, encoding='utf-8')):
        name, out = item['name'], os.path.join(dst, item['name'] + '.webp')
        if item.get('still'):
            Image.open(os.path.join(src, name + '.png')).convert('RGB').save(out, quality=88, method=6)
        else:
            frames, times = [], []
            for file, ms in item['frames']:
                im = Image.open(os.path.join(src, file)).convert('RGB').resize((960, 600), Image.LANCZOS)
                if frames and im.tobytes() == frames[-1].tobytes(): times[-1] += ms
                else: frames.append(im); times.append(ms)
            frames[0].save(out, save_all=True, append_images=frames[1:], duration=times, loop=0, quality=72, method=4)
        print(name, os.path.getsize(out) // 1024, 'kB')
