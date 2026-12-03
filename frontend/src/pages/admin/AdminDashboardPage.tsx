import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatDateFr, formatFcfa, ORDER_STATUS_META } from '../../lib/format';
import type { Order } from '../../types';

interface DashboardData {
  kpis: {
    totalRevenueFcfa: number;
    todaySalesFcfa: number;
    todayOrdersCount: number;
    monthSalesFcfa: number;
    monthOrdersCount: number;
    totalOrdersCount: number;
    pendingOrdersCount: number;
    customersCount: number;
    averageOrderValueFcfa: number;
    lowStockCount: number;
  };
  topProducts: Array<{
    productId: string;
    name: string;
    quantitySold: number;
    revenueFcfa: number;
  }>;
  salesChart: Array<{
    date: string;
    label: string;
    revenueFcfa: number;
    ordersCount: number;
  }>;
  lowStockItems: Array<{
    productId: string;
    variantId: string | null;
    name: string;
    label: string;
    availableStock: number;
    threshold: number;
  }>;
  recentOrders: Order[];
}

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<DashboardData>('/admin/dashboard')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 bg-white rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white rounded-2xl animate-pulse border border-[#E7DFD1]" />
          ))}
        </div>
      </div>
    );
  }

  const { kpis } = data;

  const kpiCards = [
    {
      label: 'Chiffre d’affaires total',
      value: formatFcfa(kpis.totalRevenueFcfa),
      sub: `Panier moyen : ${formatFcfa(kpis.averageOrderValueFcfa)}`,
      icon: Wallet,
      accent: 'bg-[#143628] text-[#F6F0E6]',
    },
    {
      label: 'Ventes du jour',
      value: formatFcfa(kpis.todaySalesFcfa),
      sub: `${kpis.todayOrdersCount} commande(s) aujourd’hui`,
      icon: TrendingUp,
      accent: 'bg-emerald-50 text-emerald-800',
    },
    {
      label: 'Ventes du mois',
      value: formatFcfa(kpis.monthSalesFcfa),
      sub: `${kpis.monthOrdersCount} commande(s) ce mois`,
      icon: ShoppingBag,
      accent: 'bg-amber-50 text-amber-800',
    },
    {
      label: 'Commandes en attente',
      value: String(kpis.pendingOrdersCount),
      sub: `${kpis.totalOrdersCount} commandes au total`,
      icon: Clock,
      accent: 'bg-sky-50 text-sky-800',
    },
    {
      label: 'Clients enregistrés',
      value: String(kpis.customersCount),
      sub: 'Base clients Bénin',
      icon: Users,
      accent: 'bg-[#F6F0E6] text-[#143628]',
    },
    {
      label: 'Alertes stock faible',
      value: String(kpis.lowStockCount),
      sub: kpis.lowStockCount > 0 ? 'Réapprovisionnement recommandé' : 'Stocks sains',
      icon: AlertTriangle,
      accent: kpis.lowStockCount > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#143628]">
            Tableau de bord
          </h1>
          <p className="text-xs text-[#6A7770] mt-1">
            Vue d’ensemble en temps réel des performances commerciales d’AURIE.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/aurie/orders"
            className="px-4 py-2 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-semibold"
          >
            Gérer les commandes
          </Link>
          <Link
            to="/aurie/products"
            className="px-4 py-2 rounded-full border border-[#143628]/25 bg-white text-[#143628] text-xs font-semibold"
          >
            + Nouveau produit
          </Link>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map(({ label, value, sub, icon: Icon, accent }) => (
          <div
            key={label}
            className="p-5 rounded-2xl bg-white border border-[#E7DFD1] flex items-start justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium text-[#6A7770]">{label}</p>
              <div className="mt-1.5 text-2xl font-bold text-[#143628]">{value}</div>
              <p className="text-[11px] text-[#76827B] mt-1">{sub}</p>
            </div>
            <div className={`p-3 rounded-xl ${accent}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 p-6 rounded-2xl bg-white border border-[#E7DFD1]">
          <h2 className="font-display text-2xl font-semibold text-[#143628] mb-4">
            Évolution du chiffre d’affaires (30 derniers jours)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.salesChart}>
                <defs>
                  <linearGradient id="aurieRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#143628" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#143628" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE3D2" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6A7770' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6A7770' }} />
                <Tooltip formatter={(val: number) => formatFcfa(val)} />
                <Area
                  type="monotone"
                  dataKey="revenueFcfa"
                  name="Chiffre d’affaires"
                  stroke="#143628"
                  strokeWidth={2}
                  fill="url(#aurieRev)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 p-6 rounded-2xl bg-white border border-[#E7DFD1]">
          <h2 className="font-display text-2xl font-semibold text-[#143628] mb-4">
            Volume de commandes (30j)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.salesChart.slice(-14)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE3D2" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#6A7770' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6A7770' }} />
                <Tooltip />
                <Bar dataKey="ordersCount" name="Commandes" fill="#C6A45B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top products + Recent orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#143628]">
            Produits les plus vendus
          </h2>
          {data.topProducts.length === 0 ? (
            <p className="text-xs text-[#6A7770]">Aucune vente enregistrée pour le moment.</p>
          ) : (
            <div className="space-y-3">
              {data.topProducts.map((p) => (
                <div
                  key={p.productId}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FBF8F3] border border-[#EDE3D2]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#143628] truncate">{p.name}</div>
                    <div className="text-[11px] text-[#6A7770]">{p.quantitySold} unité(s) vendue(s)</div>
                  </div>
                  <div className="text-xs font-bold text-[#9D7C36] shrink-0">
                    {formatFcfa(p.revenueFcfa)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {data.lowStockItems.length > 0 && (
            <div className="pt-4 border-t border-[#E7DFD1]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 mb-2">
                Alertes stock faible
              </h3>
              <div className="space-y-2">
                {data.lowStockItems.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantId}`}
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-rose-50 text-rose-800"
                  >
                    <span className="truncate">
                      {item.name} ({item.label})
                    </span>
                    <strong className="shrink-0 ml-2">{item.availableStock} dispo</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#E7DFD1]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl font-semibold text-[#143628]">
              Dernières commandes
            </h2>
            <Link to="/aurie/orders" className="text-xs font-semibold text-[#9D7C36] hover:underline">
              Tout voir →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#6A7770] border-b border-[#E7DFD1]">
                  <th className="pb-2.5">Commande</th>
                  <th className="pb-2.5">Client</th>
                  <th className="pb-2.5">Montant</th>
                  <th className="pb-2.5">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9DC]">
                {data.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 font-mono font-semibold text-[#143628]">
                      <div>{o.orderNumber}</div>
                      <div className="text-[10px] font-sans text-[#8C9691] font-normal">
                        {formatDateFr(o.createdAt)}
                      </div>
                    </td>
                    <td className="py-3">
                      <div className="font-medium text-[#18221D]">{o.customerName}</div>
                      <div className="text-[11px] text-[#6A7770]">{o.city}</div>
                    </td>
                    <td className="py-3 font-semibold text-[#143628]">{formatFcfa(o.totalFcfa)}</td>
                    <td className="py-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                          ORDER_STATUS_META[o.status].color
                        }`}
                      >
                        {ORDER_STATUS_META[o.status].label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
