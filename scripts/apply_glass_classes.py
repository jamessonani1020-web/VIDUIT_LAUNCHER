import os
import re

docs_dir = r'c:\Users\james\OneDrive\Documents\Desktop\MC_LAUNCHER_CRACKED\docs'

html_files = []
for root, dirs, files in os.walk(docs_dir):
    for f in files:
        if f.endswith('.html'):
            html_files.append(os.path.join(root, f))

for path in html_files:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    # 1. In download.html: replace requirement boxes with glass-subcard
    new_content = content.replace(
        'style="background: var(--bg-subtle); padding: 18px; border-radius: var(--radius-md); border: 1px solid var(--border-light);"',
        'class="glass-subcard"'
    )

    # 2. In index.html: replace mini-stat boxes with glass-subcard
    new_content = new_content.replace(
        'style="background: var(--bg-subtle); padding: 12px 18px; border-radius: var(--radius-md); border: 1px solid var(--border-light);"',
        'class="glass-subcard" style="padding: 12px 18px;"'
    )

    # 3. In about.html: replace attribution banner with glass-card
    new_content = new_content.replace(
        'style="margin-top: 40px; background: var(--bg-subtle); border: 1px solid var(--border-light); border-radius: var(--radius-xl); padding: 32px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 20px;"',
        'class="glass-card" style="margin-top: 40px; padding: 32px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 20px;"'
    )

    # 4. In guide.html: replace step number circle with step-number-bubble
    new_content = re.sub(
        r'<span style="background: var\(--navy-dark\); color: #ffffff; font-weight: 800; font-size: 0\.9rem; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center;">(\d+)</span>',
        r'<span class="step-number-bubble">\1</span>',
        new_content
    )

    # 5. In index.html: replace CTA dark box with cta-glass-card
    new_content = re.sub(
        r'<div style="background: linear-gradient\(135deg, #0f172a 0%, #1e293b 100%\); border-radius: var\(--radius-xl\); padding: 48px; color: #ffffff; display: flex; align-items: center; justify-content: space-between; gap: 32px; flex-wrap: wrap; box-shadow: var\(--shadow-xl\);">',
        r'<div class="cta-glass-card">',
        new_content
    )

    if new_content != content:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print('Applied glass classes to:', os.path.relpath(path, docs_dir))
    else:
        print('No change in:', os.path.relpath(path, docs_dir))

