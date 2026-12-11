import { handleHighscore, memoryStore } from '../src/game/lib/highscoreHandler.js';

/**
 * `vite` and `vite preview` answer /api/highscore from memory, so the game's
 * world best works locally without Netlify. Restarting the server resets it.
 */
export const highscoreDevServer = () => {
  const store = memoryStore();
  const middleware = async (req, res, next) => {
    if (!req.url?.startsWith('/api/highscore')) return next();
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks);
    const response = await handleHighscore(new Request(`http://localhost${req.url}`, { method: req.method, body }), store);
    res.statusCode = response.status;
    response.headers.forEach((value, name) => res.setHeader(name, value));
    res.end(await response.text());
  };
  return {
    name: 'highscore-dev-server',
    // Block bodies: a hook that returns a function is run after Vite's own middleware.
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
};
