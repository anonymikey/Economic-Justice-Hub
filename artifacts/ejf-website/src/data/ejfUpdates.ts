export type EJFUpdate = {
  date: string;
  category: "Giving" | "Experience" | "Access";
  title: string;
  summary: string;
  details: string;
  icon: string;
  accent: string;
};

// Keep this feed limited to changes visitors, members, and donors can experience.
export const ejfUpdates: EJFUpdate[] = ([
  {
    date: "2026-12-09",
    category: "Giving",
    title: "Giving is now easier",
    summary: "You can start a donation without entering an email address.",
    details: "Email remains available for donors who want to share it, while Paystack checkout continues to work securely when the field is left blank.",
    icon: "✦",
    accent: "#d4a017",
  },
  {
    date: "2026-12-09",
    category: "Experience",
    title: "Payment choices are clearer",
    summary: "Paystack is now the simple first choice for global donations.",
    details: "Kenya-only M-Pesa appears when it is needed as a local fallback, so donors see the right option without unnecessary choices.",
    icon: "↗",
    accent: "#2a78b8",
  },
  {
    date: "2026-12-09",
    category: "Access",
    title: "Payment availability is easier to understand",
    summary: "Clear guidance now appears when global payments are temporarily unavailable.",
    details: "The donation experience explains when global payments will return and keeps local Kenya payment guidance separate.",
    icon: "◌",
    accent: "#2e9b72",
  },
] as EJFUpdate[]).sort((a, b) => b.date.localeCompare(a.date));
