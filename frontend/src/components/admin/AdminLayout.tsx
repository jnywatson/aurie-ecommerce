import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Boxes,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { formatDateFr } from '../../lib/format';
import { AurieLogo } from '../common/AurieLogo';

interface AdminNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export function AdminLayout() {
  const { user, loading, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);

  useEffect(() => {
    if (!isAdmin) return;
    apiRequest<{ notifications: AdminNotification[] }>('/admin/settings/notifications')
      .then((res) => setNotifications(res.notifications || []))
      .catch(() => {});
  }, [isAdmin]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F0E6] text-[#143628]">
        Chargement de l’espace administrateur...
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/aurie/login" replace />;
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/admin/settings/notifications/mark-read', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/aurie/login');
  };

  const navItems = [
    { to: '/aurie', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
    { to: '/aurie/orders', label: 'Commandes', icon: ShoppingCart },
    { to: '/aurie/products', label: 'Produits & Catégories', icon: Package },
    { to: '/aurie/stock', label: 'Gestion du stock', icon: Boxes },
    { to: '/aurie/customers', label: 'Clients', icon: Users },
    { to: '/aurie/marketing', label: 'Promos, Zones & Avis', icon: Megaphone },
    { to: '/aurie/settings', label: 'Paramètres & Sécurité', icon: Settings },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#143628] text-[#F6F0E6]">
      <div className="p-6 border-b border-[#F6F0E6]/10 flex items-center justify-between">
        <div>
          <AurieLogo variant="light" size="sm" />
          <div className="text-[10px] uppercase tracking-[0.22em] text-[#C6A45B] mt-1.5">
            Administration
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-medium tracking-wide transition ${
                isActive
                  ? 'bg-[#C6A45B] text-[#143628] font-bold shadow-sm'
                  : 'text-[#D6DFDA] hover:bg-white/8 hover:text-white'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-[#F6F0E6]/10 space-y-2">
        <Link
          to="/"
          target="_blank"
          className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-white/8 text-[#F6F0E6] text-xs hover:bg-white/14 transition"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Voir la boutique publique
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl border border-rose-400/30 text-rose-200 text-xs hover:bg-rose-500/20 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Déconnexion
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F4EF] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-66 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E7DFD1] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#143628] hover:bg-[#F6F0E6] cursor-pointer"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-[#6A7770]">
              Connecté en tant que <strong className="text-[#143628]">{user?.fullName}</strong> (
              {user?.role})
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative p-2.5 rounded-full hover:bg-[#F6F0E6] text-[#143628] cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-[#E7DFD1] shadow-2xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#E7DFD1] flex items-center justify-between bg-[#FBF8F3]">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#143628]">
                    Notifications ({unreadCount} non lues)
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] text-[#9D7C36] font-semibold hover:underline cursor-pointer"
                    >
                      Tout marquer lu
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[#F0E9DC]">
                  {notifications.length === 0 ? (
                    <p className="p-5 text-xs text-center text-[#6A7770]">Aucune notification.</p>
                  ) : (
                    notifications.slice(0, 12).map((n) => (
                      <div
                        key={n.id}
                        className={`p-3.5 text-xs ${n.isRead ? 'bg-white' : 'bg-[#F6F0E6]/60'}`}
                      >
                        <div className="font-semibold text-[#143628]">{n.title}</div>
                        <p className="text-[#5B6861] mt-0.5">{n.message}</p>
                        <div className="text-[10px] text-[#8C9691] mt-1">
                          {formatDateFr(n.createdAt)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
