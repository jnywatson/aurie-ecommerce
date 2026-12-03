import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { AurieLogo } from '../../components/common/AurieLogo';
import { SeoHead } from '../../components/common/SeoHead';

export function AdminLoginPage() {
  const { isAdmin, login, setupInitialAdmin } = useAuth();
  const navigate = useNavigate();

  const [needsSetup, setNeedsSetup] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ needsAdminSetup: boolean }>('/auth/setup-status')
      .then((res) => setNeedsSetup(res.needsAdminSetup))
      .catch(() => {});
  }, []);

  if (isAdmin) {
    return <Navigate to="/aurie" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = needsSetup
        ? await setupInitialAdmin({ fullName, email, password })
        : await login(email, password);

      if (!['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(user.role)) {
        setError('Ce compte ne dispose pas des droits administrateur.');
        return;
      }
      navigate('/aurie', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Identifiants invalides.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#143628] flex flex-col items-center justify-center p-4">
      <SeoHead title="Connexion Administration | AURIE" description="Espace d’administration sécurisé AURIE." />

      <div className="w-full max-w-md bg-[#FBF8F3] rounded-3xl p-8 sm:p-10 shadow-2xl border border-[#C6A45B]/35 space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <AurieLogo size="lg" />
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#9D7C36] font-bold pt-2">
            <ShieldCheck className="w-4 h-4" />
            {needsSetup ? 'Initialisation Administrateur' : 'Espace Administrateur'}
          </div>
          <p className="text-xs text-[#5B6861]">
            {needsSetup
              ? 'Aucun compte administrateur n’est encore configuré. Créez votre accès Super Administrateur sécurisé.'
              : 'Connectez-vous pour gérer vos produits, commandes, stocks et paiements.'}
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup && (
            <div>
              <label className="block text-xs font-semibold text-[#143628] mb-1.5">
                Nom complet
              </label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ex: Direction AURIE"
                className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-white text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#143628] mb-1.5">
              Adresse email
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@votre-domaine.com"
              className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#143628] mb-1.5">
              Mot de passe
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-white text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-[0.18em] hover:bg-[#0D261C] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4 text-[#C6A45B]" />
            {submitting
              ? 'Connexion...'
              : needsSetup
                ? 'Créer l’accès Super Admin'
                : 'Se connecter'}
          </button>
        </form>

        <div className="text-center pt-2">
          <Link to="/" className="text-xs text-[#5B6861] hover:text-[#143628] underline">
            ← Retourner sur la boutique AURIE
          </Link>
        </div>
      </div>
    </div>
  );
}
