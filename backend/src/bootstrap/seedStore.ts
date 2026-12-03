import { DiscountType, PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

const STORE_SETTINGS_DEFAULTS = {
  brandName: 'AURIE',
  slogan: 'AURIE, les huiles naturelles auprès de vous — la pureté de la nature dans chaque goutte',
  logoUrl: '/images/aurie/logo-aurie.jpg' as string | null,
  contactEmail: 'contact@aurie.site',
  contactPhone: '+229 01 95 19 23 44',
  whatsappNumber: '2290195192344',
  address:
    'Premier carrefour dans la von en face de la mairie de Zogbo, Îlot 2005, Parcelle C, Zogbohouè',
  city: 'Cotonou',
  country: 'Bénin',
  instagramUrl: 'https://instagram.com/aurie.benin',
  facebookUrl: 'https://facebook.com/aurie.benin',
  tiktokUrl: 'https://tiktok.com/@aurie.benin',
  freeShippingThresholdFcfa: 0,
  defaultDeliveryFeeFcfa: 500,
  companyLegalName: 'AJ DM SERVICES (AURIE)',
  companyIfu: '0202214431821',
  companyRccm: 'RB/COT/24 A 106337',
  invoiceFooterNote:
    'Merci de votre confiance. AJ DM SERVICES — AURIE Huile végétale de coco 100% naturelle (IFU : 0202214431821 • RCCM : RB/COT/24 A 106337).',
  enabledPaymentMethods: {
    MTN_MOMO: true,
    MOOV_MONEY: true,
    CELTIIS_CASH: true,
    CASH_ON_DELIVERY: false,
  },
  activePaymentProvider: 'feexpay',
  announcementBar:
    'Huile de Coco AURIE 100% Naturelle • 250ml (1 300F), 500ml (2 500F), 1L (4 500F) • Livraison à partir de 500 FCFA',
  isDemoBannerVisible: false,
};

const CATEGORIES_DATA = [
  {
    name: 'Huile de Coco 1ère Pression (Vierge)',
    slug: 'huile-coco-premiere-pression',
    description: 'Huile de coco vierge extra 1ère pression à froid : pure, limpide et sans additif.',
    displayOrder: 1,
  },
  {
    name: 'Huile de Coco 2ème Pression à Froid',
    slug: 'huile-coco-deuxieme-pression',
    description:
      'Huile végétale de coco polyvalente idéale pour la cuisine saine, la peau et les cheveux.',
    displayOrder: 2,
  },
  {
    name: 'Soins Peau, Cheveux & Bien-être',
    slug: 'soins-beaute-bien-etre',
    description:
      'Rituels naturels AURIE pour la peau, les cheveux, les cuticules, talons et massages.',
    displayOrder: 3,
  },
  {
    name: 'Packs & Formats Famille',
    slug: 'packs-formats-famille',
    description: 'Packs économiques multi-formats pour toute la famille au Bénin.',
    displayOrder: 4,
  },
];

const DELIVERY_ZONES_DATA = [
  { city: 'Cotonou', district: 'Zogbo / Zogbohouè / Ménontin / Kindonou', feeFcfa: 500, estimatedDelay: '1h - 2h' },
  { city: 'Cotonou', district: 'Haie Vive / Cadjèhoun / Fidjrossè', feeFcfa: 1000, estimatedDelay: '2h - 4h' },
  { city: 'Cotonou', district: 'Akpakpa / Ganhi / Tokpa', feeFcfa: 1200, estimatedDelay: '2h - 5h' },
  { city: 'Cotonou', district: 'Gbégamey / Akogbato / Agla / Vedoko', feeFcfa: 1000, estimatedDelay: '2h - 4h' },
  { city: 'Abomey-Calavi', district: 'Godomey / Tankpè / Zopah', feeFcfa: 1200, estimatedDelay: '2h - 5h' },
  { city: 'Abomey-Calavi', district: 'Calavi Centre / Arconville / Akassato', feeFcfa: 1500, estimatedDelay: '3h - 24h' },
  { city: 'Sèmè-Podji', district: 'Ekpè / Sèmè-Kraké', feeFcfa: 2000, estimatedDelay: '4h - 24h' },
  { city: 'Porto-Novo', district: 'Centre-ville & Périphérie', feeFcfa: 2000, estimatedDelay: '24h' },
  { city: 'Ouidah', district: 'Centre-ville', feeFcfa: 2000, estimatedDelay: '24h' },
  { city: 'Parakou', district: 'Livraison Express Compagnie', feeFcfa: 3000, estimatedDelay: '24h - 48h' },
  { city: 'Bohicon / Abomey', district: 'Centre-ville', feeFcfa: 2500, estimatedDelay: '24h - 48h' },
];

function buildOfficialProducts(categories: Record<string, string>) {
  return [
    {
      name: 'Huile de Coco AURIE — 1ère Pression à Froid (Vierge)',
      slug: 'huile-de-coco-aurie-1ere-pression-vierge',
      shortDescription:
        'Pure, naturelle, pressée à froid et limpide. Sans additif ni conservateur — pour peau, cheveux, cuisine saine et massage.',
      description:
        'Notre Huile de Coco Vierge 1ère Pression à Froid AURIE est extraite avec soin de la chair fraîche de noix de coco sélectionnées au Bénin. 100% pure, limpide et sans aucun mélange, elle conserve l’intégralité de ses nutriments essentiels pour nourrir durablement la peau, fortifier les cheveux et sublimer votre cuisine saine.',
      benefits: [
        '100% pure, vierge et pressée à froid — sans additif ni conservateur',
        'Nourrit intensément la peau, répare les talons secs et prévient les vergetures',
        'Fortifie, gaine et fait briller tous les types de cheveux',
        'Résiste parfaitement à la haute température pour une cuisine saine et légère',
      ],
      usageTips:
        'Appliquez directement sur peau propre, en bain d’huile capillaire avant shampoing, en massage relaxant ou en huile de cuisson quotidienne.',
      ingredients: '100% Huile végétale de coco vierge 1ère pression à froid (Cocos Nucifera Oil).',
      categoryId: categories['huile-coco-premiere-pression'],
      images: [
        '/images/aurie/gamme-bois-lumiere.jpg',
        '/images/aurie/gamme-3-formats-studio.jpg',
        '/images/aurie/trio-reel-fenetre.jpg',
        '/images/aurie/affiche-principale.jpg',
      ],
      priceFcfa: 5000,
      compareAtPriceFcfa: 6000,
      volume: '1 L',
      sku: 'AUR-1P-1000',
      stock: 65,
      lowStockThreshold: 8,
      isFeatured: true,
      isDemo: false,
      seoTitle: 'Huile de Coco Vierge 1ère Pression à Froid 1L au Bénin | AURIE',
      seoDescription:
        'Commandez l’Huile de Coco Vierge 1ère Pression à Froid AURIE à Cotonou et partout au Bénin. 100% pure et limpide.',
      variants: [
        {
          label: '250 ml — Flacon 1ère Pression',
          volumeMl: 250,
          sku: 'AUR-1P-250V',
          priceFcfa: 1500,
          compareAtPriceFcfa: 1800,
          stock: 25,
          lowStockThreshold: 5,
          isDefault: false,
        },
        {
          label: '500 ml — Flacon 1ère Pression',
          volumeMl: 500,
          sku: 'AUR-1P-500V',
          priceFcfa: 2800,
          compareAtPriceFcfa: 3200,
          stock: 20,
          lowStockThreshold: 5,
          isDefault: false,
        },
        {
          label: '1 L — Format Famille 1ère Pression',
          volumeMl: 1000,
          sku: 'AUR-1P-1000V',
          priceFcfa: 5000,
          compareAtPriceFcfa: 6000,
          stock: 20,
          lowStockThreshold: 5,
          isDefault: true,
        },
      ],
    },
    {
      name: 'Huile Végétale de Coco AURIE — Format 250 ml',
      slug: 'huile-vegetale-de-coco-aurie-250ml',
      shortDescription:
        'Le format pratique 250 ml à 1 300 FCFA : idéal pour découvrir la pureté AURIE (peau, cheveux, ongles, cuticules et cuisine).',
      description:
        'Huile végétale de coco 100% naturelle et polyvalente en flacon pratique de 250 ml. Parfaite dans votre trousse de soin pour nourrir les cuticules et les ongles, hydrater le corps, entretenir les cheveux ou cuisiner sainement au quotidien.',
      benefits: [
        'Prix accessible : 1 300 FCFA le flacon de 250 ml',
        '100% pure, naturelle et limpide — fabriquée au Bénin',
        'Idéale pour les soins ciblés : ongles, cuticules, visage, cheveux',
        'Format nomade facile à emporter partout',
      ],
      usageTips:
        'Massez quelques gouttes chaque soir sur les cuticules, les longueurs de cheveux ou le corps après le bain.',
      ingredients: '100% Huile végétale de coco naturelle.',
      categoryId: categories['huile-coco-deuxieme-pression'],
      images: [
        '/images/aurie/flacons-250ml-reel.jpg',
        '/images/aurie/stock-reel-250ml.jpg',
        '/images/aurie/soin-cuticules-ongles.jpg',
        '/images/aurie/tarifs-officiels.jpg',
      ],
      priceFcfa: 1300,
      compareAtPriceFcfa: 1500,
      volume: '250 ml',
      sku: 'AUR-2P-250',
      stock: 50,
      lowStockThreshold: 8,
      isFeatured: true,
      isDemo: false,
      seoTitle: 'Huile de Coco AURIE 250 ml (1 300 FCFA) — Bénin',
      seoDescription:
        'Flacon 250 ml d’huile de coco 100% naturelle AURIE à 1 300 FCFA. Livraison rapide à Cotonou et partout au Bénin.',
      variants: [
        {
          label: '250 ml — Flacon Standard',
          volumeMl: 250,
          sku: 'AUR-2P-250V',
          priceFcfa: 1300,
          compareAtPriceFcfa: 1500,
          stock: 50,
          lowStockThreshold: 8,
          isDefault: true,
        },
      ],
    },
    {
      name: 'Huile Végétale de Coco AURIE — Format 500 ml',
      slug: 'huile-vegetale-de-coco-aurie-500ml',
      shortDescription:
        'Le format équilibré 500 ml à 2 500 FCFA : adopté par des centaines de familles pour la cuisine, la peau et les cheveux.',
      description:
        'Notre bestseller 500 ml ! Huile végétale de coco 100% pure et naturelle, limpide et sans additif. Appréciée autant pour une cuisine plus saine (cuisson, friture, grillades, assaisonnement) que pour hydrater la peau, réparer les talons secs et fortifier les cheveux.',
      benefits: [
        'Tarif officiel : 2 500 FCFA pour 500 ml d’huile pure',
        'Supporte la haute température sans se dénaturer en cuisine',
        'Hydrate intensément la peau et nourrit les cheveux en profondeur',
        'Convient aux massages professionnels et soins quotidiens',
      ],
      usageTips:
        'Utilisez en cuisine pour vos poêlées, fritures et grillades, ou en soin corporel & capillaire quotidien.',
      ingredients: '100% Huile végétale de coco naturelle.',
      categoryId: categories['huile-coco-deuxieme-pression'],
      images: [
        '/images/aurie/duo-500ml-reel.jpg',
        '/images/aurie/affiche-familles.jpg',
        '/images/aurie/affiche-peau-beaute.jpg',
        '/images/aurie/tarifs-officiels.jpg',
      ],
      priceFcfa: 2500,
      compareAtPriceFcfa: 3000,
      volume: '500 ml',
      sku: 'AUR-2P-500',
      stock: 45,
      lowStockThreshold: 8,
      isFeatured: true,
      isDemo: false,
      seoTitle: 'Huile de Coco AURIE 500 ml (2 500 FCFA) — Bénin',
      seoDescription:
        'Huile de coco naturelle AURIE 500 ml à 2 500 FCFA pour cuisine saine, peau et cheveux au Bénin.',
      variants: [
        {
          label: '500 ml — Format Quotidien',
          volumeMl: 500,
          sku: 'AUR-2P-500V',
          priceFcfa: 2500,
          compareAtPriceFcfa: 3000,
          stock: 45,
          lowStockThreshold: 8,
          isDefault: true,
        },
      ],
    },
    {
      name: 'Huile Végétale de Coco AURIE — 2ème Pression 1 L',
      slug: 'huile-vegetale-de-coco-aurie-1l',
      shortDescription:
        'Format économique 1 Litre à 4 500 FCFA (au lieu de 5 000 FCFA) : l’excellence naturelle pour toute la famille et la cuisine.',
      description:
        'Le grand format 1 L d’huile végétale de coco 2ème pression à froid AURIE : un goût délicat et léger, une haute résistance à la chaleur pour toutes vos cuissons et fritures, et une réserve généreuse pour les soins du corps, des cheveux et des massages.',
      benefits: [
        'Format famille 1 L à 4 500 FCFA (économie directe par rapport aux petits formats)',
        'Résiste parfaitement à la chaleur : fritures, sauces, grillades',
        '100% naturelle, pure et limpide — sans mélange',
        'Parfaite également pour les instituts, massages et rituels bien-être',
      ],
      usageTips:
        'À conserver à l’abri de la chaleur directe et de la lumière. Idéale pour un usage culinaire et cosmétique quotidien.',
      ingredients: '100% Huile végétale de coco 2ème pression à froid.',
      categoryId: categories['huile-coco-deuxieme-pression'],
      images: [
        '/images/aurie/bouteilles-1l-reel.jpg',
        '/images/aurie/gamme-studio-vert.jpg',
        '/images/aurie/affiche-cooking.jpg',
        '/images/aurie/affiche-excellence-cuisine.jpg',
      ],
      priceFcfa: 4500,
      compareAtPriceFcfa: 5000,
      volume: '1 L',
      sku: 'AUR-2P-1000',
      stock: 40,
      lowStockThreshold: 6,
      isFeatured: true,
      isDemo: false,
      seoTitle: 'Huile de Coco AURIE 1 L (4 500 FCFA) — Cuisine & Beauté Bénin',
      seoDescription:
        'Commandez l’huile de coco pure AURIE 1 Litre à 4 500 FCFA à Cotonou et partout au Bénin.',
      variants: [
        {
          label: '1 L — Format Famille',
          volumeMl: 1000,
          sku: 'AUR-2P-1000V',
          priceFcfa: 4500,
          compareAtPriceFcfa: 5000,
          stock: 40,
          lowStockThreshold: 6,
          isDefault: true,
        },
        {
          label: 'Lot de 2 × 1 L (2 Litres)',
          volumeMl: 2000,
          sku: 'AUR-2P-2000V',
          priceFcfa: 8500,
          compareAtPriceFcfa: 9000,
          stock: 15,
          lowStockThreshold: 3,
          isDefault: false,
        },
      ],
    },
    {
      name: 'Pack Trio Famille AURIE (250 ml + 500 ml + 1 L)',
      slug: 'pack-trio-famille-aurie',
      shortDescription:
        'Les 3 formats emblématiques AURIE réunis (1,75 L au total) : un flacon pour la salle de bain, un pour le sac et 1 L pour la cuisine !',
      description:
        'Profitez de toute la gamme AURIE dans un pack avantageux réunissant les trois formats officiels : 250 ml (soins ciblés & voyage), 500 ml (soins peau & cheveux) et 1 L (cuisine saine & famille).',
      benefits: [
        '3 formats complémentaires : 250 ml + 500 ml + 1 L (1 750 ml au total)',
        'Tarif préférentiel Pack : 7 900 FCFA au lieu de 8 300 FCFA',
        'Couvre 100% des usages : cuisine, beauté, cheveux, massage et bien-être',
      ],
      usageTips:
        'Gardez le 1 L en cuisine, le 500 ml dans la salle de bain et le 250 ml pour vos déplacements.',
      ingredients: '100% Huile végétale de coco naturelle AURIE.',
      categoryId: categories['packs-formats-famille'],
      images: [
        '/images/aurie/gamme-3-formats-studio.jpg',
        '/images/aurie/duo-1l-250ml-marbre.jpg',
        '/images/aurie/affiche-polyvalente.jpg',
        '/images/aurie/hero-soleil-benin.jpg',
      ],
      priceFcfa: 7900,
      compareAtPriceFcfa: 8300,
      volume: '250ml + 500ml + 1L',
      sku: 'AUR-PACK-TRIO',
      stock: 25,
      lowStockThreshold: 5,
      isFeatured: true,
      isDemo: false,
      seoTitle: 'Pack Trio Huile de Coco AURIE (250ml + 500ml + 1L) | Bénin',
      seoDescription:
        'Pack famille complet AURIE : 3 bouteilles d’huile de coco pure à 7 900 FCFA. Livraison rapide au Bénin.',
      variants: [
        {
          label: 'Pack Trio (250ml + 500ml + 1L)',
          volumeMl: 1750,
          sku: 'AUR-PACK-TRIO-V',
          priceFcfa: 7900,
          compareAtPriceFcfa: 8300,
          stock: 25,
          lowStockThreshold: 5,
          isDefault: true,
        },
      ],
    },
    {
      name: 'Rituel Soin Corps, Talons & Anti-Vergetures AURIE',
      slug: 'rituel-soin-corps-talons-anti-vergetures-aurie',
      shortDescription:
        'Huile de coco vierge AURIE dédiée aux soins réparateurs de la peau : talons crevassés, vergetures, ongles, cuticules et massage.',
      description:
        'Sélectionnée pour ses vertus assouplissantes et réparatrices, l’huile de coco pure AURIE aide à cicatriser les talons fendillés, assouplit les zones rugueuses, nourrit les cuticules et aide la peau (ventre, cuisses, hanches) à rester souple et élastique.',
      benefits: [
        'Aide à réparer et assouplir les talons secs et crevassés',
        'Soin anti-vergetures naturel en massage régulier',
        'Renforce les ongles et nourrit intensément les cuticules',
        'Convient aussi aux massages professionnels et rituels bien-être',
      ],
      usageTips:
        'Massez généreusement sur les talons, le ventre, les hanches ou les cuticules chaque soir avant le coucher.',
      ingredients: '100% Huile de coco vierge naturelle, sans parfum ajouté.',
      categoryId: categories['soins-beaute-bien-etre'],
      images: [
        '/images/aurie/soin-talons-crevasses.jpg',
        '/images/aurie/soin-anti-vergetures.jpg',
        '/images/aurie/soin-cuticules-ongles.jpg',
        '/images/aurie/affiche-massage-spa.jpg',
      ],
      priceFcfa: 2500,
      compareAtPriceFcfa: 3000,
      volume: '500 ml',
      sku: 'AUR-SOIN-500',
      stock: 30,
      lowStockThreshold: 5,
      isFeatured: false,
      isDemo: false,
      seoTitle: 'Soin Corps, Talons & Anti-Vergetures à l’Huile de Coco | AURIE Bénin',
      seoDescription:
        'Soin naturel à l’huile de coco pure AURIE pour talons crevassés, vergetures, cuticules et massages au Bénin.',
      variants: [
        {
          label: '250 ml — Soin Ciblé',
          volumeMl: 250,
          sku: 'AUR-SOIN-250V',
          priceFcfa: 1300,
          compareAtPriceFcfa: 1500,
          stock: 15,
          lowStockThreshold: 4,
          isDefault: false,
        },
        {
          label: '500 ml — Cure Complète',
          volumeMl: 500,
          sku: 'AUR-SOIN-500V',
          priceFcfa: 2500,
          compareAtPriceFcfa: 3000,
          stock: 15,
          lowStockThreshold: 4,
          isDefault: true,
        },
      ],
    },
  ];
}

export async function syncOfficialCatalog(
  prisma: PrismaClient,
  options: { overwriteExisting?: boolean } = {}
) {
  const { overwriteExisting = true } = options;

  // 1. Paramètres officiels AURIE
  const { instagramUrl, facebookUrl, tiktokUrl, ...updatableSettings } =
    STORE_SETTINGS_DEFAULTS;
  await prisma.storeSettings.upsert({
    where: { id: 'default' },
    update: overwriteExisting ? updatableSettings : {},
    create: {
      id: 'default',
      instagramUrl,
      facebookUrl,
      tiktokUrl,
      ...updatableSettings,
    },
  });

  // 2. Catégories officielles
  const categories: Record<string, string> = {};
  for (const cat of CATEGORIES_DATA) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: overwriteExisting
        ? {
            name: cat.name,
            description: cat.description,
            displayOrder: cat.displayOrder,
            isActive: true,
          }
        : {},
      create: cat,
    });
    categories[cat.slug] = record.id;
  }

  if (overwriteExisting) {
    await prisma.product.updateMany({
      where: { isDemo: true },
      data: { isActive: false, isFeatured: false },
    });
  }

  // 3. Produits officiels
  const realProducts = buildOfficialProducts(categories);
  for (const p of realProducts) {
    const existing = await prisma.product.findUnique({ where: { slug: p.slug } });
    if (!existing) {
      await prisma.product.create({
        data: {
          name: p.name,
          slug: p.slug,
          shortDescription: p.shortDescription,
          description: p.description,
          benefits: p.benefits,
          usageTips: p.usageTips,
          ingredients: p.ingredients,
          categoryId: p.categoryId,
          images: p.images,
          priceFcfa: p.priceFcfa,
          compareAtPriceFcfa: p.compareAtPriceFcfa,
          volume: p.volume,
          sku: p.sku,
          stock: p.stock,
          lowStockThreshold: p.lowStockThreshold,
          isActive: true,
          isFeatured: p.isFeatured,
          isDemo: false,
          seoTitle: p.seoTitle,
          seoDescription: p.seoDescription,
          variants: { create: p.variants },
        },
      });
    } else if (overwriteExisting) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: p.name,
          shortDescription: p.shortDescription,
          description: p.description,
          benefits: p.benefits,
          images: p.images,
          priceFcfa: p.priceFcfa,
          compareAtPriceFcfa: p.compareAtPriceFcfa,
          volume: p.volume,
          isActive: true,
          isFeatured: p.isFeatured,
          isDemo: false,
        },
      });
    }
  }

  // 4. Zones de livraison Bénin
  for (const z of DELIVERY_ZONES_DATA) {
    await prisma.deliveryZone.upsert({
      where: { city_district: { city: z.city, district: z.district } },
      update: overwriteExisting ? { feeFcfa: z.feeFcfa, estimatedDelay: z.estimatedDelay } : {},
      create: z,
    });
  }

  // 5. Codes promo
  await prisma.promoCode.upsert({
    where: { code: 'BIENVENUE10' },
    update: {},
    create: {
      code: 'BIENVENUE10',
      description: 'Offre de bienvenue : -10% dès 5 000 FCFA d’achat',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderFcfa: 5000,
      maxUses: 500,
      isActive: true,
    },
  });

  await prisma.promoCode.upsert({
    where: { code: 'AURIE500' },
    update: {},
    create: {
      code: 'AURIE500',
      description: 'Remise fidélité : 500 FCFA offerts dès 4 500 FCFA',
      discountType: DiscountType.FIXED_FCFA,
      discountValue: 500,
      minOrderFcfa: 4500,
      maxUses: 500,
      isActive: true,
    },
  });
}

/**
 * Initialise automatiquement la boutique au premier démarrage en production (ex: Render Free Tier)
 * uniquement si la base est vide. Ne réécrit jamais les modifications effectuées depuis /aurie.
 */
export async function ensureStoreBootstrapped(prisma: PrismaClient): Promise<void> {
  const [settingsCount, productCount] = await Promise.all([
    prisma.storeSettings.count(),
    prisma.product.count(),
  ]);

  if (settingsCount === 0 || productCount === 0) {
    logger.info('Base AURIE vide détectée : initialisation automatique du catalogue officiel...');
    await syncOfficialCatalog(prisma, { overwriteExisting: false });
    logger.info('Initialisation automatique AURIE terminée.');
  }
}
