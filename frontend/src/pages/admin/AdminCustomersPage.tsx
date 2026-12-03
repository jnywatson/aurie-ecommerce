import { useEffect, useState } from 'react';
import { Eye, Search, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateFr, formatFcfa, ORDER_STATUS_META } from '../../lib/format';
import type { Order } from '../../types';

interface CustomerSummary {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  defaultCity?: string | null;
  defaultDistrict?: string | null;
  defaultAddress?: string | null;
  notes?: string | null;
  ordersCount: number;
  totalSpentFcfa: number;
  lastOrderAt?: string | null;
  orders?: Order[];
}

export function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CustomerSummary | null>(null);
  const [notes, setNotes] = useState('');

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await apiRequest<{ customers: CustomerSummary[] }>(`/admin/customers${q}`);
      setCustomers(res.customers || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const openCustomer = async (id: string) => {
    const res = await apiRequest<{ customer: CustomerSummary }>(`/admin/customers/${id}`);
    setSelected(res.customer);
    setNotes(res.customer.notes || '');
  };

  const saveNotes = async () => {
    if (!selected) return;
    await apiRequest(`/admin/customers/${selected.id}/notes`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    });
    await openCustomer(selected.id);
    await loadCustomers();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#143628]">
          Gestion des Clients
        </h1>
        <p className="text-xs text-[#6A7770] mt-1">
          Fichier clients, coordonnées Bénin, historique d’achats et valeur cumulée.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadCustomers();
        }}
        className="bg-white p-4 rounded-2xl border border-[#E7DFD1] flex gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#76827B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un client par nom, téléphone, ville..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FBF8F3] border border-[#DFD5C5] text-xs"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-[#143628] text-[#F6F0E6] text-xs font-semibold cursor-pointer"
        >
          Rechercher
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-[#E7DFD1] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FBF8F3] border-b border-[#E7DFD1] text-[#6A7770]">
              <tr>
                <th className="p-4 text-left">Client</th>
                <th className="p-4 text-left">Localisation</th>
                <th className="p-4 text-center">Commandes</th>
                <th className="p-4 text-right">Montant cumulé</th>
                <th className="p-4 text-right">Détails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9DC]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#6A7770]">
                    Chargement...
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FBF8F3]/60">
                    <td className="p-4">
                      <div className="font-semibold text-[#143628]">{c.fullName}</div>
                      <div className="text-[11px] text-[#6A7770]">
                        {c.phone} {c.email ? `• ${c.email}` : ''}
                      </div>
                    </td>
                    <td className="p-4 text-[#4A5851]">
                      {c.defaultCity || '—'} {c.defaultDistrict ? `(${c.defaultDistrict})` : ''}
                    </td>
                    <td className="p-4 text-center font-semibold">{c.ordersCount}</td>
                    <td className="p-4 text-right font-bold text-[#143628]">
                      {formatFcfa(c.totalSpentFcfa)}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => openCustomer(c.id)}
                        className="p-2 rounded-lg hover:bg-[#F6F0E6] text-[#143628] cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[88vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b pb-4">
              <div>
                <h2 className="font-display text-3xl text-[#143628]">{selected.fullName}</h2>
                <p className="text-xs text-[#6A7770]">
                  {selected.phone} • Total achats : <strong>{formatFcfa(selected.totalSpentFcfa)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-full hover:bg-[#F6F0E6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#143628]">Notes internes</label>
              <div className="flex gap-2">
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Préférences client, suivi VIP..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[#DFD5C5] text-xs"
                />
                <button
                  type="button"
                  onClick={saveNotes}
                  className="px-4 py-2 rounded-xl bg-[#143628] text-[#F6F0E6] text-xs font-semibold cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#143628]">
                Historique des commandes ({selected.orders?.length ?? 0})
              </h3>
              {(selected.orders || []).map((o) => (
                <div
                  key={o.id}
                  className="p-3.5 rounded-xl bg-[#FBF8F3] border border-[#E7DFD1] flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-mono font-bold text-[#143628]">{o.orderNumber}</div>
                    <div className="text-[11px] text-[#6A7770]">{formatDateFr(o.createdAt)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#143628]">{formatFcfa(o.totalFcfa)}</div>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        ORDER_STATUS_META[o.status].color
                      }`}
                    >
                      {ORDER_STATUS_META[o.status].label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
