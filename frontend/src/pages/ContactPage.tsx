import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, notifyWhatsAppClickSilently } from '../lib/whatsapp';
import { SeoHead } from '../components/common/SeoHead';

export function ContactPage() {
  const { settings } = useStore();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>('/storefront/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setFeedback({ type: 'ok', text: res.message });
      setForm({ fullName: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de l’envoi du message.',
      });
    } finally {
      setSending(false);
    }
  };

  const waMsg = `Bonjour ${settings.brandName}, j’ai une question concernant vos produits.`;
  const waUrl = buildWhatsAppLink(settings.whatsappNumber, waMsg);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
      <SeoHead
        title={`Contact | ${settings.brandName} Bénin`}
        description="Contactez l’équipe AURIE au Bénin par formulaire, téléphone ou WhatsApp Business pour toute commande ou partenariat."
      />

      <div className="text-center max-w-2xl mx-auto mb-12">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9D7C36]">
          Service Commercial
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-medium text-[#143628]">
          Contactez AURIE
        </h1>
        <p className="mt-3 text-sm text-[#5B6861]">
          Une question sur nos formats, une commande spéciale ou une demande revendeur au Bénin ?
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-5">
          <div className="p-7 rounded-3xl bg-[#143628] text-[#F6F0E6] space-y-5">
            <h2 className="font-display text-3xl text-[#E5D2A3]">Nos coordonnées</h2>
            <div className="space-y-4 text-sm text-[#DCE5E0]">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#C6A45B] shrink-0 mt-0.5" />
                <span>{settings.address}, {settings.city}, {settings.country}</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-[#C6A45B] shrink-0" />
                <span>{settings.contactPhone}</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-[#C6A45B] shrink-0" />
                <span>{settings.contactEmail}</span>
              </div>
            </div>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                notifyWhatsAppClickSilently({
                  source: 'page_contact_whatsapp',
                  messagePreview: waMsg,
                })
              }
              className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-full bg-[#25D366] text-white text-xs font-bold uppercase tracking-wider hover:opacity-90 transition"
            >
              <MessageCircle className="w-4 h-4" />
              Discuter sur WhatsApp Business
            </a>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="p-7 rounded-3xl bg-white border border-[#E7DFD1] space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#143628]">
              Envoyez-nous un message
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#143628] mb-1">Nom complet *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143628] mb-1">Téléphone *</label>
                <input
                  required
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+229 01 ..."
                  className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#143628] mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143628] mb-1">Objet *</label>
                <input
                  required
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Ex: Commande coffret cadeau"
                  className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#143628] mb-1">Message *</label>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
              />
            </div>

            {feedback && (
              <div
                className={`p-3.5 rounded-xl text-xs flex items-center gap-2 ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {feedback.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-widest hover:bg-[#0D261C] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Envoi...' : 'Envoyer le message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
