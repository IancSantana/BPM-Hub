import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.static(path.join(__dirname, 'src')));
  app.use('/src', express.static(path.join(__dirname, 'src')));
  app.use('/config', express.static(path.join(__dirname, 'config')));

  app.get('/data/addons-manifest.json', (_req, res) => {
    res.sendFile(path.join(__dirname, 'config', 'addons-manifest.json'));
  });

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (path.extname(req.path)) {
      return res.status(404).send('Not found');
    }
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  return app;
}

export function startServer(port = Number(process.env.PORT) || 3000, host = '0.0.0.0') {
  const app = createApp();
  return app.listen(port, host, () => {
    if (process.env.BPM_SERVER_QUIET !== '1') {
      console.log(`BPM server running on http://${host}:${port}`);
    }
  });
}

if (process.env.BPM_SERVER_NO_AUTOSTART !== '1') {
  startServer();
}
