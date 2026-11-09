export default {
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
