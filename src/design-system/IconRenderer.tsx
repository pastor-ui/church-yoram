import React from "react";
import {
  BookCheck,
  BookOpen,
  Cake,
  Calendar,
  Church,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Globe,
  HeartHandshake,
  Landmark,
  Link2,
  Music,
  Phone,
  Radio,
  Sparkles,
  Tv,
  Users,
  Video,
  Youtube,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  "book-open": BookOpen,
  users: Users,
  "book-check": BookCheck,
  youtube: Youtube,
  "file-text": FileText,
  "heart-handshake": HeartHandshake,
  cake: Cake,
  "clipboard-check": ClipboardCheck,
  globe: Globe,
  landmark: Landmark,
  sparkles: Sparkles,
  calendar: Calendar,
  church: Church,
  phone: Phone,
  music: Music,
  video: Video,
  tv: Tv,
  radio: Radio,
  link: Link2,
  "external-link": ExternalLink,
};

export function IconRenderer({
  name,
  className = "w-5 h-5",
}: {
  name?: string;
  className?: string;
}) {
  const key = (name || "sparkles").trim().toLowerCase();
  const Icon = ICON_MAP[key] || Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}
