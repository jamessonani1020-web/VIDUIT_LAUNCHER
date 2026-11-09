export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Strict Clean URLs: 301 Redirect any .html access to extensionless route
    if (url.pathname.endsWith('.html') || url.pathname.endsWith('.htm')) {
      let clean = url.pathname.replace(/\/index\.html?$/i, '/').replace(/\.html?$/i, '');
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
