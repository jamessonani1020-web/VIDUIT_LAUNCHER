import glob
import re

for f in glob.glob('docs/*.html'):
    with open(f, 'r', encoding='utf-8') as fh:
        c = fh.read()
    for m in re.finditer(r'style="[^"]*background:[^"]*"', c):
        print(f, m.group(0)[:90])

