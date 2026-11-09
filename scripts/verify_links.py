import os
import re

docs_dir = r'c:\Users\james\OneDrive\Documents\Desktop\MC_LAUNCHER_CRACKED\docs'
found = []
for root, dirs, files in os.walk(docs_dir):
    for f in files:
        if f.endswith('.html'):
            p = os.path.join(root, f)
            with open(p, 'r', encoding='utf-8') as fh:
                txt = fh.read()
                matches = re.findall(r'href=["\'][^"\']*\.html["\']', txt)
                if matches:
                    found.append((os.path.relpath(p, docs_dir), matches))

print('Total files with .html hrefs:', len(found))
for item in found:
    print(item)

