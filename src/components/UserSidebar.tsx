import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap, Home, BookOpen, BarChart3, CreditCard, Settings,
  LogOut, X, Trophy, Users, Bookmark, Shield, ChevronDown, ChevronRight,
  Swords, Star, UserCircle2, Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useAdmin } from "@/hooks/useAdmin";

interface NavItem {
  icon: React.ElementType;
  label: string;
  href: string;
}

const topNav: NavItem[] = [
  { icon: Home,     label: "Dashboard",       href: "/dashboard" },
  { icon: BookOpen, label: "My Exams",         href: "/exams" },
];

const bottomNav: NavItem[] = [
  { icon: Bookmark, label: "Saved Questions",  href: "/saved-questions" },
  { icon: BarChart3,label: "Performance",      href: "/performance" },
  { icon: CreditCard,label: "Payments",        href: "/payments" },
  { icon: Users,    label: "Referrals",        href: "/referrals" },
  { icon: Settings, label: "Settings",         href: "/settings" },
];

const competitionNav: NavItem[] = [
  { icon: Swords,   label: 'Battle Mode',  href: '/battle' },
  { icon: Trophy,   label: 'Leaderboard',  href: '/leaderboard' },
  { icon: Users,    label: 'My Groups',    href: '/groups' },
];


interface UserSidebarProps {
  open: boolean;
  onClose: () => void;
}

export function UserSidebar({ open, onClose }: UserSidebarProps) {
  const { profile, signOut } = useAuth();
  const { isAdmin } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();

  const [competitionOpen, setCompetitionOpen] = useState(
    competitionNav.some((i) => location.pathname.startsWith(i.href))
  );

  const isActive = (href: string) => location.pathname === href;
  const isCompetitionActive = competitionNav.some((i) =>
    location.pathname.startsWith(i.href)
  );

  const displayName = profile?.full_name || "Student";
  const initials = displayName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-foreground/20 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-50
          w-72 bg-card border-r border-border flex flex-col
          transform transition-transform duration-300
          ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Logo */}
        <div className="flex items-center justify-between p-6 border-b border-border flex-shrink-0">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="font-display font-bold text-xl">MockPrep</span>
          </Link>
          <button className="lg:hidden p-2 rounded-lg hover:bg-muted" onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 overflow-y-auto space-y-1">
          {/* Top nav items */}
          {topNav.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${
                isActive(item.href)
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {item.label}
            </Link>
          ))}

          {/* ── Competition Section ── */}
          <div className="pt-3 border-t border-border/50 mt-2">
            <button
              onClick={() => setCompetitionOpen((v) => !v)}
              className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                isCompetitionActive
                  ? "text-amber-500 bg-amber-500/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4" />
                <span className="uppercase tracking-wider text-xs font-bold">Competition</span>
              </div>
              {competitionOpen ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {competitionOpen && (
                <motion.div
                  key="competition-items"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="ml-3 pl-3 border-l-2 border-border mt-1 space-y-1">
                    {competitionNav.map((item) => (
                      <Link
                        key={item.href}
                        to={item.href}
                        className={`flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-all text-sm ${
                          isActive(item.href)
                            ? "bg-amber-500/10 text-amber-500"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        <item.icon className="w-4 h-4 flex-shrink-0" />
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom nav items */}
          <div className="pt-2">
            {bottomNav.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${
                  isActive(item.href)
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {item.label}
              </Link>
            ))}
          </div>

          {/* Admin Panel (if admin) */}
          {isAdmin && (
            <Link
              to="/admin"
              className="flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all text-muted-foreground hover:bg-muted hover:text-foreground mt-2"
            >
              <Shield className="w-5 h-5 flex-shrink-0" />
              Admin Panel
            </Link>
          )}
        </nav>

        {/* User footer */}
        <div className="p-4 border-t border-border flex-shrink-0">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center flex-shrink-0">
              <span className="font-bold text-primary text-sm">{initials}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold truncate text-sm">{displayName}</div>
              <div className="text-xs text-muted-foreground capitalize truncate">
                {profile?.education_type === "high_school"
                  ? `Grade ${profile?.academic_year}`
                  : profile?.stream?.replace(/_/g, " ") || "Student"}
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-foreground"
            onClick={handleSignOut}
          >
            <LogOut className="w-4 h-4 mr-3" />
            Sign Out
          </Button>
        </div>
      </aside>
    </>
  );
}
