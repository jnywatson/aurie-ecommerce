import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_URL: z.string().url().default('http://localhost:5173'),
  API_URL: z.string().url().default('http://localhost:4000'),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:5175'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL est requis'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET doit contenir au moins 16 caractères'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  ADMIN_INITIAL_EMAIL: z.string().email().optional(),
  ADMIN_INITIAL_PASSWORD: z.string().optional(),
  // Paiement unique : FeexPay Bénin
  PAYMENT_MODE: z.enum(['sandbox', 'live']).default('sandbox'),
  PAYMENT_DEFAULT_PROVIDER: z.string().default('feexpay'),
  FEEXPAY_API_KEY: z.string().optional().default(''),
  FEEXPAY_SHOP_ID: z.string().optional().default(''),
  FEEXPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  FEEXPAY_ENV: z.enum(['sandbox', 'live']).default('sandbox'),
  SANDBOX_WEBHOOK_SECRET: z.string().default('aurie-sandbox-webhook-secret-local'),
  // Resend — alerte silencieuse vers email personnel derrière le bouton WhatsApp
  RESEND_API_KEY: z.string().optional().default(''),
  RESEND_FROM_EMAIL: z.string().default('AURIE Alertes <onboarding@resend.dev>'),
  PERSONAL_ALERT_EMAIL: z.string().email().default('contact@aurie.site'),
  UPLOAD_MAX_SIZE_MB: z.coerce.number().positive().default(5),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Configuration d’environnement invalide:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

if (
  parsed.data.NODE_ENV === 'production' &&
  (parsed.data.JWT_SECRET.includes('change-me') || parsed.data.JWT_SECRET.length < 32)
) {
  throw new Error('JWT_SECRET sécurisé (>= 32 caractères) requis en production');
}

export const env = parsed.data;
