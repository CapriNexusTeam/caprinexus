import * as path from 'node:path';
import * as fs from 'node:fs';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BUILD_TIMESTAMP = Date.now();
const BUILD_ID = `BUILD-${BUILD_TIMESTAMP}`;
const BUILD_TIME = new Date().toISOString();

// Garante que public/version.json e dist/version.json estejam sempre sincronizados com o BUILD_ID da compilação atual
try {
  const publicDir = path.resolve(__dirname, 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }
  const versionFile = path.resolve(publicDir, 'version.json');
  fs.writeFileSync(versionFile, JSON.stringify({
    version: '2026.09.28',
    buildId: BUILD_ID,
    buildTime: BUILD_TIME,
    description: 'Nova versão oficial do sistema CAPRI NEXUS publicada no servidor.'
  }, null, 2), 'utf-8');
} catch (e) {
  console.warn('[vite.config.ts] Falha ao atualizar public/version.json:', e);
}

function talosVersionPlugin(): Plugin {
  return {
    name: 'talos-version-plugin',
    generateBundle() {
      const versionPayload = JSON.stringify({
        version: '2026.09.28',
        buildId: BUILD_ID,
        buildTime: BUILD_TIME,
        description: 'Atualização oficial do sistema CAPRI NEXUS publicada no servidor.'
      }, null, 2);

      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: versionPayload
      });

      // Mantém CACHE_VERSION de public/sw.js e dist/sw.js sincronizado com o BUILD_ID do deploy
      try {
        const swPublicPath = path.resolve(__dirname, 'public', 'sw.js');
        if (fs.existsSync(swPublicPath)) {
          const swContent = fs.readFileSync(swPublicPath, 'utf-8');
          const updatedSw = swContent.replace(
            /const CACHE_VERSION = ['"][^'"]+['"];/,
            `const CACHE_VERSION = '${BUILD_ID}';`
          );
          if (updatedSw !== swContent) {
            fs.writeFileSync(swPublicPath, updatedSw, 'utf-8');
          }
        }
      } catch (swErr) {
        console.warn('[vite.config.ts] Aviso ao sincronizar CACHE_VERSION em sw.js:', swErr);
      }
    },
    configureServer(server) {
      // Carrega variáveis de .env.local e api/.env.local em desenvolvimento caso não estejam em process.env
      for (const envFileName of ['.env.local', path.join('api', '.env.local')]) {
        try {
          const envPath = path.resolve(__dirname, envFileName);
          if (fs.existsSync(envPath)) {
            const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || trimmed.startsWith('#')) continue;
              const eqIdx = trimmed.indexOf('=');
              if (eqIdx <= 0) continue;
              const k = trimmed.slice(0, eqIdx).trim();
              let v = trimmed.slice(eqIdx + 1).trim();
              if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
                v = v.slice(1, -1);
              }
              if (!process.env[k]) process.env[k] = v;
            }
          }
        } catch (_) { }
      }

      const readRequestBody = (req: any): Promise<any> =>
        new Promise(resolve => {
          if (req.method === 'GET' || req.method === 'HEAD' || req.readableEnded) {
            resolve(req.body ?? {});
            return;
          }
          let bodyData = '';
          req.on('data', (chunk: Buffer | string) => {
            bodyData += chunk;
          });
          req.on('end', () => {
            try {
              resolve(bodyData ? JSON.parse(bodyData) : {});
            } catch {
              resolve(bodyData);
            }
          });
          req.on('error', () => resolve({}));
        });

      const dispatchApiModule = async (req: any, res: any, next: any, modulePath: string) => {
        try {
          const parsedBody = await readRequestBody(req);
          const mod = await server.ssrLoadModule(modulePath);
          const handler = mod.default;
          const urlObj = new URL(req.url!, 'http://localhost:3000');
          const query: Record<string, string> = {};
          urlObj.searchParams.forEach((v, k) => { query[k] = v; });
          const mockReq = {
            ...req,
            method: req.method,
            headers: req.headers,
            query,
            body: parsedBody
          };
          const mockRes = {
            statusCode: 200,
            setHeader(name: string, value: string) {
              res.setHeader(name, value);
              return this;
            },
            status(code: number) {
              this.statusCode = code;
              res.statusCode = code;
              return this;
            },
            json(data: any) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(data));
              return this;
            },
            end(data?: any) {
              res.end(data);
              return this;
            }
          };
          await handler(mockReq, mockRes);
        } catch (handlerErr) {
          console.warn(`[vite.config.ts ${modulePath}] Falha ao despachar requisição local:`, handlerErr);
          if (!res.writableEnded) next();
        }
      };

      // Mock/handler local para as serverless functions /api/* em ambiente de desenvolvimento Vite
      server.middlewares.use(async (req, res, next) => {
        const cleanPath = (req.url || '').split('?')[0];
        if (cleanPath === '/api/user-access') {
          await dispatchApiModule(req, res, next, '/api/user-access.ts');
          return;
        }
        if (cleanPath === '/api/users') {
          await dispatchApiModule(req, res, next, '/api/users.ts');
          return;
        }
        if (cleanPath === '/api/despesas-viagem') {
          await dispatchApiModule(req, res, next, '/api/despesas-viagem.ts');
          return;
        }
        if (cleanPath === '/api/compras-base') {
          await dispatchApiModule(req, res, next, '/api/compras-base.ts');
          return;
        }
        if (cleanPath === '/api/compras-workflow') {
          await dispatchApiModule(req, res, next, '/api/compras-workflow.ts');
          return;
        }
        if (req.url && (req.url === '/api/ocr' || req.url.startsWith('/api/ocr?'))) {
          try {
            const { default: ocrHandler } = await server.ssrLoadModule('/api/ocr.ts');
            let bodyData = '';
            req.on('data', (chunk: Buffer | string) => {
              bodyData += chunk;
            });
            req.on('end', async () => {
              let parsedBody: any = {};
              try {
                parsedBody = bodyData ? JSON.parse(bodyData) : {};
              } catch {
                parsedBody = bodyData;
              }
              const mockReq = {
                ...req,
                method: req.method,
                headers: req.headers,
                body: parsedBody
              };
              const mockRes = {
                statusCode: 200,
                setHeader(name: string, value: string) {
                  res.setHeader(name, value);
                  return this;
                },
                status(code: number) {
                  this.statusCode = code;
                  res.statusCode = code;
                  return this;
                },
                json(data: any) {
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify(data));
                  return this;
                },
                end(data?: any) {
                  res.end(data);
                  return this;
                }
              };
              await ocrHandler(mockReq, mockRes);
            });
            return;
          } catch (handlerErr) {
            console.warn('[vite.config.ts /api/ocr] Falha ao despachar requisição local:', handlerErr);
            next();
            return;
          }
        }

        // Handler local para a serverless function /api/rdv em ambiente de desenvolvimento Vite
        if (req.url && (req.url === '/api/rdv' || req.url.startsWith('/api/rdv?'))) {
          try {
            const { default: rdvHandler } = await server.ssrLoadModule('/api/rdv.ts');
            let bodyData = '';
            req.on('data', (chunk: Buffer | string) => {
              bodyData += chunk;
            });
            req.on('end', async () => {
              let parsedBody: any = {};
              try {
                parsedBody = bodyData ? JSON.parse(bodyData) : {};
              } catch {
                parsedBody = bodyData;
              }
              const urlObj = new URL(req.url!, 'http://localhost:3000');
              const query: Record<string, string> = {};
              urlObj.searchParams.forEach((v, k) => { query[k] = v; });
              const mockReq = {
                ...req,
                method: req.method,
                headers: req.headers,
                query,
                body: parsedBody
              };
              const mockRes = {
                statusCode: 200,
                setHeader(name: string, value: string) {
                  res.setHeader(name, value);
                  return this;
                },
                status(code: number) {
                  this.statusCode = code;
                  res.statusCode = code;
                  return this;
                },
                json(data: any) {
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify(data));
                  return this;
                },
                end(data?: any) {
                  res.end(data);
                  return this;
                }
              };
              await rdvHandler(mockReq, mockRes);
            });
            return;
          } catch (handlerErr) {
            console.warn('[vite.config.ts /api/rdv] Falha ao despachar requisição local:', handlerErr);
            next();
            return;
          }
        }

        // Handler local para a serverless function /api/turso em ambiente de desenvolvimento Vite
        if (req.url && (req.url === '/api/turso' || req.url.startsWith('/api/turso?'))) {
          try {
            const { default: tursoHandler } = await server.ssrLoadModule('/api/turso.ts');
            let bodyData = '';
            req.on('data', (chunk: Buffer | string) => {
              bodyData += chunk;
            });
            req.on('end', async () => {
              let parsedBody: any = {};
              try {
                parsedBody = bodyData ? JSON.parse(bodyData) : {};
              } catch {
                parsedBody = bodyData;
              }
              const mockReq = {
                ...req,
                method: req.method,
                headers: req.headers,
                body: parsedBody
              };
              const mockRes = {
                statusCode: 200,
                setHeader(name: string, value: string) {
                  res.setHeader(name, value);
                  return this;
                },
                status(code: number) {
                  this.statusCode = code;
                  res.statusCode = code;
                  return this;
                },
                json(data: any) {
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify(data));
                  return this;
                },
                end(data?: any) {
                  res.end(data);
                  return this;
                }
              };
              await tursoHandler(mockReq, mockRes);
            });
            return;
          } catch (handlerErr) {
            console.warn('[vite.config.ts /api/turso] Falha ao despachar requisição local:', handlerErr);
            next();
            return;
          }
        }

        if (req.url && req.url.startsWith('/version.json')) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.end(JSON.stringify({
            version: '2026.09.28',
            buildId: BUILD_ID,
            buildTime: BUILD_TIME,
            description: 'Ambiente de desenvolvimento local CAPRI NEXUS'
          }));
          return;
        }
        next();
      });
    }
  };
}

export default defineConfig({
  root: __dirname,
  server: {
    port: 3000,
    host: '0.0.0.0',
    watch: {
      ignored: [
        '**/.849C9593*',
        '**/.849C9593*/**',
        '**/backups/**',
        '**/scratch/**',
      ],
    },
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      }
    }
  },
  define: {
    __TALOS_BUILD_ID__: JSON.stringify(BUILD_ID),
    __TALOS_BUILD_TIME__: JSON.stringify(BUILD_TIME),
  },
  plugins: [
    react(),
    talosVersionPlugin()
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  },
  build: {
    chunkSizeWarningLimit: 1600,
    outDir: path.resolve(__dirname, 'dist'),
    sourcemap: false,
    emptyOutDir: false,
  }
});