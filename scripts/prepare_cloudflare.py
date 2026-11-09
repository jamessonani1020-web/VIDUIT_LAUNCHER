import os
import shutil
import zipfile

root_dir = os.path.abspath('.')
docs_dir = os.path.join(root_dir, 'docs')
cf_dir = os.path.join(root_dir, 'cloudflare_worker')
public_dir = os.path.join(cf_dir, 'public')

if os.path.exists(cf_dir):
    shutil.rmtree(cf_dir)
os.makedirs(public_dir, exist_ok=True)

# Copy all docs files to public_dir
for item in os.listdir(docs_dir):
    s = os.path.join(docs_dir, item)
    d = os.path.join(public_dir, item)
    if os.path.isdir(s):
        shutil.copytree(s, d)
    else:
        shutil.copy2(s, d)

# 1. Write wrangler.toml
wrangler_toml = """name = "viduit-launcher-website"
main = "src/index.js"
compatibility_date = "2024-04-05"

[assets]
directory = "./public"
binding = "ASSETS"
"""

with open(os.path.join(cf_dir, 'wrangler.toml'), 'w', encoding='utf-8') as f:
    f.write(wrangler_toml)

# 2. Write src/index.js (Cloudflare Worker fetch handler)
os.makedirs(os.path.join(cf_dir, 'src'), exist_ok=True)
worker_js = """export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Clean URL routing: /about -> /about.html, etc.
    const cleanRoutes = ['/about', '/download', '/features', '/guide'];
    if (cleanRoutes.includes(url.pathname)) {
      url.pathname = url.pathname + '.html';
      return env.ASSETS.fetch(new Request(url.toString(), request));
    }

    return env.ASSETS.fetch(request);
  }
};
"""
with open(os.path.join(cf_dir, 'src', 'index.js'), 'w', encoding='utf-8') as f:
    f.write(worker_js)

# 3. Add _headers for caching & modern security
headers_content = """/*
  X-Frame-Options: SAMEORIGIN
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable
"""
with open(os.path.join(public_dir, '_headers'), 'w', encoding='utf-8') as f:
    f.write(headers_content)

# 4. Create cloudflare_pages_upload.zip (containing all static web files for 1-click Drag & Drop in Cloudflare Dashboard)
zip_pages_path = os.path.join(root_dir, 'cloudflare_pages_upload.zip')
if os.path.exists(zip_pages_path):
    os.remove(zip_pages_path)

with zipfile.ZipFile(zip_pages_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
    for root, dirs, files in os.walk(public_dir):
        for file in files:
            file_path = os.path.join(root, file)
            arcname = os.path.relpath(file_path, public_dir)
            zipf.write(file_path, arcname)

size_mb = os.path.getsize(zip_pages_path) / (1024 * 1024)
print(f"SUCCESS: Created cloudflare_pages_upload.zip ({size_mb:.2f} MB)")

# 5. Create cloudflare_worker_project.zip (entire worker CLI project with wrangler.toml)
zip_worker_path = os.path.join(root_dir, 'cloudflare_worker_project.zip')
if os.path.exists(zip_worker_path):
    os.remove(zip_worker_path)

with zipfile.ZipFile(zip_worker_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
    for root, dirs, files in os.walk(cf_dir):
        for file in files:
            file_path = os.path.join(root, file)
            arcname = os.path.relpath(file_path, cf_dir)
            zipf.write(file_path, arcname)

size_w_mb = os.path.getsize(zip_worker_path) / (1024 * 1024)
print(f"SUCCESS: Created cloudflare_worker_project.zip ({size_w_mb:.2f} MB)")

