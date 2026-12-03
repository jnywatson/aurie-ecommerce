import { useStore } from '../../context/StoreContext';
import { resolveImageUrl } from '../../lib/format';

interface AurieLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

const OFFICIAL_LOGO_PATH = '/images/aurie/logo-aurie.jpg';

/**
 * Logo officiel AURIE (« Les huiles naturelles auprès de vous »).
 * Utilise le visuel officiel par défaut ou un logo personnalisé chargé depuis /aurie/settings.
 */
export function AurieLogo({
  variant = 'dark',
  size = 'md',
}: AurieLogoProps) {
  const { settings } = useStore();
  const logoSrc = resolveImageUrl(settings.logoUrl || OFFICIAL_LOGO_PATH);

  const imgHeightClass =
    size === 'sm'
      ? 'h-12'
      : size === 'lg'
        ? 'h-24 sm:h-28'
        : 'h-14 sm:h-16';

  if (variant === 'light') {
    return (
      <div className="inline-flex items-center justify-center rounded-2xl bg-white px-3.5 py-2 shadow-md ring-1 ring-[#C6A45B]/40 select-none">
        <img
          src={logoSrc}
          alt={`${settings.brandName} — Les huiles naturelles auprès de vous`}
          className={`${size === 'sm' ? 'h-14' : size === 'lg' ? 'h-24' : 'h-20'} w-auto object-contain`}
        />
      </div>
    );
  }

  return (
    <div className="inline-flex items-center select-none">
      <img
        src={logoSrc}
        alt={`${settings.brandName} — Les huiles naturelles auprès de vous`}
        className={`${imgHeightClass} w-auto object-contain mix-blend-multiply`}
      />
    </div>
  );
}
