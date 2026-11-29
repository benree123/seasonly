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
