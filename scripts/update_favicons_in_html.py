import os
import re

icon_block = """  <link rel="icon" type="image/x-icon" href="/favicon.ico?v=2">
  <link rel="shortcut icon" href="/favicon.ico?v=2">
  <link rel="icon" type="image/png" sizes="48x48" href="/assets/icon_48.png?v=2">
  <link rel="icon" type="image/png" sizes="96x96" href="/assets/icon_96.png?v=2">
  <link rel="icon" type="image/png" sizes="144x144" href="/assets/icon_144.png?v=2">
  <link rel="icon" type="image/png" sizes="192x192" href="/assets/icon_192.png?v=2">
  <link rel="icon" type="image/png" sizes="512x512" href="/assets/icon_512.png?v=2">
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png?v=2">"""

pattern = re.compile(
    r'[ \t]*<link rel="icon"[^>]*>\s*'
    r'(?:[ \t]*<link rel="(?:shortcut icon|icon|apple-touch-icon)"[^>]*>\s*)*',
    re.MULTILINE
)

for root_folder in ['docs']:
    for root, dirs, files in os.walk(root_folder):
        for file in files:
            if file.endswith('.html'):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Replace the icon links
                new_content = pattern.sub(icon_block + '\n', content, count=1)
                if new_content != content:
                    with open(path, 'w', encoding='utf-8') as f:
                        f.write(new_content)
                    print(f"Updated icon tags in {path}")

print("All HTML icon tags updated successfully.")

