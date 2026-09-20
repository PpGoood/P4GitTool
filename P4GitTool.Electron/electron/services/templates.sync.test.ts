import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { setConfigPath } from './config';
import { syncConfig, ensureTemplates, readTemplate } from './templates';

function makeRoot(): { root: string; repo: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p4git-sync-'));
  const repo = path.join(root, 'ProjectX_dev_git');
  fs.mkdirSync(repo, { recursive: true });
  const cfgPath = path.join(root, 'p4git.yaml');
  setConfigPath(cfgPath);
  fs.writeFileSync(cfgPath, [
    'p4_port: ssl:server:1666',
    'p4_user: test',
    `workspaces_dir: ${root.replace(/\\/g, '/')}`,
    'streams:',
    '  - name: dev',
    '    client: test_client',
    '    root: /tmp/p4-root',
  ].join('\n'), 'utf8');
  return { root, repo };
}

function seedTrackedTemplates(root: string, repo: string) {
  ensureTemplates(root);
  for (const kind of ['gitignore', 'gitattributes'] as const) {
    const target = kind === 'gitignore' ? '.gitignore' : '.gitattributes';
    fs.writeFileSync(path.join(repo, target), readTemplate(root, kind).trimEnd() + '\n', 'utf8');
  }
  fs.mkdirSync(path.join(root, '.p4git-templates', 'skills'), { recursive: true });
  fs.writeFileSync(path.join(root, '.p4git-templates', 'skills', 'probe.md'), [
    '---',
    'name: probe',
    'description: probe skill',
    '---',
    '',
    'probe body',
  ].join('\n'), 'utf8');
}

afterEach(() => {
  delete process.env.P4GIT_ENABLE_CODEX;
});

describe('unified agent config sync', () => {
  it('self-heals an existing gitignore template with .agents/ when Codex is enabled', () => {
    process.env.P4GIT_ENABLE_CODEX = '1';
    const { root } = makeRoot();
    const templatesDir = path.join(root, '.p4git-templates');
    fs.mkdirSync(templatesDir, { recursive: true });
    fs.writeFileSync(path.join(templatesDir, 'gitignore.tmpl'), '# Codex\n.codex/\nAGENTS.md\n', 'utf8');
    try {
      ensureTemplates(root);
      expect(readTemplate(root, 'gitignore')).toContain('.agents/');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('with Codex enabled writes both Claude and project-level Codex outputs', async () => {
    process.env.P4GIT_ENABLE_CODEX = '1';
    const { root, repo } = makeRoot();
    seedTrackedTemplates(root, repo);
    const results = await syncConfig(root, 'dev');
    try {
      expect(results[0]?.ok).toBe(true);
      expect(fs.existsSync(path.join(repo, 'CLAUDE.md'))).toBe(true);
      expect(fs.existsSync(path.join(repo, 'AGENTS.md'))).toBe(true);
      expect(fs.existsSync(path.join(repo, '.mcp.json'))).toBe(true);
      expect(fs.existsSync(path.join(repo, '.codex', 'config.toml'))).toBe(true);
      expect(fs.existsSync(path.join(repo, '.claude', 'skills', 'probe.md'))).toBe(true);
      expect(fs.existsSync(path.join(repo, '.agents', 'skills', 'probe', 'SKILL.md'))).toBe(true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('with Codex disabled skips AGENTS.md, .codex and .agents outputs', async () => {
    delete process.env.P4GIT_ENABLE_CODEX;
    const { root, repo } = makeRoot();
    seedTrackedTemplates(root, repo);
    const results = await syncConfig(root, 'dev');
    try {
      expect(results[0]?.ok).toBe(true);
      expect(fs.existsSync(path.join(repo, 'CLAUDE.md'))).toBe(true);
      expect(fs.existsSync(path.join(repo, 'AGENTS.md'))).toBe(false);
      expect(fs.existsSync(path.join(repo, '.codex', 'config.toml'))).toBe(false);
      expect(fs.existsSync(path.join(repo, '.agents'))).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
