import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Swords, Users, Timer, Menu, Crown, Shield, Star, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserSidebar } from '@/components/UserSidebar';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

type Mode = '1v1' | 'group' | 'survival';
type Difficulty = 'easy' | 'medium' | 'hard';

interface EloData { rating: number; wins: number; losses: number; draws: number; }

const MODES = [
  {
    id: '1v1' as Mode,
    icon: Swords,
    label: '1v1 Battle',
    desc: 'Duel a random opponent in real-time. 10 questions, 15 seconds each.',
    gradient: 'from-red-500 to-orange-500',
    badge: 'Live',
    disabled: false,
  },
  {
    id: 'group' as Mode,
    icon: Users,
    label: 'Group Battle',
    desc: 'Team up and compete together. Coming soon.',
    gradient: 'from-blue-500 to-cyan-500',
    badge: 'Soon',
    disabled: true,
  },
  {
    id: 'survival' as Mode,
    icon: Timer,
    label: 'Survival',
    desc: 'Answer as many questions as you can in 2 minutes.',
    gradient: 'from-purple-500 to-pink-500',
    badge: 'Soon',
    disabled: true,
  },
];

const DIFFICULTIES: { id: Difficulty; label: string; color: string; pts: string }[] = [
  { id: 'easy',   label: 'Easy',   color: 'text-green-500',  pts: '10 base' },
  { id: 'medium', label: 'Medium', color: 'text-yellow-500', pts: '12 base' },
  { id: 'hard',   label: 'Hard',   color: 'text-red-500',    pts: '15 base' },
];

const getEloTier = (r: number) => {
  if (r < 800)  return { label: 'Novice',     icon: '🥉', color: 'text-slate-400' };
  if (r < 1000) return { label: 'Apprentice', icon: '⚔️',  color: 'text-green-400' };
  if (r < 1200) return { label: 'Warrior',    icon: '🛡️',  color: 'text-blue-400' };
  if (r < 1400) return { label: 'Expert',     icon: '⭐',  color: 'text-purple-400' };
  if (r < 1600) return { label: 'Master',     icon: '👑',  color: 'text-orange-400' };
  return              { label: 'Legend',      icon: '🔥',  color: 'text-red-400' };
};

export default function BattleMode() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedMode, setSelectedMode] = useState<Mode>('1v1');
  const [selectedDiff, setSelectedDiff] = useState<Difficulty>('medium');
  const [eloData, setEloData] = useState<EloData | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { if (user) loadElo(); }, [user]);

  async function loadElo() {
    const { data } = await (supabase as any).from('user_elo').select('*').eq('user_id', user!.id).single();
    if (data) setEloData(data);
  }

  const rating = eloData?.rating ?? 1000;
  const tier = getEloTier(rating);
  const winRate = eloData && (eloData.wins + eloData.losses) > 0
    ? `${Math.round(eloData.wins / (eloData.wins + eloData.losses) * 100)}%`
    : '—';

  return (
    <div className="min-h-screen bg-background flex">
      <UserSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center px-4 md:px-8 h-16 gap-4">
            <button className="lg:hidden p-2" onClick={() => setSidebarOpen(true)}><Menu className="w-6 h-6" /></button>
            <h1 className="font-display text-xl font-semibold flex items-center gap-2">
              <Swords className="w-5 h-5 text-red-500" /> Battle Mode
            </h1>
          </div>
        </header>

        <div className="p-4 md:p-8 max-w-4xl mx-auto">
          {/* ELO Banner */}
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-card via-card to-muted rounded-2xl border border-border p-6 mb-8 flex items-center gap-6">
            <div className="text-5xl">{tier.icon}</div>
            <div className="flex-1">
              <div className={`text-xs font-bold uppercase tracking-widest mb-1 ${tier.color}`}>{tier.label}</div>
              <div className="font-display text-4xl font-black tabular-nums">{rating} <span className="text-lg font-normal text-muted-foreground">ELO</span></div>
              <div className="text-sm text-muted-foreground mt-1">
                {eloData ? `${eloData.wins}W · ${eloData.losses}L · ${eloData.draws}D` : 'No battles yet — start your first match!'}
              </div>
            </div>
            <div className="hidden sm:block text-right">
              <div className="text-xs text-muted-foreground mb-1">Win Rate</div>
              <div className="font-display text-3xl font-bold text-primary">{winRate}</div>
            </div>
          </motion.div>

          {/* Mode Selection */}
          <h2 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3">Choose Mode</h2>
          <div className="grid sm:grid-cols-3 gap-4 mb-8">
            {MODES.map((m, i) => (
              <motion.button key={m.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
                disabled={m.disabled}
                onClick={() => !m.disabled && setSelectedMode(m.id)}
                className={`text-left p-5 rounded-2xl border-2 transition-all w-full ${
                  m.disabled ? 'opacity-40 cursor-not-allowed border-border bg-card'
                  : selectedMode === m.id ? 'border-primary bg-primary/5 shadow-lg shadow-primary/10'
                  : 'border-border bg-card hover:border-primary/40'
                }`}>
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${m.gradient} flex items-center justify-center mb-3 shadow-lg`}>
                  <m.icon className="w-6 h-6 text-white" />
                </div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-bold">{m.label}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                    m.badge === 'Live' ? 'bg-green-500/20 text-green-500' : 'bg-muted text-muted-foreground'
                  }`}>{m.badge}</span>
                </div>
                <p className="text-sm text-muted-foreground">{m.desc}</p>
              </motion.button>
            ))}
          </div>

          {/* Difficulty */}
          <h2 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3">Difficulty</h2>
          <div className="flex gap-3 mb-8">
            {DIFFICULTIES.map(d => (
              <button key={d.id} onClick={() => setSelectedDiff(d.id)}
                className={`flex-1 p-4 rounded-xl border-2 transition-all text-center ${
                  selectedDiff === d.id ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40'
                }`}>
                <div className={`font-bold text-lg ${d.color}`}>{d.label}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{d.pts}</div>
              </button>
            ))}
          </div>

          {/* CTA */}
          <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
            <Button
              className="w-full h-16 text-xl font-bold bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 text-white shadow-xl shadow-red-500/30 border-0"
              onClick={() => navigate(`/battle/lobby?mode=${selectedMode}&difficulty=${selectedDiff}`)}>
              <Swords className="w-6 h-6 mr-2" /> Find Match
            </Button>
          </motion.div>

          {/* Scoring info */}
          <div className="mt-6 p-5 rounded-2xl bg-muted/50 border border-border">
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">⚡ Scoring Formula</div>
            <div className="grid grid-cols-3 gap-3 text-sm text-center">
              <div className="bg-card p-3 rounded-xl border border-border">
                <div className="text-green-500 font-bold text-lg">+10–15</div>
                <div className="text-xs text-muted-foreground">Correct</div>
              </div>
              <div className="bg-card p-3 rounded-xl border border-border">
                <div className="text-amber-500 font-bold text-lg">+0→5</div>
                <div className="text-xs text-muted-foreground">Speed Bonus</div>
              </div>
              <div className="bg-card p-3 rounded-xl border border-border">
                <div className="text-muted-foreground font-bold text-lg">0</div>
                <div className="text-xs text-muted-foreground">Wrong</div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-center">
              Speed bonus = (remaining time / total time) × 5 · ELO changes after each match
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
