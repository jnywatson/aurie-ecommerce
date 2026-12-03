import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest, downloadAdminFile, openAdminHtmlInNewTab } from '../../lib/api';
import {
  formatDateFr,
  formatFcfa,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '../../lib/format';
import type { Order, OrderStatus } from '../../types';

const STATUS_OPTIONS: OrderStatus[] = [
  'NEW',
  'CONFIRMED',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [newStatus, setNewStatus] = useState<OrderStatus>('NEW');
  const [statusNote, setStatusNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      const res = await apiRequest<{ orders: Order[] }>(`/admin/orders?${params.toString()}`);
      setOrders(res.orders || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter]);

  const openDetail = async (id: string) => {
    const res = await apiRequest<{ order: Order }>(`/admin/orders/${id}`);
    setSelectedOrder(res.order);
    setNewStatus(res.order.status);
    setStatusNote('');
  };

  const handleUpdateStatus = async () => {
    if (!selectedOrder) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ order: Order }>(`/admin/orders/${selectedOrder.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus, note: statusNote || undefined }),
      });
      setSelectedOrder(res.order);
      setStatusNote('');
      setFeedback(`Statut mis à jour : ${ORDER_STATUS_META[res.order.status].label}`);
      await loadOrders();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur mise à jour statut.');
    } finally {
      setSaving(false);
    }
  };

  const handleSimulateSandboxWebhook = async (
    providerReference: string,
    outcome: 'PAID' | 'FAILED'
  ) => {
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest('/payments/sandbox/simulate', {
        method: 'POST',
        body: JSON.stringify({ providerReference, outcome }),
      });
      if (selectedOrder) await openDetail(selectedOrder.id);
      await loadOrders();
      setFeedback(
        outcome === 'PAID'
          ? 'Webhook sandbox signé exécuté : paiement vérifié & stock décrémenté.'
          : 'Webhook sandbox signé exécuté : échec paiement enregistré & stock libéré.'
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur simulation sandbox.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmCod = async (orderId: string) => {
    setSaving(true);
    try {
      await apiRequest(`/payments/admin/confirm-cod/${orderId}`, { method: 'POST' });
      await openDetail(orderId);
      await loadOrders();
      setFeedback('Encaissement à la livraison confirmé.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur confirmation COD.');
    } finally {
      setSaving(false);
    }
  };

  const buildExportQuery = () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set('search', search.trim());
    if (statusFilter) p.set('status', statusFilter);
    return p.toString() ? `?${p.toString()}` : '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#143628]">
            Gestion des Commandes
          </h1>
          <p className="text-xs text-[#6A7770] mt-1">
            Suivi, validation, facturation imprimable et exports CSV / Excel.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadAdminFile(`/admin/orders/export/csv${buildExportQuery()}`, 'aurie-commandes.csv')
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#DFD5C5] text-xs font-semibold text-[#143628] hover:bg-[#F6F0E6] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadAdminFile(`/admin/orders/export/xlsx${buildExportQuery()}`, 'aurie-commandes.xlsx')
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-semibold hover:bg-[#0D261C] cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#C6A45B]" />
            Export Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#E7DFD1] flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadOrders();
          }}
          className="relative flex-1"
        >
          <Search className="w-4 h-4 text-[#76827B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par n° commande, nom client, téléphone, quartier..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FBF8F3] border border-[#DFD5C5] text-xs"
          />
        </form>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-[#FBF8F3] border border-[#DFD5C5] text-xs font-medium"
        >
          <option value="">Tous les statuts</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_META[st].label}
            </option>
          ))}
        </select>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#F6F0E6] border border-[#C6A45B]/50 text-xs font-medium text-[#143628]">
          {feedback}
        </div>
      )}

      {/* Orders table */}
      <div className="bg-white rounded-2xl border border-[#E7DFD1] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FBF8F3] border-b border-[#E7DFD1] text-[#6A7770]">
              <tr>
                <th className="p-4 text-left">N° Commande</th>
                <th className="p-4 text-left">Client & Livraison</th>
                <th className="p-4 text-left">Total</th>
                <th className="p-4 text-left">Paiement</th>
                <th className="p-4 text-left">Statut</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9DC]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#6A7770]">
                    Chargement...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#6A7770]">
                    Aucune commande trouvée.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#FBF8F3]/60">
                    <td className="p-4">
                      <div className="font-mono font-bold text-[#143628]">{o.orderNumber}</div>
                      <div className="text-[10px] text-[#8C9691]">{formatDateFr(o.createdAt)}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-[#18221D]">{o.customerName}</div>
                      <div className="text-[11px] text-[#6A7770]">
                        {o.customerPhone} • {o.district}, {o.city}
                      </div>
                    </td>
                    <td className="p-4 font-bold text-[#143628]">{formatFcfa(o.totalFcfa)}</td>
                    <td className="p-4">
                      <div className="text-[11px] text-[#4A5851]">
                        {PAYMENT_METHOD_LABELS[o.paymentMethod]}
                      </div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          PAYMENT_STATUS_META[o.paymentStatus].color
                        }`}
                      >
                        {PAYMENT_STATUS_META[o.paymentStatus].label}
                      </span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                          ORDER_STATUS_META[o.status].color
                        }`}
                      >
                        {ORDER_STATUS_META[o.status].label}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(o.id)}
                          className="p-2 rounded-lg hover:bg-[#F6F0E6] text-[#143628] cursor-pointer"
                          title="Détails & statut"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openAdminHtmlInNewTab(`/admin/orders/${o.id}/invoice`)}
                          className="p-2 rounded-lg hover:bg-[#F6F0E6] text-[#9D7C36] cursor-pointer"
                          title="Imprimer la facture"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order detail modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between border-b border-[#E7DFD1] pb-4">
              <div>
                <div className="text-xs font-mono font-bold text-[#9D7C36]">
                  {selectedOrder.orderNumber}
                </div>
                <h2 className="font-display text-3xl text-[#143628]">
                  {selectedOrder.customerName}
                </h2>
                <p className="text-xs text-[#6A7770]">{formatDateFr(selectedOrder.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAdminHtmlInNewTab(`/admin/orders/${selectedOrder.id}/invoice`)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-semibold cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Facture
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-full hover:bg-[#F6F0E6] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Client & delivery */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-[#FBF8F3] border border-[#E7DFD1] space-y-1.5">
                <h3 className="font-bold uppercase tracking-wider text-[#143628]">
                  Livraison & Client
                </h3>
                <p><strong>Tél :</strong> {selectedOrder.customerPhone}</p>
                {selectedOrder.customerEmail && <p><strong>Email :</strong> {selectedOrder.customerEmail}</p>}
                <p><strong>Adresse :</strong> {selectedOrder.deliveryAddress}</p>
                <p><strong>Zone :</strong> {selectedOrder.district}, {selectedOrder.city}</p>
                {selectedOrder.deliveryInstructions && (
                  <p><strong>Instructions :</strong> {selectedOrder.deliveryInstructions}</p>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-[#FBF8F3] border border-[#E7DFD1] space-y-2">
                <h3 className="font-bold uppercase tracking-wider text-[#143628]">
                  Changer le statut
                </h3>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD5C5] bg-white text-xs"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                <input
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Note d’historique (optionnel)"
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD5C5] bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleUpdateStatus}
                  className="w-full py-2.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold cursor-pointer"
                >
                  Mettre à jour le statut
                </button>
              </div>
            </div>

            {/* Items */}
            <div className="border rounded-2xl border-[#E7DFD1] overflow-hidden text-xs">
              <table className="w-full">
                <thead className="bg-[#FBF8F3] text-[#6A7770]">
                  <tr>
                    <th className="p-3 text-left">Produit</th>
                    <th className="p-3 text-center">Qté</th>
                    <th className="p-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9DC]">
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="p-3">
                        <div className="font-semibold text-[#143628]">{item.productName}</div>
                        <div className="text-[11px] text-[#6A7770]">{item.variantLabel}</div>
                      </td>
                      <td className="p-3 text-center">{item.quantity}</td>
                      <td className="p-3 text-right font-semibold">{formatFcfa(item.totalFcfa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="p-4 bg-[#FBF8F3] border-t border-[#E7DFD1] space-y-1 text-right">
                <div>Sous-total : {formatFcfa(selectedOrder.subtotalFcfa)}</div>
                {selectedOrder.discountFcfa > 0 && (
                  <div className="text-emerald-700">
                    Réduction : - {formatFcfa(selectedOrder.discountFcfa)}
                  </div>
                )}
                <div>Livraison : {formatFcfa(selectedOrder.deliveryFeeFcfa)}</div>
                <div className="text-base font-bold text-[#143628]">
                  Total : {formatFcfa(selectedOrder.totalFcfa)}
                </div>
              </div>
            </div>

            {/* Payments history & actions */}
            {selectedOrder.payments && selectedOrder.payments.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#143628]">
                  Transactions de paiement
                </h3>
                {selectedOrder.payments.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded-xl border border-[#E7DFD1] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-mono font-semibold text-[#143628]">
                        {tx.providerReference || tx.id} ({tx.provider})
                      </div>
                      <div className="text-[11px] text-[#6A7770]">
                        {formatFcfa(tx.amountFcfa)} • Vérifié serveur :{' '}
                        {tx.verifiedServerSide ? 'Oui' : 'Non'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                          PAYMENT_STATUS_META[tx.status].color
                        }`}
                      >
                        {PAYMENT_STATUS_META[tx.status].label}
                      </span>

                      {tx.status !== 'PAID' &&
                        selectedOrder.paymentMethod === 'CASH_ON_DELIVERY' && (
                          <button
                            type="button"
                            onClick={() => handleConfirmCod(selectedOrder.id)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Marquer encaissé
                          </button>
                        )}

                      {tx.status === 'PROCESSING' && tx.providerReference && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleSimulateSandboxWebhook(tx.providerReference!, 'PAID')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                            title="Simule un webhook signé prestataire en mode sandbox"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Simuler Payé (Sandbox)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSimulateSandboxWebhook(tx.providerReference!, 'FAILED')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" />
                            Échec
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
