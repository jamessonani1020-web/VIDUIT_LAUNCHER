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

# 2. Write src/index.js (Cloudflare Worker fetch handler with clean URL redirection)
os.makedirs(os.path.join(cf_dir, 'src'), exist_ok=True)
worker_js = """export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Strict Clean URLs: 301 Redirect any .html access to extensionless route
    if (url.pathname.endsWith('.html') || url.pathname.endsWith('.htm')) {
      let clean = url.pathname.replace(/\\/index\\.html?$/i, '/').replace(/\\.html?$/i, '');
      if (clean === '') clean = '/';
      url.pathname = clean;
      return Response.redirect(url.toString(), 301);
    }

    // 2. Clean URL internal resolution for Cloudflare static assets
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
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/css/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/js/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
"""
with open(os.path.join(public_dir, '_headers'), 'w', encoding='utf-8') as f:
    f.write(headers_content)

# 4. Add _redirects for Cloudflare Pages native 301 redirect
redirects_content = """/*.html /:splat 301
/index.html / 301
"""
with open(os.path.join(public_dir, '_redirects'), 'w', encoding='utf-8') as f:
    f.write(redirects_content)

# 5. Create Desktop Zip for Direct Drag & Drop into Cloudflare Pages
desktop_zip = r'c:\Users\james\OneDrive\Documents\Desktop\cloudflare_pages_upload.zip'
with zipfile.ZipFile(desktop_zip, 'w', zipfile.ZIP_DEFLATED) as zipf:
    for root, dirs, files in os.walk(public_dir):
        for file in files:
            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, public_dir)
            zipf.write(full_path, rel_path)

print(f"Created Cloudflare Pages upload zip at: {desktop_zip} ({os.path.getsize(desktop_zip) // 1024} KB)")

# 6. Create full worker bundle zip
worker_zip = os.path.join(root_dir, 'cloudflare_worker_project.zip')
with zipfile.ZipFile(worker_zip, 'w', zipfile.ZIP_DEFLATED) as zipf:
    for root, dirs, files in os.walk(cf_dir):
        for file in files:
            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, root_dir)
            zipf.write(full_path, rel_path)

print(f"Created Cloudflare Worker project zip at: {worker_zip} ({os.path.getsize(worker_zip) // 1024} KB)")
