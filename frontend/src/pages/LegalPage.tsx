import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatFcfa } from '../lib/format';
import { SeoHead } from '../components/common/SeoHead';

interface LegalPageProps {
  type: 'cgv' | 'privacy' | 'shipping';
}

export function LegalPage({ type }: LegalPageProps) {
  const { settings, deliveryZones } = useStore();

  const titles = {
    cgv: 'Conditions Générales de Vente (CGV)',
    privacy: 'Politique de Confidentialité',
    shipping: 'Politique de Livraison et de Retour',
  };

  const subtitles = {
    cgv: 'Conditions applicables à toute commande passée sur la boutique officielle AURIE au Bénin.',
    privacy:
      'Protection de vos données personnelles conformément au Code du Numérique de la République du Bénin.',
    shipping:
      'Zones desservies, tarifs à partir de 500 FCFA, délais indicatifs et conditions de retour.',
  };

  const minFee =
    deliveryZones.length > 0
      ? Math.min(...deliveryZones.map((z) => z.feeFcfa))
      : 500;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
      <SeoHead
        title={`${titles[type]} | ${settings.brandName}`}
        description={`${titles[type]} de la boutique officielle ${settings.brandName} (${settings.companyLegalName}) au Bénin.`}
      />

      <article className="bg-white rounded-3xl border border-[#E7DFD1] p-7 sm:p-12 space-y-8 shadow-xs">
        <header className="space-y-2 pb-6 border-b border-[#EFE8DA]">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9D7C36]">
            Documents officiels — {settings.companyLegalName}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl text-[#143628] leading-tight">
            {titles[type]}
          </h1>
          <p className="text-sm text-[#5B6861]">{subtitles[type]}</p>
          <p className="text-[11px] text-[#7D8A83] pt-1">
            Dernière mise à jour : Décembre 2026 • IFU : {settings.companyIfu} • RCCM :{' '}
            {settings.companyRccm}
          </p>
        </header>

        {/* ===================== CONDITIONS GÉNÉRALES DE VENTE ===================== */}
        {type === 'cgv' && (
          <div className="space-y-6 text-sm text-[#4A5851] leading-relaxed">
            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">1. Identification du vendeur</h2>
              <p>
                La présente boutique en ligne officielle <strong>{settings.brandName}</strong> est
                exploitée par l’entreprise <strong>{settings.companyLegalName}</strong>, immatriculée
                en République du Bénin :
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Siège social</strong> : {settings.address}, {settings.city},{' '}
                  {settings.country}
                </li>
                <li>
                  <strong>Identifiant Fiscal Unique (IFU)</strong> : {settings.companyIfu}
                </li>
                <li>
                  <strong>Registre du Commerce (RCCM)</strong> : {settings.companyRccm}
                </li>
                <li>
                  <strong>Téléphone & WhatsApp</strong> : {settings.contactPhone}
                </li>
                <li>
                  <strong>Email officiel</strong> : <strong>{settings.contactEmail}</strong>
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">2. Objet et acceptation</h2>
              <p>
                Les présentes Conditions Générales de Vente (CGV) régissent l’ensemble des ventes
                d’huiles végétales de coco 100% naturelles, soins et packs commercialisés par{' '}
                <strong>{settings.companyLegalName}</strong> via son site e-commerce et son canal
                WhatsApp Business officiel. Toute commande passée implique l’acceptation sans réserve
                des présentes CGV.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                3. Caractéristiques des produits & disponibilité
              </h2>
              <p>
                Les produits {settings.brandName} (1ère pression vierge, 2ème pression à froid,
                formats 250 ml, 500 ml, 1 L et packs famille) sont décrits avec la plus grande
                exactitude possible. S’agissant d’une huile végétale de coco pure et non raffinée,
                sa consistance peut varier naturellement selon la température ambiante (solide/blanche
                en dessous de 24°C, liquide/limpide au-dessus) sans constituer un défaut ni altérer
                sa qualité.
              </p>
              <p>
                Nos offres sont valables dans la limite des stocks disponibles en temps réel. En cas
                d’indisponibilité exceptionnelle après validation, le service client informe
                immédiatement l’acheteur pour convenir d’un délai de réapprovisionnement, d’un format
                alternatif ou d’un remboursement intégral.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">4. Prix et frais de livraison</h2>
              <p>
                Les prix sont indiqués en Francs CFA (FCFA / XOF), toutes taxes comprises, hors frais
                de livraison. Les frais de livraison démarrent{' '}
                <strong>à partir de {formatFcfa(minFee)}</strong> selon la zone géographique au Bénin
                et sont clairement affichés dans le récapitulatif avant la confirmation définitive de
                la commande.
              </p>
              <p>
                {settings.companyLegalName} se réserve le droit de modifier ses tarifs à tout moment ;
                toutefois, les articles sont facturés sur la base des prix en vigueur au moment de la
                validation de la commande.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                5. Commande, suivi et facturation
              </h2>
              <p>
                Le client sélectionne ses produits et formats, renseigne ses coordonnées exactes
                (nom, téléphone béninois joignable, ville, quartier et adresse précise) et valide sa
                commande. Un numéro de commande unique (ex : <code>AUR-YYYYMMDD-XXXX</code>) est
                immédiatement généré, permettant de suivre l’avancement et de télécharger la facture
                officielle depuis la page{' '}
                <Link to="/suivi" className="text-[#143628] underline font-semibold">
                  Suivi de commande
                </Link>
                .
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                6. Modalités de paiement sécurisé (FeexPay Bénin)
              </h2>
              <p>
                Le règlement s’effectue en ligne en toute sécurité via la passerelle agréée{' '}
                <strong>FeexPay Bénin</strong> par <strong>MTN Mobile Money</strong>,{' '}
                <strong>Moov Money</strong> ou <strong>Celtiis Cash</strong>.
              </p>
              <p>
                Chaque transaction est vérifiée directement côté serveur auprès de FeexPay avant
                confirmation définitive de la commande. Les stocks sont réservés pendant l’initiation
                du paiement et libérés automatiquement en cas d’échec ou d’annulation.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                7. Livraison et transfert des risques
              </h2>
              <p>
                Les commandes sont livrées à l’adresse indiquée par le client au Bénin (livraison à
                partir de {formatFcfa(minFee)}) ou retirées au siège de Zogbohouè sur rendez-vous.
                Le client s’engage à fournir des informations exactes et à rester joignable par
                téléphone. Les risques de perte ou d’endommagement sont transférés au client dès la
                remise physique des produits. Les détails complets figurent sur notre page{' '}
                <Link to="/livraison-retours" className="text-[#143628] underline font-semibold">
                  Livraison & Retours
                </Link>
                .
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                8. Réclamations, retours et remboursements
              </h2>
              <p>
                Toute réclamation relative à un flacon endommagé, manquant ou non conforme doit être
                formulée dans les <strong>48 heures suivant la réception</strong> auprès de notre
                service client ({settings.contactPhone} ou <strong>{settings.contactEmail}</strong>)
                avec le numéro de commande et une preuve visuelle. Pour des raisons d’hygiène et de
                sécurité alimentaire/cosmétique, les produits ouverts ou descellés ne peuvent être
                repris.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">9. Propriété intellectuelle</h2>
              <p>
                La marque <strong>{settings.brandName}</strong>, son logo officiel, ses
                photographies, affiches, textes, visuels et éléments graphiques demeurent la
                propriété exclusive de {settings.companyLegalName}. Toute reproduction, copie ou
                exploitation non autorisée est strictement interdite.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                10. Droit applicable et litiges
              </h2>
              <p>
                Les présentes CGV sont soumises au droit de la République du Bénin et aux actes
                uniformes OHADA en vigueur. En cas de différend, une solution amiable sera recherchée
                en priorité en écrivant à <strong>{settings.contactEmail}</strong>. À défaut
                d’accord amiable, les juridictions compétentes de Cotonou seront seules compétentes.
              </p>
            </section>
          </div>
        )}

        {/* ===================== POLITIQUE DE CONFIDENTIALITÉ ===================== */}
        {type === 'privacy' && (
          <div className="space-y-6 text-sm text-[#4A5851] leading-relaxed">
            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                1. Responsable du traitement
              </h2>
              <p>
                La protection de votre vie privée est une priorité pour{' '}
                <strong>{settings.companyLegalName}</strong> (marque{' '}
                <strong>{settings.brandName}</strong>), située à {settings.address}, {settings.city},{' '}
                {settings.country} (IFU : {settings.companyIfu} — RCCM : {settings.companyRccm}).
                Pour toute question relative à vos données personnelles, vous pouvez nous contacter à{' '}
                <strong>{settings.contactEmail}</strong> ou au {settings.contactPhone}.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                2. Données personnelles collectées
              </h2>
              <p>
                Nous collectons uniquement les données strictement nécessaires au bon fonctionnement
                de la boutique et à l’exécution de vos commandes :
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Identité et contact</strong> : nom complet, numéro de téléphone béninois,
                  adresse email (facultative lors de la commande ou fournie via le formulaire de
                  contact).
                </li>
                <li>
                  <strong>Livraison et facturation</strong> : ville, quartier, adresse de livraison,
                  instructions utiles au livreur, historique de commandes et montants facturés.
                </li>
                <li>
                  <strong>Données techniques</strong> : journaux de sécurité serveur, contenu du
                  panier stocké localement sur votre appareil.
                </li>
              </ul>
              <p className="p-3.5 rounded-xl bg-[#F6F0E6] border border-[#E7DFD1] text-xs text-[#143628]">
                <ShieldCheck className="w-4 h-4 inline mr-1.5 text-[#9D7C36]" />
                <strong>Sécurité Mobile Money</strong> : {settings.brandName} ne collecte ni ne
                stocke jamais votre code PIN MTN Mobile Money, Moov Money ou Celtiis Cash. Le
                paiement est traité directement via l’infrastructure sécurisée FeexPay.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">3. Finalités du traitement</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>Enregistrement, préparation, suivi et livraison de vos commandes.</li>
                <li>
                  Vérification sécurisée des paiements Mobile Money auprès de FeexPay et lutte contre
                  la fraude ou les doubles débits.
                </li>
                <li>Émission des factures légales et respect des obligations comptables.</li>
                <li>
                  Réponse à vos demandes de renseignements via le formulaire de contact, email ou
                  WhatsApp.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                4. Partage des données & confidentialité
              </h2>
              <p>
                Vos données personnelles ne sont <strong>jamais vendues, louées ni cédées</strong> à
                des fins publicitaires. Elles sont uniquement accessibles, dans la stricte limite de
                leurs missions, à :
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>L’équipe habilitée de {settings.companyLegalName}.</li>
                <li>
                  Notre prestataire de paiement <strong>FeexPay</strong> (numéro de téléphone et
                  référence de transaction pour exécuter le paiement Mobile Money).
                </li>
                <li>
                  Nos livreurs et transporteurs partenaires (nom, téléphone et adresse pour assurer
                  l’acheminement du colis).
                </li>
                <li>
                  Notre service technique d’acheminement d’emails et d’hébergement sécurisé.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                5. Durée de conservation & sécurité
              </h2>
              <p>
                Les données liées aux commandes et factures sont conservées pendant la durée légale
                applicable en matière commerciale et fiscale au Bénin. Les messages envoyés via le
                formulaire de contact sont conservés le temps nécessaire au suivi de votre demande.
              </p>
              <p>
                Nous mettons en œuvre des mesures techniques de protection avancées : connexions
                chiffrées HTTPS, hachage sécurisé des mots de passe, protection anti-CSRF, validation
                stricte des requêtes et contrôle d’accès par rôle.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                6. Cookies et stockage local
              </h2>
              <p>
                Le site utilise uniquement des traceurs techniques essentiels : sauvegarde de votre
                panier sur votre navigateur (<code>localStorage</code>) et cookies de session/sécurité
                nécessaires à l’authentification. Aucun cookie publicitaire tiers invasif n’est
                déposé.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                7. Vos droits (Code du Numérique du Bénin)
              </h2>
              <p>
                Conformément à la Loi n° 2017-20 portant Code du Numérique en République du Bénin,
                vous disposez d’un droit d’accès, de rectification, de mise à jour, d’opposition et
                d’effacement de vos données personnelles. Pour exercer vos droits, écrivez-nous à{' '}
                <strong>{settings.contactEmail}</strong> en précisant votre nom et le numéro de
                téléphone concerné. Nous nous engageons à répondre dans un délai maximum de 30 jours.
                Vous disposez également d’un droit de recours auprès de l’Autorité de Protection des
                Données Personnelles (APDP) du Bénin.
              </p>
            </section>
          </div>
        )}

        {/* ===================== LIVRAISON & RETOURS ===================== */}
        {type === 'shipping' && (
          <div className="space-y-6 text-sm text-[#4A5851] leading-relaxed">
            <div className="p-5 rounded-2xl bg-[#F6F0E6] border border-[#C6A45B]/40 flex items-start gap-3.5">
              <Truck className="w-6 h-6 text-[#143628] shrink-0 mt-0.5" />
              <div>
                <div className="font-display text-xl font-semibold text-[#143628]">
                  Livraison rapide partout au Bénin à partir de {formatFcfa(minFee)}
                </div>
                <p className="text-xs text-[#4A5851] mt-1">
                  Expédition express à Cotonou et Abomey-Calavi, et acheminement sécurisé vers
                  Porto-Novo, Ouidah, Sèmè-Podji, Bohicon, Abomey et Parakou.
                </p>
              </div>
            </div>

            <section className="space-y-3">
              <h2 className="font-display text-2xl text-[#143628]">
                1. Grille des zones, tarifs et délais indicatifs
              </h2>
              <p>
                Les frais de livraison démarrent <strong>à partir de {formatFcfa(minFee)}</strong> et
                sont calculés automatiquement selon votre zone au moment du passage en caisse :
              </p>

              {deliveryZones.length > 0 ? (
                <div className="overflow-x-auto rounded-2xl border border-[#E7DFD1]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#143628] text-[#F6F0E6] uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Ville</th>
                        <th className="px-4 py-3">Quartiers / Zone</th>
                        <th className="px-4 py-3">Délai estimé</th>
                        <th className="px-4 py-3 text-right">Tarif</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E9DC] bg-white">
                      {deliveryZones.map((zone) => (
                        <tr key={zone.id} className="hover:bg-[#FBF8F3]">
                          <td className="px-4 py-3 font-semibold text-[#143628]">{zone.city}</td>
                          <td className="px-4 py-3 text-[#4A5851]">{zone.district}</td>
                          <td className="px-4 py-3 text-[#5B6861]">{zone.estimatedDelay}</td>
                          <td className="px-4 py-3 text-right font-bold text-[#9D7C36]">
                            {formatFcfa(zone.feeFcfa)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Cotonou — Zogbo / Zogbohouè / Ménontin / Kindonou</strong> : 500 FCFA
                    (1h à 2h)
                  </li>
                  <li>
                    <strong>Cotonou — Autres quartiers</strong> : 1 000 à 1 200 FCFA (2h à 5h)
                  </li>
                  <li>
                    <strong>Abomey-Calavi</strong> : 1 200 à 1 500 FCFA (2h à 24h)
                  </li>
                  <li>
                    <strong>Sèmè-Podji, Porto-Novo, Ouidah</strong> : 2 000 FCFA (4h à 24h)
                  </li>
                  <li>
                    <strong>Bohicon / Abomey</strong> : 2 500 FCFA (24h à 48h)
                  </li>
                  <li>
                    <strong>Parakou & Nord Bénin</strong> : 3 000 FCFA (24h à 48h via compagnie
                    express)
                  </li>
                </ul>
              )}
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                2. Traitement des commandes & retrait au siège
              </h2>
              <p>
                Dès confirmation de votre paiement Mobile Money (FeexPay), votre commande est
                préparée avec soin et emballée pour éviter tout choc ou fuite pendant le transport.
                Notre livreur vous appelle systématiquement avant son passage.
              </p>
              <p>
                Vous pouvez également demander le <strong>retrait direct au siège AURIE</strong>{' '}
                (sur confirmation préalable via WhatsApp au {settings.contactPhone}) à l’adresse :{' '}
                <strong>
                  {settings.address}, {settings.city}, {settings.country}
                </strong>
                .
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">3. Suivi de votre colis</h2>
              <p>
                À chaque étape (<em>Confirmée → En préparation → Expédiée → Livrée</em>), vous
                pouvez consulter l’avancement en temps réel sur notre page{' '}
                <Link to="/suivi" className="text-[#143628] underline font-semibold">
                  Suivi Commande
                </Link>{' '}
                à l’aide de votre numéro de commande et de votre numéro de téléphone.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-2xl text-[#143628]">
                4. Conditions de retour, d’échange et de remboursement
              </h2>
              <p>
                La satisfaction et la sécurité de nos clients sont essentielles. Nous vous invitons à
                vérifier votre commande dès la remise par le livreur.
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Délai de réclamation</strong> : vous disposez de{' '}
                  <strong>48 heures après la livraison</strong> pour signaler un flacon endommagé,
                  fuyant ou une erreur de format.
                </li>
                <li>
                  <strong>Conditions d’acceptation</strong> : pour des raisons strictes d’hygiène
                  alimentaire et cosmétique, seuls les produits <strong>non ouverts</strong>, encore
                  scellés dans leur emballage d’origine, ou présentant un défaut constaté à la
                  réception sont éligibles à un échange ou remboursement.
                </li>
                <li>
                  <strong>Procédure simple</strong> : envoyez votre numéro de commande ainsi qu’une
                  photo du produit concerné par WhatsApp au <strong>{settings.contactPhone}</strong>{' '}
                  ou par email à <strong>{settings.contactEmail}</strong>.
                </li>
                <li>
                  <strong>Remboursement / Échange</strong> : après validation par notre service
                  client, l’échange est réexpédié en priorité ou le remboursement est effectué via
                  Mobile Money sous <strong>72 heures ouvrées</strong>.
                </li>
              </ul>
            </section>
          </div>
        )}

        {/* Pied de document légal */}
        <footer className="pt-6 border-t border-[#EFE8DA] flex flex-wrap items-center justify-between gap-4 text-xs text-[#5B6861]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#9D7C36]" />
              {settings.contactEmail}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#9D7C36]" />
              {settings.contactPhone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#9D7C36]" />
              Zogbohouè, Cotonou
            </span>
          </div>
          <Link
            to="/contact"
            className="font-semibold text-[#143628] hover:text-[#9D7C36] underline"
          >
            Nous contacter →
          </Link>
        </footer>
      </article>
    </div>
  );
}
