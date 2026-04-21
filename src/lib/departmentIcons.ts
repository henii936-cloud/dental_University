import {
  Monitor,         // Computer Science, IT, Software
  Calculator,      // Mathematics, Statistics
  FlaskConical,    // Chemistry, Biology, Medicine
  Atom,            // Physics, Engineering
  HeartPulse,      // Medicine, Health, Nursing
  Stethoscope,     // Medical, Clinical, Health Science
  Scale,           // Law, Legal
  Landmark,        // Economics, Finance, Accounting, Business
  TrendingUp,      // Marketing, Management
  Globe,           // Geography, International, Political
  BookText,        // Literature, Language, Linguistics
  GanttChart,      // Architecture, Urban Planning
  Wrench,          // Mechanical Engineering
  Zap,             // Electrical Engineering
  Network,         // Networking, Telecommunications
  Leaf,            // Agriculture, Environmental Science
  Palette,         // Art, Design, Fine Arts
  Microscope,      // Biotechnology, Lab Science
  Brain,           // Psychology, Cognitive Science
  ShieldCheck,     // Defense, Security, Military Science
  Layers,          // Geology, Earth Science
  Factory,         // Industrial Engineering
  Plane,           // Aerospace, Aviation
  Ship,            // Marine Science
  Church,          // Theology, Religion
  LucideIcon,
} from 'lucide-react';

interface DeptStyle {
  icon: LucideIcon;
  color: string;          // Tailwind text + bg combo
  gradient: string;       // For card gradient bg
}

const keywordMap: Array<{ keywords: string[]; style: DeptStyle }> = [
  {
    keywords: ['computer', 'software', 'information technology', 'it ', ' it', 'computing', 'informatics', 'programming', 'data science', 'artificial intelligence', 'ai', 'cyber'],
    style: { icon: Monitor, color: 'text-blue-500 bg-blue-500/10', gradient: 'from-blue-500 to-cyan-500' },
  },
  {
    keywords: ['math', 'statistic', 'calculus', 'algebra'],
    style: { icon: Calculator, color: 'text-violet-500 bg-violet-500/10', gradient: 'from-violet-500 to-purple-500' },
  },
  {
    keywords: ['chemistry', 'chemical'],
    style: { icon: FlaskConical, color: 'text-orange-500 bg-orange-500/10', gradient: 'from-orange-500 to-amber-500' },
  },
  {
    keywords: ['physics', 'mechanical engineering', 'civil engineering', 'structural', 'engineering', 'material'],
    style: { icon: Atom, color: 'text-cyan-500 bg-cyan-500/10', gradient: 'from-cyan-500 to-sky-500' },
  },
  {
    keywords: ['medical', 'medicine', 'clinical', 'surgery', 'physician', 'doctor'],
    style: { icon: Stethoscope, color: 'text-red-500 bg-red-500/10', gradient: 'from-red-500 to-rose-500' },
  },
  {
    keywords: ['health', 'nursing', 'pharmacy', 'paramedic', 'midwifery', 'public health', 'anesthesia'],
    style: { icon: HeartPulse, color: 'text-pink-500 bg-pink-500/10', gradient: 'from-pink-500 to-rose-400' },
  },
  {
    keywords: ['psychology', 'cognitive', 'psychiatry', 'counseling'],
    style: { icon: Brain, color: 'text-fuchsia-500 bg-fuchsia-500/10', gradient: 'from-fuchsia-500 to-pink-500' },
  },
  {
    keywords: ['law', 'legal', 'jurisprudence'],
    style: { icon: Scale, color: 'text-amber-600 bg-amber-600/10', gradient: 'from-amber-600 to-yellow-500' },
  },
  {
    keywords: ['economics', 'finance', 'accounting', 'business', 'commerce', 'banking'],
    style: { icon: Landmark, color: 'text-emerald-600 bg-emerald-600/10', gradient: 'from-emerald-600 to-green-500' },
  },
  {
    keywords: ['marketing', 'management', 'human resource', 'mba', 'supply chain', 'logistics'],
    style: { icon: TrendingUp, color: 'text-lime-600 bg-lime-600/10', gradient: 'from-lime-500 to-green-500' },
  },
  {
    keywords: ['geography', 'geopolitics', 'international', 'political science', 'diplomacy', 'social science', 'sociology', 'anthropology', 'history'],
    style: { icon: Globe, color: 'text-teal-500 bg-teal-500/10', gradient: 'from-teal-500 to-cyan-400' },
  },
  {
    keywords: ['literature', 'language', 'linguistics', 'english', 'amharic', 'arabic', 'communication'],
    style: { icon: BookText, color: 'text-indigo-500 bg-indigo-500/10', gradient: 'from-indigo-500 to-blue-500' },
  },
  {
    keywords: ['architecture', 'urban', 'planning', 'construction'],
    style: { icon: GanttChart, color: 'text-slate-500 bg-slate-500/10', gradient: 'from-slate-500 to-zinc-500' },
  },
  {
    keywords: ['mechanical', 'machine', 'manufacturing'],
    style: { icon: Wrench, color: 'text-zinc-500 bg-zinc-500/10', gradient: 'from-zinc-500 to-gray-500' },
  },
  {
    keywords: ['electrical', 'electronic', 'power', 'electric'],
    style: { icon: Zap, color: 'text-yellow-500 bg-yellow-500/10', gradient: 'from-yellow-400 to-orange-400' },
  },
  {
    keywords: ['network', 'telecom', 'wireless', 'communication engineering'],
    style: { icon: Network, color: 'text-sky-500 bg-sky-500/10', gradient: 'from-sky-500 to-blue-400' },
  },
  {
    keywords: ['agriculture', 'natural resource', 'environmental', 'ecology', 'forestry', 'animal science', 'plant'],
    style: { icon: Leaf, color: 'text-green-600 bg-green-600/10', gradient: 'from-green-600 to-emerald-500' },
  },
  {
    keywords: ['art', 'design', 'fine art', 'visual', 'painting', 'fashion'],
    style: { icon: Palette, color: 'text-purple-500 bg-purple-500/10', gradient: 'from-purple-500 to-violet-500' },
  },
  {
    keywords: ['biotechnology', 'microbiology', 'laboratory', 'genetics', 'biology'],
    style: { icon: Microscope, color: 'text-green-500 bg-green-500/10', gradient: 'from-green-500 to-teal-500' },
  },
  {
    keywords: ['defense', 'military', 'security', 'police'],
    style: { icon: ShieldCheck, color: 'text-gray-600 bg-gray-600/10', gradient: 'from-gray-600 to-slate-500' },
  },
  {
    keywords: ['geology', 'earth science', 'mining', 'petroleum'],
    style: { icon: Layers, color: 'text-stone-500 bg-stone-500/10', gradient: 'from-stone-500 to-amber-700' },
  },
  {
    keywords: ['industrial', 'production', 'factory'],
    style: { icon: Factory, color: 'text-neutral-500 bg-neutral-500/10', gradient: 'from-neutral-500 to-zinc-600' },
  },
  {
    keywords: ['aerospace', 'aviation', 'pilot'],
    style: { icon: Plane, color: 'text-sky-600 bg-sky-600/10', gradient: 'from-sky-600 to-blue-500' },
  },
  {
    keywords: ['marine', 'ocean', 'fishery'],
    style: { icon: Ship, color: 'text-blue-700 bg-blue-700/10', gradient: 'from-blue-700 to-cyan-600' },
  },
  {
    keywords: ['theology', 'religion', 'church', 'islamic', 'divinity'],
    style: { icon: Church, color: 'text-amber-700 bg-amber-700/10', gradient: 'from-amber-700 to-yellow-600' },
  },
];

const defaultStyle: DeptStyle = {
  icon: ShieldCheck,
  color: 'text-indigo-500 bg-indigo-500/10',
  gradient: 'from-indigo-500 to-purple-500',
};

/** Returns icon + color + gradient for a department or subject name */
export function getDeptStyle(name: string): DeptStyle {
  const lower = name.toLowerCase();
  for (const entry of keywordMap) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.style;
    }
  }
  return defaultStyle;
}
