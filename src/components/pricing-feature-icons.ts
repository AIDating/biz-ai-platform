import {
  BarChart3,
  CalendarDays,
  Clapperboard,
  Code2,
  LayoutDashboard,
  MessagesSquare,
  PhoneCall,
  Bell,
  BellRing,
  Bot,
  Calendar,
  CalendarCheck,
  CreditCard,
  Globe,
  Megaphone,
  MessageCircle,
  Rocket,
  Send,
  Share2,
  Shield,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

/** Icon keys stored on each homepage plan feature. */
export const PRICING_FEATURE_ICONS = {
  messageCircle: MessageCircle,
  calendar: Calendar,
  bell: Bell,
  globe: Globe,
  sparkles: Sparkles,
  users: Users,
  calendarCheck: CalendarCheck,
  share2: Share2,
  bot: Bot,
  megaphone: Megaphone,
  barChart3: BarChart3,
  send: Send,
  shield: Shield,
  creditCard: CreditCard,
  bellRing: BellRing,
  rocket: Rocket,
  layoutDashboard: LayoutDashboard,
  clapperboard: Clapperboard,
  messagesSquare: MessagesSquare,
  calendarDays: CalendarDays,
  code2: Code2,
  phoneCall: PhoneCall,
} satisfies Record<string, LucideIcon>;

export type PricingFeatureIcon = keyof typeof PRICING_FEATURE_ICONS;

export function pricingFeatureIcon(key: string): LucideIcon | null {
  if (key in PRICING_FEATURE_ICONS) return PRICING_FEATURE_ICONS[key as PricingFeatureIcon];
  return null;
}
