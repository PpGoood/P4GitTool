import { Router } from 'express';
import { loadConfig, saveConfig } from '../services/config';
import { isCodexEnabled } from '../services/features';

type ConfigChangedHandler = () => Promise<void> | void;

export function createConfigRouter(onChanged?: ConfigChangedHandler): Router {
  const router = Router();

  router.get('/config', (_req, res) => {
    res.json(loadConfig());
  });

  // Feature flags read by the renderer on startup (Codex is test-build only).
  router.get('/features', (_req, res) => {
    res.json({ codex: isCodexEnabled() });
  });

  router.post('/config', async (req, res) => {
    try {
      saveConfig(req.body);
      if (onChanged) await onChanged();
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  return router;
}
