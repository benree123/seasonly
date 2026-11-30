// Frequently asked questions, shared by the homepage and the /faq page.
// Keep answers in sync with lib/plans.ts and lib/fees.ts if prices or fees change.

export type Faq = { q: string; a: string; home?: boolean };
export type FaqGroup = { title: string; icon: string; items: Faq[] };

export const FAQ_GROUPS: FaqGroup[] = [
  {
    title: "Getting started",
    icon: "👋",
    items: [
      {
        q: "What is Seasonly?",
        a: "Seasonly is one app for outdoor home care all year: snow removal in winter and lawn and yard care in summer. We match Canadian homeowners with vetted, insured local companies, show an upfront price before you book, and let you track the crew live.",
        home: true,
      },
      {
        q: "Where is Seasonly available?",
        a: "Seasonly is built for Canada, with prices in Canadian dollars and GST/HST on every invoice. We're starting city by city, so availability depends on how many verified companies serve your area.",
      },
      {
        q: "How do I book a service?",
        a: "Create an account, choose a plan, then tap \"New request\". Pick the service, your property size and timing, add a photo if you like, and you'll see an upfront price range right away. Local companies send quotes, and some can be booked instantly.",
        home: true,
      },
    ],
  },
  {
    title: "Plans & payment",
    icon: "💳",
    items: [
      {
        q: "How much does Seasonly cost?",
        a: "Plans are $29/month for Summer, $29/month for Winter, or $49/month for Both seasons. Homeowners on a plan (Seasonly Plus) get 5% off every job in their season. You pay each company's quoted price for the work itself.",
        home: true,
      },
      {
        q: "Do I pay before or after the job?",
        a: "Your payment is secured before the job and charged after it. When you book, the job price (plus tax) is reserved on your card, so the company knows the job is paid for. The money is only actually charged once the crew uploads a before-and-after photo and you approve the work. If something isn't right, report a problem instead and you won't be charged yet.",
        home: true,
      },
      {
        q: "What does \"reserved on your card\" mean?",
        a: "It's a temporary hold, like the one a hotel or gas pump places. The amount may show as \"pending\" on your bank app, but it isn't taken from your account. When you approve the finished job it becomes a normal charge. If the job is cancelled, the hold is released and disappears, usually within a few business days depending on your bank.",
      },
      {
        q: "What if I cancel a booking?",
        a: "You can cancel for free until the crew is on the way, and the reserved amount is released right away. Once the crew is on the way, use \"Report a problem\" if something has gone wrong.",
      },
      {
        q: "Can I tip the crew?",
        a: "Yes. When you approve a job you can add a 10%, 15% or 20% tip, or no tip. 100% of tips go to the company.",
      },
      {
        q: "Can I cancel or change my plan?",
        a: "Any time, from the Plans page. If you cancel, you keep your perks until the end of the month you've already paid for. If you switch plans, your next bill is adjusted for the days used.",
      },
      {
        q: "Do I get receipts for taxes?",
        a: "Yes. Every payment creates a printable invoice showing the job price, GST/HST, tip and total. You can also download your full history as a CSV from the Billing page.",
      },
    ],
  },
  {
    title: "Weather features",
    icon: "🌨️",
    items: [
      {
        q: "What is Storm Autopilot?",
        a: "Set a snowfall trigger once, for example \"clear my driveway when 5 cm or more is forecast\". When the forecast passes it, Seasonly posts the job for you with an upfront price, so crews are lined up before the snow stops. You can also have it request salting before a freeze-thaw turns melting snow into ice. It's included with the Winter and Both plans.",
        home: true,
      },
      {
        q: "What is the Slip-and-Fall Shield?",
        a: "For every winter job, Seasonly records the time and weather when it was requested, when the crew arrived and when the work was done, alongside the before-and-after photos. You can print it as a PDF. In Canada property owners can be responsible for slips on snow and ice, so it's useful proof for your records or your insurer.",
      },
      {
        q: "What is Grass Clock?",
        a: "Grass Clock uses temperature and rainfall to estimate how fast your lawn is growing this week, then suggests how often to mow and when to aerate, fertilize or do a fall cleanup.",
      },
    ],
  },
  {
    title: "Trust & safety",
    icon: "🛡️",
    items: [
      {
        q: "How are companies vetted?",
        a: "Companies must upload proof of insurance and a business licence or registration number. Our team reviews every document before a company gets the Verified badge, and companies with consistently low ratings stop receiving jobs.",
        home: true,
      },
      {
        q: "What if I'm not happy with the work?",
        a: "Tap \"Report a problem\" on the job page before approving payment. The company can re-do the work or refund you. If you can't agree, the Seasonly team reviews the photos and records and makes the final call. That's the Seasonly Guarantee.",
      },
      {
        q: "Is my personal information safe?",
        a: "Your contact details are only shared with a company after you book it. Card payments are handled by Stripe, so we never see your full card number. Crew location is only shared while a job is in progress. See our Privacy Policy for details.",
      },
    ],
  },
  {
    title: "For companies",
    icon: "🏢",
    items: [
      {
        q: "How do companies make money on Seasonly?",
        a: "You set your own prices and get matched with customers nearby. Seasonly keeps 12% of the job price, or just 8% with a Seasonly Pro plan. Tips and GST/HST go to you, and payouts go straight to your bank account through Stripe.",
      },
      {
        q: "What do I need to join as a company?",
        a: "A Seasonly Pro plan, a company profile (services, equipment, crew size and service area), proof of insurance, a business licence or registration number, and a bank account for payouts.",
      },
      {
        q: "Can I work in both seasons?",
        a: "Yes. Choose the Both plan to get snow jobs in winter and landscaping jobs in summer, so your crew stays busy all year. Storm Radar on your dashboard shows how many Autopilot jobs are likely in your area before a storm hits.",
      },
    ],
  },
];

export const HOME_FAQS = FAQ_GROUPS.flatMap((g) => g.items).filter((f) => f.home);

// ---------- Français (Canada) ----------
export const FAQ_GROUPS_FR: FaqGroup[] = [
  {
    title: "Pour commencer",
    icon: "👋",
    items: [
      {
        q: "Qu'est-ce que Seasonly?",
        a: "Seasonly est une seule application pour l'entretien extérieur toute l'année : le déneigement en hiver et l'entretien de pelouse et de terrain en été. Nous mettons en relation les propriétaires canadiens avec des entreprises locales vérifiées et assurées, nous affichons un prix à l'avance et vous pouvez suivre l'équipe en direct.",
        home: true,
      },
      {
        q: "Où Seasonly est-il offert?",
        a: "Seasonly est conçu pour le Canada, avec des prix en dollars canadiens et la TPS/TVH sur chaque facture. Nous lançons ville par ville, donc la disponibilité dépend du nombre d'entreprises vérifiées dans votre secteur.",
      },
      {
        q: "Comment réserver un service?",
        a: "Créez un compte, choisissez un forfait, puis touchez « Nouvelle demande ». Choisissez le service, la taille de votre propriété et le moment, ajoutez une photo si vous le souhaitez, et vous verrez tout de suite une fourchette de prix. Les entreprises locales vous envoient des soumissions, et certaines peuvent être réservées instantanément.",
        home: true,
      },
    ],
  },
  {
    title: "Forfaits et paiement",
    icon: "💳",
    items: [
      {
        q: "Combien coûte Seasonly?",
        a: "Les forfaits coûtent 29 $/mois pour l'été, 29 $/mois pour l'hiver ou 49 $/mois pour les deux saisons. Les propriétaires abonnés (Seasonly Plus) obtiennent 5 % de rabais sur chaque travail de leur saison. Vous payez le prix soumis par l'entreprise pour le travail lui-même.",
        home: true,
      },
      {
        q: "Est-ce que je paie avant ou après le travail?",
        a: "Votre paiement est garanti avant le travail et prélevé après. Quand vous réservez, le prix du travail (plus les taxes) est réservé sur votre carte, pour que l'entreprise sache que le travail est payé. L'argent n'est réellement prélevé qu'une fois que l'équipe a téléversé une photo avant-après et que vous avez approuvé le travail. Si quelque chose ne va pas, signalez un problème et vous ne serez pas facturé tout de suite.",
        home: true,
      },
      {
        q: "Que veut dire « réservé sur votre carte »?",
        a: "C'est une retenue temporaire, comme celle d'un hôtel ou d'une pompe à essence. Le montant peut apparaître « en attente » dans votre application bancaire, mais il n'est pas retiré de votre compte. Quand vous approuvez le travail terminé, il devient un paiement normal. Si le travail est annulé, la retenue est libérée et disparaît, habituellement en quelques jours ouvrables selon votre banque.",
      },
      {
        q: "Et si j'annule une réservation?",
        a: "Vous pouvez annuler gratuitement jusqu'à ce que l'équipe soit en route, et le montant réservé est libéré immédiatement. Une fois l'équipe en route, utilisez « Signaler un problème » si quelque chose ne va pas.",
      },
      {
        q: "Puis-je laisser un pourboire à l'équipe?",
        a: "Oui. Au moment d'approuver le travail, vous pouvez ajouter un pourboire de 10 %, 15 % ou 20 %, ou aucun. 100 % des pourboires vont à l'entreprise.",
      },
      {
        q: "Puis-je annuler ou changer mon forfait?",
        a: "En tout temps, à partir de la page Forfaits. Si vous annulez, vous gardez vos avantages jusqu'à la fin du mois déjà payé. Si vous changez de forfait, votre prochaine facture est ajustée selon les jours utilisés.",
      },
      {
        q: "Est-ce que je reçois des reçus pour les impôts?",
        a: "Oui. Chaque paiement crée une facture imprimable indiquant le prix du travail, la TPS/TVH, le pourboire et le total. Vous pouvez aussi télécharger tout votre historique en CSV depuis la page Facturation.",
      },
    ],
  },
  {
    title: "Fonctions météo",
    icon: "🌨️",
    items: [
      {
        q: "Qu'est-ce que le Pilote tempête (Storm Autopilot)?",
        a: "Fixez une seule fois un seuil de neige, par exemple « déneiger mon entrée quand 5 cm ou plus sont prévus ». Quand les prévisions dépassent ce seuil, Seasonly publie la demande pour vous avec un prix à l'avance, pour que les équipes soient prêtes avant la fin de la neige. Il peut aussi demander l'épandage de sel avant qu'un gel-dégel transforme la neige fondante en glace. Inclus dans les forfaits Hiver et Deux saisons.",
        home: true,
      },
      {
        q: "Qu'est-ce que le Bouclier anti-chute (Slip-and-Fall Shield)?",
        a: "Pour chaque travail d'hiver, Seasonly enregistre l'heure et la météo au moment de la demande, à l'arrivée de l'équipe et à la fin du travail, avec les photos avant-après. Vous pouvez l'imprimer en PDF. Au Canada, les propriétaires peuvent être tenus responsables des chutes sur la neige et la glace : c'est une preuve utile pour vos dossiers ou votre assureur.",
      },
      {
        q: "Qu'est-ce que l'Horloge à gazon (Grass Clock)?",
        a: "L'Horloge à gazon utilise la température et la pluie pour estimer la vitesse de pousse de votre pelouse cette semaine, puis suggère à quelle fréquence tondre et quand aérer, fertiliser ou faire le nettoyage d'automne.",
      },
    ],
  },
  {
    title: "Confiance et sécurité",
    icon: "🛡️",
    items: [
      {
        q: "Comment les entreprises sont-elles vérifiées?",
        a: "Les entreprises doivent téléverser une preuve d'assurance et un numéro de permis ou d'enregistrement d'entreprise. Notre équipe examine chaque document avant d'accorder le badge Vérifiée, et les entreprises qui ont constamment de mauvaises évaluations cessent de recevoir des travaux.",
        home: true,
      },
      {
        q: "Et si je ne suis pas satisfait du travail?",
        a: "Touchez « Signaler un problème » sur la page du travail avant d'approuver le paiement. L'entreprise peut refaire le travail ou vous rembourser. Si vous ne vous entendez pas, l'équipe Seasonly examine les photos et les dossiers et prend la décision finale. C'est la Garantie Seasonly.",
      },
      {
        q: "Mes renseignements personnels sont-ils protégés?",
        a: "Vos coordonnées ne sont transmises à une entreprise qu'après votre réservation. Les paiements par carte sont traités par Stripe : nous ne voyons jamais votre numéro de carte complet. La position de l'équipe n'est partagée que pendant le travail. Consultez notre Politique de confidentialité pour les détails.",
      },
    ],
  },
  {
    title: "Pour les entreprises",
    icon: "🏢",
    items: [
      {
        q: "Comment les entreprises gagnent-elles de l'argent sur Seasonly?",
        a: "Vous fixez vos propres prix et êtes jumelé avec des clients près de chez vous. Seasonly garde 12 % du prix du travail, ou seulement 8 % avec un forfait Seasonly Pro. Les pourboires et la TPS/TVH vous reviennent, et les versements vont directement dans votre compte bancaire par Stripe.",
      },
      {
        q: "De quoi ai-je besoin pour m'inscrire comme entreprise?",
        a: "Un forfait Seasonly Pro, un profil d'entreprise (services, équipement, taille de l'équipe et secteur desservi), une preuve d'assurance, un numéro de permis ou d'enregistrement d'entreprise et un compte bancaire pour les versements.",
      },
      {
        q: "Puis-je travailler pendant les deux saisons?",
        a: "Oui. Choisissez le forfait Deux saisons pour recevoir des travaux de déneigement en hiver et d'aménagement paysager en été, pour garder votre équipe occupée toute l'année. Le Radar tempête de votre tableau de bord indique combien de travaux du Pilote tempête sont probables dans votre secteur avant une tempête.",
      },
    ],
  },
];

export const HOME_FAQS_FR = FAQ_GROUPS_FR.flatMap((g) => g.items).filter((f) => f.home);
export const faqGroupsFor = (locale: string) => (locale === "fr" ? FAQ_GROUPS_FR : FAQ_GROUPS);
export const homeFaqsFor = (locale: string) => (locale === "fr" ? HOME_FAQS_FR : HOME_FAQS);
