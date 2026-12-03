import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { authenticate } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';
import { logAdminAction } from '../middleware/audit';
import { hashPassword, signAuthToken, verifyPassword } from '../utils/crypto';
import { isValidBeninPhone, normalizeBeninPhone } from '../utils/phone';
import { sanitizeText } from '../utils/sanitize';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().min(2, 'Nom complet requis').max(120),
  email: z.string().email('Adresse email invalide').toLowerCase(),
  phone: z.string().min(8, 'Numéro de téléphone requis').max(25),
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .max(128),
});

const loginSchema = z.object({
  email: z.string().email('Email invalide').toLowerCase(),
  password: z.string().min(1, 'Mot de passe requis').max(128),
});

const setupAdminSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().toLowerCase(),
  password: z.string().min(10, 'Le mot de passe administrateur doit contenir au moins 10 caractères').max(128),
});

function setAuthCookies(res: import('express').Response, token: string, csrfToken: string) {
  const secure = env.COOKIE_SECURE || env.NODE_ENV === 'production';
  const sameSite: 'lax' | 'none' = secure ? 'none' : 'lax';
  res.cookie('aurie_token', token, {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  });
  res.cookie('aurie_csrf', csrfToken, {
    httpOnly: false,
    secure,
    sameSite,
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  });
}

// Vérifie si un administrateur existe déjà (pour l'initialisation sécurisée en production)
router.get(
  '/setup-status',
  asyncHandler(async (_req, res) => {
    const adminCount = await prisma.user.count({
      where: { role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN] } },
    });
    res.json({ needsAdminSetup: adminCount === 0 });
  })
);

// Initialisation unique du premier compte SUPER_ADMIN s'il n'en existe aucun
router.post(
  '/setup-admin',
  validateBody(setupAdminSchema),
  asyncHandler(async (req, res) => {
    const existingAdmin = await prisma.user.findFirst({
      where: { role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN] } },
    });
    if (existingAdmin) {
      throw new AppError(403, 'Un compte administrateur est déjà configuré.', 'ADMIN_ALREADY_EXISTS');
    }

    const passwordHash = await hashPassword(req.body.password);
    const admin = await prisma.user.create({
      data: {
        email: req.body.email,
        fullName: sanitizeText(req.body.fullName),
        passwordHash,
        role: UserRole.SUPER_ADMIN,
      },
      select: { id: true, email: true, fullName: true, role: true },
    });

    const { token, csrfToken } = signAuthToken({
      sub: admin.id,
      email: admin.email,
      role: admin.role,
    });
    setAuthCookies(res, token, csrfToken);

    res.status(201).json({
      user: admin,
      token,
      csrfToken,
    });
  })
);

// Inscription client
router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const normalizedPhone = normalizeBeninPhone(req.body.phone);
    if (!isValidBeninPhone(normalizedPhone)) {
      throw new AppError(400, 'Numéro de téléphone béninois invalide.', 'INVALID_PHONE');
    }

    const existing = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (existing) {
      throw new AppError(409, 'Un compte existe déjà avec cette adresse email.', 'EMAIL_EXISTS');
    }

    const passwordHash = await hashPassword(req.body.password);
    const cleanName = sanitizeText(req.body.fullName);

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: req.body.email,
          fullName: cleanName,
          phone: normalizedPhone,
          passwordHash,
          role: UserRole.CUSTOMER,
        },
        select: { id: true, email: true, fullName: true, phone: true, role: true },
      });

      await tx.customer.upsert({
        where: { phone: normalizedPhone },
        update: { userId: createdUser.id, email: createdUser.email, fullName: cleanName },
        create: {
          fullName: cleanName,
          phone: normalizedPhone,
          email: createdUser.email,
          userId: createdUser.id,
        },
      });

      return createdUser;
    });

    const { token, csrfToken } = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    setAuthCookies(res, token, csrfToken);

    res.status(201).json({ user, token, csrfToken });
  })
);

// Connexion (client ou administrateur)
router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (!user || !user.isActive) {
      throw new AppError(401, 'Identifiants incorrects.', 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(req.body.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'Identifiants incorrects.', 'INVALID_CREDENTIALS');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const { token, csrfToken } = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    setAuthCookies(res, token, csrfToken);

    if (user.role !== UserRole.CUSTOMER) {
      req.user = {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
      };
      await logAdminAction(req, 'ADMIN_LOGIN', 'User', user.id);
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
      },
      token,
      csrfToken,
    });
  })
);

router.post('/logout', (_req, res) => {
  const secure = env.COOKIE_SECURE || env.NODE_ENV === 'production';
  const sameSite: 'lax' | 'none' = secure ? 'none' : 'lax';
  res.clearCookie('aurie_token', { httpOnly: true, secure, sameSite, path: '/' });
  res.clearCookie('aurie_csrf', { httpOnly: false, secure, sameSite, path: '/' });
  res.json({ success: true });
});

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({
      user: req.user,
      csrfToken: req.cookies?.aurie_csrf || null,
    });
  })
);

// Historique des commandes du client connecté
router.get(
  '/my-orders',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findFirst({
      where: {
        OR: [
          { userId: req.user!.id },
          ...(req.user!.phone ? [{ phone: req.user!.phone }] : []),
        ],
      },
    });
    if (!customer) {
      return res.json({ orders: [] });
    }
    const orders = await prisma.order.findMany({
      where: { customerId: customer.id },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ orders });
  })
);

export default router;
