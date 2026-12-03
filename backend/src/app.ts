import express, { Request } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import apiRoutes from './routes';
import seoRoutes from './routes/seo.routes';
import { errorHandler } from './middleware/errorHandler';
import { UPLOADS_DIR } from './middleware/upload';
import { logger } from './utils/logger';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Sécurité HTTP headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Compression gzip/brotli
  app.use(compression());

  // CORS configuré strictement
  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          return cb(null, true);
        }
        return cb(new Error('Origine CORS non autorisée'));
      },
      credentials: true,
    })
  );

  // Capture rawBody pour la vérification HMAC des webhooks de sandbox.
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());

  // Rate limiting global & strict sur l'authentification
  if (env.NODE_ENV !== 'test') {
    app.use(
      '/api',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 400,
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Trop de requêtes. Veuillez réessayer dans quelques minutes.', code: 'RATE_LIMITED' },
      })
    );
  }

  app.use(
    '/api/auth/login',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: env.NODE_ENV === 'test' ? 200 : 15,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.',
        code: 'AUTH_RATE_LIMITED',
      },
    })
  );

  // Les réponses API contiennent des données dynamiques (dont le catalogue).
  // Évite qu'un navigateur ou un proxy ne serve une ancienne liste de produits.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  // Journalisation requêtes
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api')) {
        logger.info('HTTP request', {
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Date.now() - start,
        });
      }
    });
    next();
  });

  // Fichiers téléversés sécurisés (cache long + no-sniff)
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Routes SEO dynamiques (sitemap.xml & robots.txt)
  app.use('/', seoRoutes);

  // API REST
  app.use('/api', apiRoutes);

  // 404 JSON pour API
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API introuvable.', code: 'NOT_FOUND' });
  });

  app.use(errorHandler);

  return app;
}
