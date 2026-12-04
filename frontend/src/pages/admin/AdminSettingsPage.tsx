import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  DatabaseBackup,
  Save,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { apiRequest, downloadAdminFile } from '../../lib/api';
import { formatDateFr, resolveImageUrl } from '../../lib/format';
import { useStore } from '../../context/StoreContext';
import type { StoreSettings } from '../../types';

interface ProviderStatus {
  id: string;
  label: string;
  configured: boolean;
  mode: 'sandbox' | 'live';
  missingEnvVars: string[];
  description: string;
}

interface AuditLogEntry {
  id: string;
  userEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

interface EmailServiceStatus {
  provider: string;
  configured: boolean;
  recipientEmail: string;
  fromEmail: string;
  missingEnvVars: string[];
}

export function AdminSettingsPage() {
  const { refreshStore } = useStore();
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [emailService, setEmailService] = useState<EmailServiceStatus | null>(null);
  const [paymentMode, setPaymentMode] = useState('sandbox');
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadSettings = async () => {
    const [setRes, logsRes] = await Promise.all([
      apiRequest<{
        settings: StoreSettings;
        paymentSummary: { paymentMode: string; providers: ProviderStatus[] };
        emailService?: EmailServiceStatus;
      }>('/admin/settings'),
      apiRequest<{ logs: AuditLogEntry[] }>('/admin/settings/audit-logs'),
    ]);
    setForm(setRes.settings);
    setProviders(setRes.paymentSummary?.providers || []);
    setEmailService(setRes.emailService || null);
    setPaymentMode(setRes.paymentSummary?.paymentMode || 'sandbox');
    setAuditLogs(logsRes.logs || []);
  };

  useEffect(() => {
    loadSettings().catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ settings: StoreSettings }>('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setForm(res.settings);
      await refreshStore();
      setFeedback('Paramètres enregistrés et appliqués immédiatement sur la boutique !');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur sauvegarde paramètres.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('logo', file);
    try {
      const res = await apiRequest<{ settings: StoreSettings }>('/admin/settings/logo', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setForm(res.settings);
      await refreshStore();
      setFeedback('Logo mis à jour !');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur upload logo.');
    }
  };

  if (!form) {
    return <div className="p-8 text-xs text-[#6A7770]">Chargement des paramètres...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#143628]">
            Paramètres & Sécurité
          </h1>
          <p className="text-xs text-[#6A7770] mt-1">
            Modifiez l’identité, WhatsApp, paiements, facturation et sauvegardes sans toucher au code.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            downloadAdminFile(
              '/admin/settings/backup',
              `aurie-backup-${new Date().toISOString().slice(0, 10)}.json`
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-semibold cursor-pointer"
        >
          <DatabaseBackup className="w-4 h-4 text-[#C6A45B]" />
          Télécharger sauvegarde DB (.json)
        </button>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {feedback}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Identité & Logo */}
        <div className="p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#143628]">
            Identité de la marque
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Nom de la marque</label>
              <input
                value={form.brandName}
                onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Logo personnalisé (optionnel)</label>
              <div className="flex items-center gap-3">
                {form.logoUrl && (
                  <img
                    src={resolveImageUrl(form.logoUrl)}
                    alt="Logo"
                    className="h-10 w-auto rounded border p-1"
                  />
                )}
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#C6A45B] text-[#143628] font-semibold cursor-pointer hover:bg-[#F6F0E6]">
                  <Upload className="w-3.5 h-3.5" />
                  Importer un logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Slogan</label>
              <input
                value={form.slogan}
                onChange={(e) => setForm({ ...form, slogan: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Bandeau d’annonce en haut du site</label>
              <input
                value={form.announcementBar || ''}
                onChange={(e) => setForm({ ...form, announcementBar: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
          </div>
        </div>

        {/* Contact, WhatsApp & Réseaux sociaux */}
        <div className="p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#143628]">
            Coordonnées, WhatsApp Business & Réseaux sociaux
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Numéro WhatsApp Business (format 229...)</label>
              <input
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                placeholder="2290197000000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Téléphone affiché</label>
              <input
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Email commercial</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Adresse</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Instagram URL</label>
              <input
                value={form.instagramUrl || ''}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Facebook URL</label>
              <input
                value={form.facebookUrl || ''}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">TikTok URL</label>
              <input
                value={form.tiktokUrl || ''}
                onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
          </div>
        </div>

        {/* Livraison & Facturation */}
        <div className="p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#143628]">
            Livraison & Mentions de facturation
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">
                Seuil de livraison gratuite (FCFA — 0 = désactivé)
              </label>
              <input
                type="number"
                min={0}
                value={form.freeShippingThresholdFcfa}
                onChange={(e) =>
                  setForm({ ...form, freeShippingThresholdFcfa: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Frais de livraison par défaut (FCFA)</label>
              <input
                type="number"
                min={0}
                value={form.defaultDeliveryFeeFcfa}
                onChange={(e) =>
                  setForm({ ...form, defaultDeliveryFeeFcfa: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Raison sociale (Factures)</label>
              <input
                value={form.companyLegalName}
                onChange={(e) => setForm({ ...form, companyLegalName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">IFU</label>
                <input
                  value={form.companyIfu}
                  onChange={(e) => setForm({ ...form, companyIfu: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DFD5C5]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">RCCM</label>
                <input
                  value={form.companyRccm}
                  onChange={(e) => setForm({ ...form, companyRccm: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DFD5C5]"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Pied de page des factures</label>
              <input
                value={form.invoiceFooterNote}
                onChange={(e) => setForm({ ...form, invoiceFooterNote: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5]"
              />
            </div>
          </div>
        </div>

        {/* Paiements & Prestataires Bénin */}
        <div className="p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[#143628]">
              Moyens de paiement & Passerelles Bénin
            </h2>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F6F0E6] text-[#143628]">
              Mode serveur : {paymentMode.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(
              [
                ['MTN_MOMO', 'MTN Mobile Money'],
                ['MOOV_MONEY', 'Moov Money'],
                ['CELTIIS_CASH', 'Celtiis Cash'],
                ['CASH_ON_DELIVERY', 'À la livraison'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2 p-3 rounded-xl border border-[#DFD5C5] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.enabledPaymentMethods?.[key] !== false}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      enabledPaymentMethods: {
                        ...form.enabledPaymentMethods,
                        [key]: e.target.checked,
                      },
                    })
                  }
                />
                <span className="font-medium">{label}</span>
              </label>
            ))}
          </div>

          <div className="text-xs">
            <label className="block font-semibold mb-1">Prestataire de paiement actif</label>
            <select
              value={form.activePaymentProvider}
              onChange={(e) => setForm({ ...form, activePaymentProvider: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] bg-white"
            >
              <option value="feexpay">FeexPay Bénin (Passerelle unique AURIE)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {providers.map((p) => (
              <div key={p.id} className="p-4 rounded-xl bg-[#FBF8F3] border border-[#E7DFD1] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <strong className="text-[#143628]">{p.label}</strong>
                  {p.configured ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Connecté ({p.mode})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Clés à connecter
                    </span>
                  )}
                </div>
                <p className="text-[#5B6861]">{p.description}</p>
                {p.missingEnvVars.length > 0 && (
                  <p className="font-mono text-[10px] text-amber-800">
                    Variables .env requises : {p.missingEnvVars.join(', ')}
                  </p>
                )}
              </div>
            ))}

            {emailService && (
              <div className="p-4 rounded-xl bg-[#FBF8F3] border border-[#E7DFD1] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <strong className="text-[#143628]">Resend — Commandes et WhatsApp</strong>
                  {emailService.configured ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Clé présente
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Clé RESEND_API_KEY à ajouter
                    </span>
                  )}
                </div>
                <p className="text-[#5B6861]">
                  Envoie le détail de chaque nouvelle commande à <strong>{emailService.recipientEmail}</strong> et une alerte à chaque clic sur WhatsApp.
                </p>
                <p className="text-[#5B6861]">Expéditeur configuré : <strong>{emailService.fromEmail}</strong></p>
                {emailService.fromEmail.includes('onboarding@resend.dev') && (
                  <p className="text-amber-800">
                    Pour livrer à une adresse autre que celle du compte Resend, configurez ici une adresse d’un domaine vérifié dans Resend.
                  </p>
                )}
                {emailService.missingEnvVars.length > 0 && (
                  <p className="font-mono text-[10px] text-amber-800">
                    Variable .env requise : {emailService.missingEnvVars.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-widest hover:bg-[#0D261C] cursor-pointer"
          >
            <Save className="w-4 h-4 text-[#C6A45B]" />
            {saving ? 'Enregistrement...' : 'Enregistrer tous les paramètres'}
          </button>
        </div>
      </form>

      {/* Audit logs */}
      <div className="p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#143628]">
          Journal d’audit des actions administratives
        </h2>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-[#E7DFD1] text-[#6A7770]">
              <tr>
                <th className="py-2 text-left">Date</th>
                <th className="py-2 text-left">Administrateur</th>
                <th className="py-2 text-left">Action</th>
                <th className="py-2 text-left">Entité</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9DC]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 text-[#6A7770]">{formatDateFr(log.createdAt)}</td>
                  <td className="py-2 font-medium text-[#143628]">{log.userEmail || 'Système'}</td>
                  <td className="py-2 font-mono text-[11px]">{log.action}</td>
                  <td className="py-2 text-[#5B6861]">{log.entityType}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
