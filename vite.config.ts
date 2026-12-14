import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

function getLatestSrcMtime(dir: string): number {
  let latest = 0;
  if (!fs.existsSync(dir)) return latest;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      latest = Math.max(latest, getLatestSrcMtime(full));
    } else {
      latest = Math.max(latest, fs.statSync(full).mtimeMs);
    }
  }
  return latest;
}

async function generateOfflineHtml(baseDir: string, distDir: string): Promise<string> {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) {
    throw new Error('dist/assets not found');
  }

  // 1. Read compiled Tailwind + Fontsource CSS and inline Cyrillic + Latin woff2 fonts
  const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
  let rawCss = cssFiles
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
    .join('\n');

  // Keep only cyrillic & latin @font-face blocks and inline their .woff2 files as data URIs
  rawCss = rawCss.replace(/@font-face\s*\{[\s\S]*?\}/g, (block) => {
    const woff2Match = block.match(/url\(([^)]+\.woff2)\)/);
    if (!woff2Match) return '';
    const assetUrl = woff2Match[1].replace(/['"]/g, '');
    const fileName = path.basename(assetUrl);
    if (!/-(cyrillic|latin)-\d+-normal/.test(fileName)) {
      return '';
    }
    const fontPath = path.join(assetsDir, fileName);
    if (!fs.existsSync(fontPath)) return '';
    const b64 = fs.readFileSync(fontPath).toString('base64');
    return block.replace(
      /src:\s*[^;]+;/,
      `src: url(data:font/woff2;base64,${b64}) format('woff2');`
    );
  });

  const safeCss = rawCss.replace(/<\/(style)/gi, '<\\/$1');

  // 2. Bundle app + Three.js + React into a standalone IIFE (works cleanly on file:// in iPad Safari)
  const esbuild = await import('esbuild');
  const result = await esbuild.build({
    entryPoints: [path.join(baseDir, 'src/main.tsx')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020', 'safari14'],
    write: false,
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    alias: {
      '@': baseDir,
    },
    plugins: [
      {
        name: 'ignore-css-in-iife',
        setup(buildApi) {
          buildApi.onLoad({filter: /\.css$/}, () => ({
            contents: '',
            loader: 'js',
          }));
        },
      },
    ],
  });

  const rawJs = result.outputFiles?.[0]?.text || '';
  const safeJs = rawJs.replace(/<\/(script)/gi, '<\\/$1');

  const html = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>АрхиПлан — 2D и 3D планировщик комнат</title>
    <style data-archplan-styles>${safeCss}</style>
  </head>
  <body class="bg-[#F6F7F9] text-[#111827] antialiased selection:bg-[#2563EB]/15 selection:text-[#1D4ED8]">
    <div id="root"></div>
    <script id="archplan-embedded-plan" type="application/json">null</script>
    <script data-archplan-bundle>${safeJs}</script>
  </body>
</html>
`;

  const outPath = path.join(distDir, 'archplan-offline.html');
  fs.writeFileSync(outPath, html, 'utf8');
  return html;
}

export default defineConfig(({command, isPreview}) => {
  let isBuildingOffline = false;
  let pendingOfflineBuild: Promise<string> | null = null;

  return {
    base: command === 'build' || isPreview ? '/archiplan/' : '/',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'build-offline-singlefile-html',
        apply: 'build',
        async closeBundle(error?: Error): Promise<void> {
          if (error || isBuildingOffline) return;
          const distDir = path.resolve(rootDir, 'dist');
          if (!fs.existsSync(distDir)) return;
          isBuildingOffline = true;
          try {
            await generateOfflineHtml(rootDir, distDir);
          } finally {
            isBuildingOffline = false;
          }
        },
      },
      {
        name: 'serve-offline-singlefile-html-dev',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/archplan-offline.html', async (_req, res, next) => {
            try {
              const distDir = path.resolve(rootDir, 'dist');
              const outPath = path.join(distDir, 'archplan-offline.html');
              const srcMtime = Math.max(
                getLatestSrcMtime(path.resolve(rootDir, 'src')),
                fs.existsSync(path.resolve(rootDir, 'index.html'))
                  ? fs.statSync(path.resolve(rootDir, 'index.html')).mtimeMs
                  : 0
              );
              const outMtime = fs.existsSync(outPath)
                ? fs.statSync(outPath).mtimeMs
                : 0;

              let html: string;
              if (outMtime > srcMtime && fs.existsSync(outPath)) {
                html = fs.readFileSync(outPath, 'utf8');
              } else {
                if (!pendingOfflineBuild) {
                  pendingOfflineBuild = (async () => {
                    const {build: viteBuild} = await import('vite');
                    await viteBuild({
                      configFile: path.resolve(rootDir, 'vite.config.ts'),
                      logLevel: 'silent',
                    });
                    if (fs.existsSync(outPath)) {
                      return fs.readFileSync(outPath, 'utf8');
                    }
                    return await generateOfflineHtml(rootDir, distDir);
                  })().finally(() => {
                    pendingOfflineBuild = null;
                  });
                }
                html = await pendingOfflineBuild;
              }

              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(html);
            } catch (err) {
              next(err);
            }
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
