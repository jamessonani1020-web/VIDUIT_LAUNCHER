// Clean URL Static Server for VIDUIT Launcher Website
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DOCS_DIR = path.resolve(__dirname, '..', 'docs');

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=UTF-8',
  '.txt': 'text/plain; charset=UTF-8'
};

const server = http.createServer((req, res) => {
  const parts = req.url.split('?');
  const rawPath = decodeURI(parts[0]);
  const queryString = parts[1] ? '?' + parts[1] : '';

  // 1. Strict Clean URLs: Redirect any .html access to extensionless route
  if (rawPath.toLowerCase().endsWith('.html')) {
    let cleanPath = rawPath.replace(/\.html$/i, '');
    if (cleanPath.toLowerCase().endsWith('/index')) {
      cleanPath = cleanPath.slice(0, -6) || '/';
    }
    if (cleanPath === '' || cleanPath === '/index') cleanPath = '/';
    res.writeHead(301, {
      'Location': cleanPath + queryString,
      'Cache-Control': 'no-cache'
    });
    res.end();
    return;
  }

  // 2. Resolve target file
  let reqPath = rawPath === '/' || rawPath === '' ? '/index.html' : rawPath;
  let filePath = path.join(DOCS_DIR, reqPath);

  // Security: prevent path traversal
  if (!filePath.startsWith(DOCS_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  // If directory requested, check index.html
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  // Clean URLs: If extensionless route (e.g. /guide, /about, /download), check folder/index.html or .html
  if (!fs.existsSync(filePath) && !path.extname(filePath)) {
    const dirIndex = path.join(filePath, 'index.html');
    if (fs.existsSync(dirIndex)) {
      filePath = dirIndex;
    } else if (fs.existsSync(filePath + '.html')) {
      filePath = filePath + '.html';
    }
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=UTF-8' });
    res.end(`<h1>404 Not Found</h1><p>The requested route ${rawPath} does not exist.</p><a href="/">Back to Home</a>`);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache',
    'Access-Control-Allow-Origin': '*'
  });

  fs.createReadStream(filePath).pipe(res);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const nextPort = Number(PORT) + 1;
    console.log(`Port ${PORT} in use, trying ${nextPort}...`);
    server.listen(nextPort);
  } else {
    console.error(err);
  }
});

server.listen(PORT, () => {
  const actualPort = server.address().port;
  console.log(`[VIDUIT_LAUNCHER] Localhost website server running at http://localhost:${actualPort}`);
  console.log(`Clean URLs Active: Automatic 301 redirection from .html to clean routes.`);
  console.log(`Serving files from: ${DOCS_DIR}`);
});
