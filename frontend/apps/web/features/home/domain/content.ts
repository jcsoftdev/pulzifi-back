/**
 * Home page copy. Adapted from the CMS landing content (features/cms/seed.ts)
 * into the section structure of the code-built home page.
 */

export const NAV_LINKS = [
  {
    label: 'Product',
    href: '/#ai-intelligence',
  },
  {
    label: 'How it works',
    href: '/#how-it-works',
  },
  {
    label: 'Use cases',
    href: '/#use-cases',
  },
  {
    label: 'Pricing',
    href: '/pricing',
  },
  {
    label: 'Contact',
    href: '/contact',
  },
] as const

export const CTA = {
  primaryLabel: 'Start Monitoring Free',
  primaryHref: '/register',
  signinLabel: 'Sign in',
  signinHref: '/login',
} as const

export const HERO = {
  eyebrow: 'AI-powered competitive intelligence',
  eyebrowSuffix: 'for global teams',
  headlineStart: 'Know before your',
  headlineEnd: 'competitors',
  headlineHighlight: 'move.',
  subheadline:
    'Pulzifi monitors any website 24/7 and turns raw changes into strategic intelligence, so you react first, win more, and stop losing deals to competitors you didn’t see coming.',
  secondaryLabel: 'See how it works',
  secondaryHref: '#how-it-works',
  riskNote: 'No credit card required · 14-day free trial · Cancel anytime',
} as const

export const CHANNELS = {
  label: 'Alerts where your team already works',
} as const

export const HOW_IT_WORKS = {
  eyebrow: 'How it works',
  headlineStart: 'From URL to',
  headlineEnd: 'strategic action',
  subheadline:
    'Three steps. Zero complexity. Intelligence that actually moves the needle for your business.',
  steps: [
    {
      icon: 'link',
      title: 'Paste any URL',
      description: 'Competitor sites, pricing pages, job boards, regulatory portals, news sources.',
    },
    {
      icon: 'rules',
      title: 'Set your rules',
      description: 'Check every 5 minutes to once a month, and choose what to track.',
    },
    {
      icon: 'ai',
      title: 'Get AI intelligence',
      description: 'What changed, why it matters, and what action to take.',
    },
    {
      icon: 'alerts',
      title: 'Get notified your way',
      description: 'Email, Slack, SMS, webhook, or Teams, tagged by importance.',
    },
  ],
  faqLabel: 'FAQ',
} as const

export const AI_INTELLIGENCE = {
  eyebrow: 'AI Intelligence',
  headlineStart: 'Other tools say what changed.',
  headlineEnd: 'We tell you',
  headlineHighlight: 'what to do.',
  subheadline:
    'Every change Pulzifi detects gets analyzed by AI trained for business strategy. You get context, recommended actions, and opportunity scoring, not a screenshot with a timestamp.',
  secondaryLabel: 'View pricing',
  secondaryHref: '#pricing',
  lenses: [
    {
      icon: 'marketing',
      title: 'Marketing Lens',
      description:
        'Understand messaging shifts, new USPs, and how their positioning is evolving to counter yours.',
    },
    {
      icon: 'pricing',
      title: 'Pricing Strategy',
      description:
        'Get instant analysis of competitor price moves with recommended responses for your own pricing.',
    },
    {
      icon: 'opportunity',
      title: 'Business Opportunity Radar',
      description:
        'AI identifies market gaps and openings the moment they appear in competitor activity.',
    },
    {
      icon: 'risk',
      title: 'Risk Alerts',
      description:
        'Compliance changes, regulatory updates, and legal risks flagged before they become expensive problems.',
    },
  ],
} as const

export const DEMO = {
  site: 'competitor.com/pricing',
  insightTitle: 'AI Insight, Live',
  insightBadge: 'Processing',
  change: 'Pro plan reduced from $89 → $69/month',
  analysis:
    'This 22% price cut signals a demand generation push, likely targeting your customer base. Recommended action: reinforce your ROI messaging within 48 hours.',
  actions: [
    'Share to Slack',
    'Mark as priority',
  ],
} as const

export const USE_CASES = {
  id: 'use-cases',
  headline: 'Built for teams who',
  headlineHighlight: 'can’t afford to be second.',
  subheadline: 'From solo founders to enterprise teams, across 205+ industries worldwide.',
  items: [
    {
      icon: 'founder',
      title: 'Solo Founders',
      tagline: 'Your tech & competitors, in focus',
      description:
        'For founders who need better insights into their direct competitors and the technology they compete on.',
    },
    {
      icon: 'ecommerce',
      title: 'E-commerce Brands',
      tagline: 'Prices, products & promos',
      description:
        'Monitor competitor product pages, pricing, and promotions. React to price drops and inventory changes before your competitors capture the sale.',
    },
    {
      icon: 'agency',
      title: 'Marketing Agencies',
      tagline: 'Every client site, watched',
      description:
        'Monitor all client websites automatically. Know instantly when copy changes, tracking breaks, or unexpected updates go live across your entire portfolio.',
    },
    {
      icon: 'saas',
      title: 'SaaS & Product Teams',
      tagline: 'Pricing, features & positioning',
      description:
        'Know when competitors update pricing pages, launch new features, or pivot positioning. Detect product launches before they’re announced publicly.',
    },
  ],
} as const

export const PRICING = {
  eyebrow: 'Pricing',
  headlineStart: 'Transparent pricing.',
  headlineHighlight: 'Zero surprises.',
  subheadline: 'No contracts. Cancel anytime. Start monitoring in under 60 seconds.',
  monthlyLabel: 'Monthly',
  annualLabel: 'Annual',
  note: 'No credit card required to start · Cancel anytime · 14-day free trial on all plans',
  compareLabel: 'Pricing details & FAQ',
  compareHref: '/pricing',
} as const

export const PRICING_PAGE = {
  eyebrow: 'Pricing',
  headlineStart: 'Simple,',
  headlineHighlight: 'transparent pricing.',
  subheadline:
    'Choose a plan that fits your business needs and budget. No hidden fees, no surprises, just straightforward pricing.',
} as const

export type FaqContent = {
  eyebrow: string
  headlineStart: string
  headlineEnd: string
  subheadline: string
  items: readonly {
    question: string
    answer: string
  }[]
}

export const PRICING_FAQ: FaqContent = {
  eyebrow: 'FAQ',
  headlineStart: 'Pricing',
  headlineEnd: 'questions',
  subheadline: 'What to know about plans, billing, and your data.',
  items: [
    {
      question: 'What is Pulzifi and how does it work?',
      answer:
        'Pulzifi is a platform that tracks changes across websites, competitor pages, news sources, and industry portals in real time. Add the pages you care about, choose your tracking preferences, and receive instant alerts with AI-generated insights.',
    },
    {
      question: 'What types of changes can Pulzifi detect?',
      answer:
        'Content updates, real estate price changes, marketing campaign updates, news releases, SEO changes, product launches, and policy changes, plus AI-driven business insights on audience shifts and industry trends.',
    },
    {
      question: 'How is Pulzifi different from other website monitoring tools?',
      answer:
        'Pulzifi goes beyond basic alerts. It provides AI summaries and recommendations, industry-specific templates, white-label options, and strategy-focused insights instead of raw notifications.',
    },
    {
      question: 'Do you offer a free trial?',
      answer:
        'Yes, all plans include a 14-day free trial. No credit card required to start. You’ll have full access to the plan’s features so you can test Pulzifi on your real competitors and pages before committing.',
    },
    {
      question: 'How secure is my data with Pulzifi?',
      answer:
        'Enterprise-level security and privacy best practices. Data is encrypted in transit and at rest, authentication is secure, role-based access and audit logs are available, and we never share your data with third parties.',
    },
  ],
}

export const FAQ: FaqContent = {
  eyebrow: 'FAQ',
  headlineStart: 'Frequently asked',
  headlineEnd: 'questions',
  subheadline: 'Everything you need to know before you start monitoring.',
  items: [
    {
      question: 'How is Pulzifi different from tools like Hexowatch or Visualping?',
      answer:
        'Traditional monitoring tools tell you something changed. Pulzifi tells you what it means for your business. Every alert comes with AI-powered analysis, the strategic context, recommended actions, and business opportunity scoring. It’s the difference between a smoke alarm and a fire safety system.',
    },
    {
      question: 'Can Pulzifi monitor pages behind login walls or JavaScript apps?',
      answer:
        'Yes. Pulzifi supports JavaScript-rendered SPAs, dynamic content, and select login-gated pages. Our crawler is built to handle modern web infrastructure that simple ping-based tools can’t reach.',
    },
    {
      question: 'How fast are alerts delivered?',
      answer:
        'On the Professional plan, you can set monitoring frequency as often as every 5 minutes. Alerts are delivered via your chosen channel (email, Slack, SMS, Teams, Telegram, or webhook) typically within 2–3 minutes of the change being detected.',
    },
    {
      question: 'Is my data secure?',
      answer:
        'Enterprise-level security. All data is encrypted in transit and at rest. We support role-based access controls, audit logs, and secure cloud infrastructure. We never sell or share your monitored data with third parties, ever.',
    },
    {
      question: 'Do you offer a free trial?',
      answer:
        'Yes, all plans include a 14-day free trial. No credit card required to start. You’ll have full access to the plan’s features so you can test Pulzifi on your real competitors and pages before committing.',
    },
    {
      question: 'What industries does Pulzifi work best for?',
      answer:
        'Pulzifi is active across 205+ industries, from e-commerce and SaaS to real estate, law, finance, PR, and compliance. The AI insight engine is trained to understand business context across all major verticals, so recommendations are relevant to your specific situation.',
    },
  ],
} as const

export const CONTACT = {
  eyebrow: 'Contact',
  headlineStart: 'Get in',
  headlineHighlight: 'touch.',
  subheadline: 'Questions about plans, enterprise, or integrations? We’re here to help.',
  email: 'support@pulzifi.com',
  responseTime: 'Within one business day',
  location: 'Boise, ID',
  topics: [
    'Sales & plans',
    'Enterprise',
    'Support',
    'Partnerships',
  ],
} as const

export const FINAL_CTA = {
  headlineStart: 'Stop reacting. Start',
  headlineHighlight: 'winning.',
  subtext: 'No credit card required · 14-day free trial · Cancel anytime',
  secondaryLabel: 'Talk to our team',
  secondaryHref: '/contact',
} as const

export const FOOTER = {
  tagline: 'Built for teams who can’t afford to be second.',
  groups: [
    {
      heading: 'Product',
      links: [
        {
          label: 'How it works',
          href: '/#how-it-works',
        },
        {
          label: 'Use cases',
          href: '/#use-cases',
        },
        {
          label: 'Pricing',
          href: '/pricing',
        },
      ],
    },
    {
      heading: 'Company',
      links: [
        {
          label: 'Contact',
          href: '/contact',
        },
        {
          label: 'Blog',
          href: '/blog',
        },
      ],
    },
    {
      heading: 'Legal',
      links: [
        {
          label: 'Privacy Policy',
          href: '/privacy',
        },
        {
          label: 'Terms of Service',
          href: '/terms',
        },
        {
          label: 'Security',
          href: '/security',
        },
      ],
    },
  ],
  social: [
    {
      platform: 'twitter',
      label: 'Pulzifi on X (Twitter)',
      href: 'https://twitter.com/pulzifi',
    },
    {
      platform: 'linkedin',
      label: 'Pulzifi on LinkedIn',
      href: 'https://linkedin.com/company/pulzifi',
    },
  ],
} as const
