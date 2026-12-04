import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../lib/api';
import type { DeliveryZone, StoreSettings } from '../types';

const FALLBACK_SETTINGS: StoreSettings = {
  id: 'default',
  brandName: 'AURIE',
  slogan: 'AURIE, les huiles naturelles auprès de vous — la pureté de la nature dans chaque goutte',
  logoUrl: '/images/aurie/logo-aurie.jpg',
  contactEmail: 'contact@aurie.site',
  contactPhone: '+229 01 95 19 23 44',
  whatsappNumber: '2290195192344',
  address: 'Premier carrefour dans la von en face de la mairie de Zogbo, Îlot 2005, Parcelle C, Zogbohouè',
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
  announcementBar: 'Huile de Coco AURIE 100% Naturelle • Formats disponibles dans la boutique • Livraison à partir de 500 FCFA',
  isDemoBannerVisible: false,
};

function removeStaticFormatPrices(message: string | null | undefined) {
  if (!message) return message;
  return message.replace(
    /250\s*ml\s*\([^)]*\)\s*,\s*500\s*ml\s*\([^)]*\)\s*,\s*1\s*l\s*\([^)]*\)/i,
    'formats 250 ml, 500 ml et 1 L'
  );
}

interface StoreContextValue {
  settings: StoreSettings;
  deliveryZones: DeliveryZone[];
  loading: boolean;
  refreshStore: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue>({
  settings: FALLBACK_SETTINGS,
  deliveryZones: [],
  loading: true,
  refreshStore: async () => {},
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings>(FALLBACK_SETTINGS);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshStore = useCallback(async () => {
    try {
      const [settingsRes, zonesRes] = await Promise.all([
        apiRequest<{ settings: StoreSettings }>('/storefront/settings'),
        apiRequest<{ zones: DeliveryZone[] }>('/storefront/delivery-zones'),
      ]);
      if (settingsRes.settings) {
        setSettings({
          ...settingsRes.settings,
          announcementBar: removeStaticFormatPrices(settingsRes.settings.announcementBar),
        });
      }
      if (zonesRes.zones) setDeliveryZones(zonesRes.zones);
    } catch {
      // Conserver fallback élégant
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  return (
    <StoreContext.Provider value={{ settings, deliveryZones, loading, refreshStore }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
