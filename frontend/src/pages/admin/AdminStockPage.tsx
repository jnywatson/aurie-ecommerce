import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownUp, History, PlusCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateFr } from '../../lib/format';

interface InventoryItem {
  productId: string;
  variantId: string | null;
  productName: string;
  variantLabel: string;
  sku: string;
  categoryName: string;
  stock: number;
  reservedStock: number;
  availableStock: number;
  lowStockThreshold: number;
  isLowStock: boolean;
}

interface StockMovement {
  id: string;
  type: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  createdAt: string;
  product: { name: string };
  variant?: { label: string } | null;
  order?: { orderNumber: string } | null;
}

export function AdminStockPage() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [adjustTarget, setAdjustTarget] = useState<InventoryItem | null>(null);
  const [adjustType, setAdjustType] = useState<'IN' | 'OUT' | 'ADJUSTMENT'>('IN');
  const [adjustQty, setAdjustQty] = useState(10);
  const [adjustReason, setAdjustReason] = useState('Réapprovisionnement atelier');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadStock = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ inventory: InventoryItem[]; movements: StockMovement[] }>(
        '/admin/stock'
      );
      setInventory(res.inventory || []);
      setMovements(res.movements || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStock();
  }, []);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setFeedback(null);
    try {
      await apiRequest('/admin/stock/adjust', {
        method: 'POST',
        body: JSON.stringify({
          productId: adjustTarget.productId,
          variantId: adjustTarget.variantId,
          type: adjustType,
          quantity: Number(adjustQty),
          reason: adjustReason,
        }),
      });
      setAdjustTarget(null);
      setFeedback('Mouvement de stock enregistré.');
      await loadStock();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur ajustement stock.');
    }
  };

  const lowStock = inventory.filter((i) => i.isLowStock);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#143628]">
          Gestion du Stock
        </h1>
        <p className="text-xs text-[#6A7770] mt-1">
          Stock disponible, réservations en cours, alertes seuil bas et historique complet.
        </p>
      </div>

      {lowStock.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <strong>{lowStock.length} référence(s) en stock faible :</strong>{' '}
            {lowStock.map((i) => `${i.productName} (${i.variantLabel}: ${i.availableStock})`).join(', ')}
          </div>
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#F6F0E6] border border-[#C6A45B]/50 text-xs font-medium text-[#143628]">
          {feedback}
        </div>
      )}

      {/* Inventory table */}
      <div className="bg-white rounded-2xl border border-[#E7DFD1] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FBF8F3] border-b border-[#E7DFD1] text-[#6A7770]">
              <tr>
                <th className="p-4 text-left">Produit & Format</th>
                <th className="p-4 text-left">SKU</th>
                <th className="p-4 text-center">Stock Physique</th>
                <th className="p-4 text-center">Réservé</th>
                <th className="p-4 text-center">Disponible</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9DC]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#6A7770]">
                    Chargement...
                  </td>
                </tr>
              ) : (
                inventory.map((item) => (
                  <tr key={`${item.productId}-${item.variantId || 'base'}`}>
                    <td className="p-4">
                      <div className="font-semibold text-[#143628]">{item.productName}</div>
                      <div className="text-[11px] text-[#6A7770]">{item.variantLabel}</div>
                    </td>
                    <td className="p-4 font-mono text-[#5B6861]">{item.sku}</td>
                    <td className="p-4 text-center font-semibold">{item.stock}</td>
                    <td className="p-4 text-center text-amber-700">{item.reservedStock}</td>
                    <td className="p-4 text-center">
                      <span
                        className={`px-2.5 py-1 rounded-full font-bold ${
                          item.isLowStock
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {item.availableStock}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustTarget(item);
                          setAdjustType('IN');
                          setAdjustQty(10);
                          setAdjustReason('Réapprovisionnement atelier');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#143628] text-[#F6F0E6] text-[11px] font-semibold cursor-pointer"
                      >
                        <ArrowDownUp className="w-3.5 h-3.5" />
                        Ajuster
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Movements log */}
      <div className="bg-white rounded-2xl border border-[#E7DFD1] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[#9D7C36]" />
          <h2 className="font-display text-2xl font-semibold text-[#143628]">
            Historique des entrées & sorties
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-[#E7DFD1] text-[#6A7770]">
              <tr>
                <th className="py-2.5 text-left">Date</th>
                <th className="py-2.5 text-left">Produit</th>
                <th className="py-2.5 text-left">Type</th>
                <th className="py-2.5 text-center">Variation</th>
                <th className="py-2.5 text-center">Avant → Après</th>
                <th className="py-2.5 text-left">Motif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9DC]">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 text-[#6A7770]">{formatDateFr(m.createdAt)}</td>
                  <td className="py-2.5 font-medium text-[#143628]">
                    {m.product.name} {m.variant ? `(${m.variant.label})` : ''}
                  </td>
                  <td className="py-2.5">
                    <span className="px-2 py-0.5 rounded bg-[#F6F0E6] font-semibold text-[10px]">
                      {m.type}
                    </span>
                  </td>
                  <td
                    className={`py-2.5 text-center font-bold ${
                      m.quantity >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                  </td>
                  <td className="py-2.5 text-center text-[#5B6861]">
                    {m.previousStock} → {m.newStock}
                  </td>
                  <td className="py-2.5 text-[#4A5851]">{m.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAdjustSubmit}
            className="bg-white rounded-3xl w-full max-w-md p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#143628] flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-[#C6A45B]" />
              Ajuster le stock
            </h2>
            <p className="text-xs text-[#6A7770]">
              {adjustTarget.productName} ({adjustTarget.variantLabel}) — Stock actuel :{' '}
              <strong>{adjustTarget.stock}</strong> (Réservé : {adjustTarget.reservedStock})
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">Type d’opération</label>
              <select
                value={adjustType}
                onChange={(e) => setAdjustType(e.target.value as 'IN' | 'OUT' | 'ADJUSTMENT')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-xs bg-white"
              >
                <option value="IN">Entrée de stock (+)</option>
                <option value="OUT">Sortie manuelle (-)</option>
                <option value="ADJUSTMENT">Inventaire (définir stock exact)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Quantité</label>
              <input
                required
                type="number"
                min={0}
                value={adjustQty}
                onChange={(e) => setAdjustQty(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Motif *</label>
              <input
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="px-4 py-2 rounded-full border text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold cursor-pointer"
              >
                Valider
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
