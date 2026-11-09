import os
import re

docs_dir = r'c:\Users\james\OneDrive\Documents\Desktop\MC_LAUNCHER_CRACKED\docs'

old_brand = re.compile(
    r'<a href="/" class="brand-link"(?P<style>[^>]*)>\s*'
    r'<img src="/assets/viduit_launcher_logo\.png"[^>]*>\s*'
    r'<div class="brand-text-lockup">\s*'
    r'<span class="brand-title-main">VIDUIT</span>\s*'
    r'<span class="brand-title-sub">LAUNCHER</span>\s*'
    r'</div>',
    re.MULTILINE
)

def brand_repl(m):
    style = m.group('style') or ''
    return f'''<a href="/" class="brand-link"{style}>
          <div class="brand-emblem-tile">
            <img src="/assets/viduit_launcher_logo.png" alt="VIDUIT Launcher Logo" class="brand-logo" width="24" height="18" loading="lazy" decoding="async">
          </div>
          <div class="brand-text-lockup">
            <span class="brand-title-main">VIDUIT</span>
            <span class="brand-title-sub">LAUNCHER</span>
          </div>'''

html_files = []
for root, dirs, files in os.walk(docs_dir):
    for f in files:
        if f.endswith('.html'):
            html_files.append(os.path.join(root, f))

for path in html_files:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    new_content = old_brand.sub(brand_repl, content)

    # Clean og:url
    new_content = re.sub(
        r'<meta property="og:url" content="https://viduit\.in/([^.]+)\.html">',
        r'<meta property="og:url" content="https://viduit.in/\1">',
        new_content
    )

    # Footer logo size
    new_content = re.sub(
        r'class="footer-company-logo"\s+width="100"\s+height="18"',
        r'class="footer-company-logo" width="90" height="16"',
        new_content
    )

    if new_content != content:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print('Updated:', os.path.relpath(path, docs_dir))
    else:
        print('No change:', os.path.relpath(path, docs_dir))

