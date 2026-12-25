import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve static assets from root with clean caching defaults
app.use(
  express.static(__dirname, {
    index: 'index.html',
    extensions: ['html'],
    etag: true,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Service-Worker-Allowed', '/');
      } else if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

// Support /fibble/ subdirectory preview paths matching GitHub Pages setup
app.use(
  '/fibble',
  express.static(__dirname, {
    index: 'index.html',
    extensions: ['html'],
    etag: true,
  })
);

// Health endpoint for platform checks
app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Block direct browsing of server/meta files
app.use((req, res, next) => {
  if (req.path.startsWith('/pages/') && !req.path.includes('.')) {
    return res.redirect(`${req.path}.html`);
  }
  next();
});

// Fallback to dashboard for unmatched HTML navigation requests
app.get('*', (req, res) => {
  if (req.accepts('html')) {
    return res.sendFile(path.join(__dirname, 'pages', 'dashboard.html'));
  }
  return res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, HOST, () => {
  console.log(`Fibbl server listening on http://${HOST}:${PORT}`);
});
