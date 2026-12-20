export interface SimulatorStage {
  id: number;
  label: string;
}

export const SIMULATOR_SAMPLE_INPUT =
  'I need an online fashion store for my clothing brand. Customers should be able to browse products, add them to their cart, pay online and track orders. I want the website to look premium and work properly on mobile. My target launch is within two months.';

export const SIMULATOR_STAGES: SimulatorStage[] = [
  { id: 1, label: 'Reading client conversation' },
  { id: 2, label: 'Extracting requirements' },
  { id: 3, label: 'Classifying information' },
  { id: 4, label: 'Identifying missing details' },
  { id: 5, label: 'Preparing structured brief' },
];

export const SIMULATOR_RESULTS = {
  confirmed: [
    'Fashion e-commerce website',
    'Product catalogue',
    'Shopping cart',
    'Online payment requirement',
    'Order tracking',
    'Mobile responsiveness',
  ],
  needsClarification: [
    'Payment gateway selection',
    'Hosting provider',
    'Product categories and filters',
    'Exact budget',
    'Whether product reviews are required',
  ],
  suggestedQuestions: [
    'Which payment gateway would you prefer?',
    'Have you selected a hosting provider?',
    'What is the confirmed project budget?',
    'Who will provide product images and descriptions?',
  ],
  briefTabs: {
    Overview:
      'Urban Aura is launching a mobile-first online fashion storefront within a two-month target window, supporting catalogue browsing, cart, online checkout, and order tracking.',
    Requirements:
      'Confirmed: Product catalogue, shopping cart, online payment, order tracking, mobile responsiveness. Pending: Payment gateway, hosting provider, category taxonomy.',
    Clarifications:
      'Open: (1) Preferred payment gateway, (2) Hosting provider, (3) Confirmed budget, (4) Ownership of product photography and copy.',
    Deliverables:
      'Phase 1: Discovery & Architecture Sign-Off • Phase 2: Storefront UI & Catalogue • Phase 3: Checkout, Order Tracking & QA.',
  },
} as const;

export type SorterColumn = 'confirmed' | 'needs_clarification' | 'missing';

export interface SorterCardItem {
  id: string;
  title: string;
  column: SorterColumn;
}

export const INITIAL_SORTER_CARDS: SorterCardItem[] = [
  { id: 'c1', title: 'Online fashion store', column: 'confirmed' },
  { id: 'c2', title: 'Product catalogue', column: 'confirmed' },
  { id: 'c3', title: 'Mobile responsiveness', column: 'confirmed' },
  { id: 'c4', title: 'Payment gateway selection', column: 'needs_clarification' },
  { id: 'c5', title: 'Product review functionality', column: 'needs_clarification' },
  { id: 'c6', title: 'Hosting provider', column: 'missing' },
  { id: 'c7', title: 'Final project budget', column: 'missing' },
  { id: 'c8', title: 'Launch deadline', column: 'confirmed' },
];

export interface ClarityCondition {
  id: string;
  label: string;
  points: number;
  explanation: string;
}

export const CLARITY_BASE_SCORE = 42;

export const CLARITY_CONDITIONS: ClarityCondition[] = [
  {
    id: 'budget',
    label: 'Confirm budget',
    points: 14,
    explanation: 'Budget confirmation unlocks scope prioritization and vendor selection.',
  },
  {
    id: 'timeline',
    label: 'Confirm timeline',
    points: 10,
    explanation: 'Fixed launch milestones allow realistic sprint capacity planning.',
  },
  {
    id: 'gateway',
    label: 'Select payment gateway',
    points: 12,
    explanation: 'Gateway choice defines checkout API integration and compliance scope.',
  },
  {
    id: 'hosting',
    label: 'Confirm hosting provider',
    points: 10,
    explanation: 'Hosting decision establishes deployment, SSL, and scaling baselines.',
  },
  {
    id: 'questions',
    label: 'Resolve open questions',
    points: 12,
    explanation: 'Resolving stakeholder ambiguities removes downstream rework risk.',
  },
];

export const BRIEF_PREVIEW_TABS = [
  {
    key: 'Overview',
    heading: 'Executive Overview',
    meta: 'Urban Aura • E-Commerce Storefront',
    body: 'Urban Aura requires a premium, mobile-responsive fashion e-commerce platform enabling customers to browse collections, manage a shopping cart, complete online payments, and track order fulfillment. Target launch is within two months.',
  },
  {
    key: 'Requirements',
    heading: 'Structured Requirements',
    meta: '6 Confirmed • 5 Needs Clarification',
    body: 'Confirmed functional scope includes product catalogue, shopping cart, online checkout, and order tracking. Non-functional baseline requires responsive mobile-first layouts. Payment gateway, hosting, and product review scope remain pending.',
  },
  {
    key: 'Scope',
    heading: 'Scope & Boundaries',
    meta: 'In-Scope vs. Pending Decisions',
    body: 'In-Scope: Storefront UI, catalogue filtering, cart & checkout, order status tracking. Out-of-Scope (unless clarified): Multi-currency tax engine, native mobile apps, third-party ERP inventory sync.',
  },
  {
    key: 'Timeline',
    heading: 'Target Timeline',
    meta: '8-Week Delivery Window',
    body: 'Weeks 1–2: Discovery, clarifications & design system. Weeks 3–5: Catalogue, cart & payment integration. Weeks 6–7: Order tracking, mobile QA & content population. Week 8: Launch readiness & handover.',
  },
  {
    key: 'Deliverables',
    heading: 'Key Deliverables',
    meta: '3 Milestone Packages',
    body: '1. Signed-off Project Brief & Architecture Spec. 2. Responsive Storefront & Checkout Application. 3. QA Verification Report, Deployment Runbook & Admin Handover.',
  },
] as const;

export const WORKFLOW_TIMELINE_STEPS = [
  {
    num: '01',
    title: 'INPUT',
    desc: 'Client conversations, emails and documents.',
  },
  {
    num: '02',
    title: 'EXTRACTION',
    desc: 'Identify project goals, requirements, deadlines and constraints.',
  },
  {
    num: '03',
    title: 'CLASSIFICATION',
    desc: 'Separate confirmed, unclear and missing information.',
  },
  {
    num: '04',
    title: 'CLARIFICATION',
    desc: 'Generate meaningful questions and resolve uncertainty.',
  },
  {
    num: '05',
    title: 'STRUCTURED BRIEF',
    desc: 'Create an organised, actionable project document.',
  },
] as const;

export const MISSING_INFO_ITEMS = [
  {
    id: 'm1',
    title: 'No payment gateway selected',
    impact: 'Affects integration decisions, implementation effort and delivery planning.',
  },
  {
    id: 'm2',
    title: 'No hosting provider confirmed',
    impact: 'Impacts deployment architecture, SSL setup, and recurring infrastructure costs.',
  },
  {
    id: 'm3',
    title: 'Budget is not final',
    impact: 'Prevents accurate scope trade-offs between custom features and off-the-shelf tools.',
  },
  {
    id: 'm4',
    title: 'Product content ownership is unclear',
    impact: 'Launch timelines slip if product photography and copywriting are not assigned.',
  },
  {
    id: 'm5',
    title: 'No acceptance criteria defined',
    impact: 'Creates ambiguity around what constitutes a completed deliverable at sign-off.',
  },
] as const;
