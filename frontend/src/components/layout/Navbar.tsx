import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, PackageSearch, Search, ShoppingBag, ShieldCheck, X } from 'lucide-react';
import { AurieLogo } from '../common/AurieLogo';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';

export function Navbar() {
  const { itemCount, setDrawerOpen } = useCart();
  const { settings } = useStore();
  const { isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(q ? `/boutique?search=${encodeURIComponent(q)}` : '/boutique');
  };

  const navItems = [
    { to: '/', label: 'Accueil', end: true },
    { to: '/boutique', label: 'Boutique' },
    { to: '/a-propos', label: 'La Maison' },
    { to: '/suivi', label: 'Suivi Commande' },
    { to: '/faq', label: 'FAQ' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <header className="sticky top-0 z-40">
      {settings.announcementBar && (
        <div className="bg-[#143628] text-[#F6F0E6] text-[11px] sm:text-xs py-2 px-4 text-center tracking-wide">
          <span className="text-[#C6A45B] mr-1.5">✦</span>
          {settings.announcementBar}
        </div>
      )}

      <div className="bg-[#FBF8F3]/95 backdrop-blur-md border-b border-[#E7DFD1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-20 items-center justify-between gap-4">
            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-full text-[#143628] hover:bg-[#EDE3D2] transition cursor-pointer"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Brand logo */}
            <Link to="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
              <AurieLogo size="md" />
            </Link>

            {/* Desktop navigation */}
            <nav className="hidden lg:flex items-center gap-7" aria-label="Navigation principale">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `text-xs uppercase tracking-[0.16em] font-medium transition-colors py-1 border-b-2 ${
                      isActive
                        ? 'text-[#143628] border-[#C6A45B]'
                        : 'text-[#4A5851] border-transparent hover:text-[#143628]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {/* Right actions */}
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="p-2.5 rounded-full text-[#143628] hover:bg-[#EDE3D2] transition cursor-pointer"
                aria-label="Rechercher un produit"
              >
                <Search className="w-4.5 h-4.5" />
              </button>

              <Link
                to="/suivi"
                className="hidden sm:inline-flex p-2.5 rounded-full text-[#143628] hover:bg-[#EDE3D2] transition"
                title="Suivre ma commande"
                aria-label="Suivre ma commande"
              >
                <PackageSearch className="w-4.5 h-4.5" />
              </Link>

              {isAdmin && (
                <Link
                  to="/aurie"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EDE3D2] text-[#143628] text-xs font-medium hover:bg-[#C6A45B]/30 transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Espace AURIE
                </Link>
              )}

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-medium hover:bg-[#0D261C] transition cursor-pointer"
                aria-label="Ouvrir le panier"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">Panier</span>
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-[#C6A45B] text-[#143628] text-[11px] font-bold">
                  {itemCount}
                </span>
              </button>
            </div>
          </div>

          {/* Search bar overlay */}
          {searchOpen && (
            <form onSubmit={handleSearch} className="pb-4 pt-1 flex items-center gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher une huile de coco, un baume, un coffret..."
                autoFocus
                className="flex-1 px-4 py-2.5 rounded-full bg-white border border-[#D9CEBC] text-sm focus:outline-none focus:border-[#143628]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-medium uppercase tracking-wider cursor-pointer"
              >
                Rechercher
              </button>
            </form>
          )}
        </div>

        {/* Mobile drawer menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E7DFD1] bg-[#FBF8F3] px-4 py-5 space-y-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-4 py-2.5 rounded-xl text-sm font-medium ${
                    isActive
                      ? 'bg-[#143628] text-[#F6F0E6]'
                      : 'text-[#143628] hover:bg-[#EDE3D2]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-[#E7DFD1] flex gap-2">
              <Link
                to="/panier"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2.5 rounded-xl bg-[#EDE3D2] text-[#143628] text-xs font-semibold"
              >
                Voir le panier ({itemCount})
              </Link>
              <Link
                to="/suivi"
                onClick={() => setMobileOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#143628]/20 text-[#143628] text-xs font-medium"
              >
                Suivi
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
