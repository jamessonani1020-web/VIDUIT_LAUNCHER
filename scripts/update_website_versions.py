import os
import re

docs_dir = os.path.abspath('docs')

replacements = [
    ('VIDUIT_LAUNCHER_v1.0.0_Setup.exe', 'VIDUIT_LAUNCHER_v1.1.0_Setup.exe'),
    ('VIDUIT_LAUUUUNCHER-v1.0.0-Windows-x64.zip', 'VIDUIT_LAUNCHER-v1.1.0-Windows-x64.zip'),
    ('VIDUIT_LAUNCHER-v1.0.0-Windows-x64.zip', 'VIDUIT_LAUNCHER-v1.1.0-Windows-x64.zip'),
    ('/releases/tag/v1.0.0', '/releases/tag/v1.1.0'),
    ('/releases/download/v1.0.0/', '/releases/download/v1.1.0/'),
    ('Release Notes v1.0.0', 'Release Notes v1.1.0'),
    ('<span class="brand-badge">v1.0.0</span>', '<span class="brand-badge">v1.1.0</span>'),
    ('PC Launcher v1.0.0 Live', 'PC Launcher v1.1.0 Live'),
]

for root, dirs, files in os.walk(docs_dir):
    for file in files:
        if file.endswith('.html'):
            filepath = os.path.join(root, file)
            with open(filepath, 'r', encoding='utf-8') as f:
                content = f.read()
            new_content = content
            for old, new in replacements:
                new_content = new_content.replace(old, new)
            if new_content != content:
                with open(filepath, 'w', encoding='utf-8') as f:
                    f.write(new_content)
                print(f"Updated {os.path.relpath(filepath, docs_dir)}")

print("Website HTML version strings updated successfully.")

