import { Router } from 'express';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

router.get('/robots.txt', (_req, res) => {
  const baseUrl = env.APP_URL.replace(/\/$/, '');
  const content = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /aurie',
    'Disallow: /aurie/*',
    'Disallow: /api/admin/*',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
  ].join('\n');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(content);
});

router.get(
  '/sitemap.xml',
  asyncHandler(async (_req, res) => {
    const baseUrl = env.APP_URL.replace(/\/$/, '');
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
    });

    const staticUrls = [
      { loc: '/', priority: '1.0', changefreq: 'daily' },
      { loc: '/boutique', priority: '0.9', changefreq: 'daily' },
      { loc: '/a-propos', priority: '0.7', changefreq: 'monthly' },
      { loc: '/contact', priority: '0.7', changefreq: 'monthly' },
      { loc: '/faq', priority: '0.7', changefreq: 'monthly' },
      { loc: '/suivi', priority: '0.6', changefreq: 'monthly' },
      { loc: '/livraison-retours', priority: '0.5', changefreq: 'monthly' },
      { loc: '/cgv', priority: '0.4', changefreq: 'yearly' },
      { loc: '/confidentialite', priority: '0.4', changefreq: 'yearly' },
    ];

    const urlEntries = [
      ...staticUrls.map(
        (u) => `  <url>
    <loc>${baseUrl}${u.loc}</loc>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
      ),
      ...products.map(
        (p) => `  <url>
    <loc>${baseUrl}/produit/${p.slug}</loc>
    <lastmod>${new Date(p.updatedAt).toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`
      ),
    ].join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  })
);

export default router;
