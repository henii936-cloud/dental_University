import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Swords, X, Loader2, Users, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

export default function BattleLobby() {
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || '1v1';
  const difficulty = searchParams.get('difficulty') || 'medium';

  const [waitTime, setWaitTime] = useState(0);
  const [phase, setPhase] = useState<'searching' | 'creating' | 'found'>('searching');
  const [tips] = useState([
    '⚡ Faster correct answers earn bonus points',
    '🎯 Focus: no penalty for wrong answers in battle',
    '🔥 Win streaks boost your ELO faster',
    '🧠 Read carefully — speed matters but accuracy wins',
    '👑 Beating higher-rated opponents gives more ELO',
  ]);
  const [tipIdx, setTipIdx] = useState(0);
  const [profile, setProfile] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const { user } = useAuth();
  const navigate = useNavigate();
  const creatingRef = useRef(false);
  const cancelledRef = useRef(false);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (!user) return;
    
    const initializeLobby = async () => {
      setLoadingProfile(true);
      
      // Fetch profile
      const { data: prof } = await supabase.from('profiles').select('*').eq('user_id', user.id).single();
      
      // Handle department string to ID mapping if needed (consistent with Exams.tsx)
      let deptId = null;
      if (prof?.education_type === 'university' && prof?.department) {
        const { data: depts } = await supabase.from('departments').select('id, name');
        deptId = depts?.find(d => 
          d.name.toLowerCase() === prof.department.toLowerCase()
        )?.id || null;
      }
      
      const enrichedProfile = { 
        ...prof, 
        deptId, 
        stream: prof?.stream || null,
        academic_year: prof?.academic_year || null 
      };
      
      setProfile(enrichedProfile);
      setLoadingProfile(false);
      
      await joinQueue(enrichedProfile);
      subscribeQueue();
    };

    initializeLobby();

    const poll = setInterval(() => { if (!creatingRef.current && profile) checkForOpponent(); }, 2500);
    const clock = setInterval(() => setWaitTime(t => t + 1), 1000);
    const tipTimer = setInterval(() => setTipIdx(i => (i + 1) % tips.length), 4000);

    return () => {
      cancelledRef.current = true;
      clearInterval(poll);
      clearInterval(clock);
      clearInterval(tipTimer);
      if (channelRef.current) channelRef.current.unsubscribe();
      removeFromQueue();
    };
  }, [user]);

  async function joinQueue(p: any) {
    if (!user || !p) return;
    const { data: elo } = await (supabase as any).from('user_elo').select('rating').eq('user_id', user.id).single();
    await (supabase as any).from('battle_queue').upsert({
      user_id: user.id, 
      mode, 
      difficulty,
      elo_rating: elo?.rating ?? 1000,
      matched_battle_id: null,
      joined_at: new Date().toISOString(),
      education_type: p.education_type,
      stream: p.stream,
      department_id: p.deptId,
      academic_year: p.academic_year
    });
  }

  function subscribeQueue() {
    if (!user) return;
    channelRef.current = supabase
      .channel(`queue-watch-${user.id}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'battle_queue',
        filter: `user_id=eq.${user.id}`,
      } as any, (payload: any) => {
        if (payload.new.matched_battle_id && !cancelledRef.current) {
          setPhase('found');
          setTimeout(() => navigate(`/battle/${payload.new.matched_battle_id}`), 900);
        }
      })
      .subscribe();
  }

  async function checkForOpponent() {
    if (!user || creatingRef.current || cancelledRef.current) return;

    // Check if we've already been matched
    const { data: me } = await (supabase as any).from('battle_queue').select('matched_battle_id').eq('user_id', user.id).single();
    if (me?.matched_battle_id) {
      setPhase('found');
      setTimeout(() => navigate(`/battle/${me.matched_battle_id}`), 900);
      return;
    }

    // Find opponent matching academic context
    const { data: opponents } = await (supabase as any)
      .from('battle_queue').select('*')
      .neq('user_id', user.id)
      .eq('mode', mode)
      .eq('education_type', profile.education_type)
      .is('matched_battle_id', null)
      .filter('stream', profile.stream ? 'eq' : 'is', profile.stream)
      .filter('department_id', profile.deptId ? 'eq' : 'is', profile.deptId)
      .filter('academic_year', profile.academic_year ? 'eq' : 'is', profile.academic_year)
      .order('joined_at', { ascending: true })
      .limit(1);

    if (opponents?.length > 0 && !creatingRef.current && !cancelledRef.current) {
      creatingRef.current = true;
      setPhase('creating');
      await createBattle(opponents[0]);
    }
  }

  async function createBattle(opponent: any) {
    if (!user || cancelledRef.current) return;
    try {
      // Create battle room with academic parameters
      const { data: battle, error: bErr } = await (supabase as any)
        .from('battles')
        .insert({ 
          mode, 
          difficulty, 
          question_count: 10, 
          time_per_question: 15,
          education_type: profile.education_type,
          stream: profile.stream,
          department_id: profile.deptId,
          academic_year: profile.academic_year
        })
        .select().single();
      if (bErr || !battle) { creatingRef.current = false; return; }

      // Add both players
      const { error: pErr } = await (supabase as any).from('battle_players').insert([
        { battle_id: battle.id, user_id: user.id },
        { battle_id: battle.id, user_id: opponent.user_id },
      ]);
      if (pErr) {
        await (supabase as any).from('battles').delete().eq('id', battle.id);
        creatingRef.current = false;
        return;
      }

      // Pick relevant questions from the exams pool
      // We join through exams to match education_type, academic_year, and department
      const { data: examsInScope } = await supabase
        .from('exams')
        .select('id')
        .eq('education_type', profile.education_type)
        .eq('academic_year', profile.academic_year)
        .filter('department_id', profile.deptId ? 'eq' : 'is', profile.deptId)
        .filter('stream', profile.stream ? 'eq' : 'is', profile.stream);
        
      const examIds = examsInScope?.map(e => e.id) || [];
      
      if (examIds.length === 0) {
        // Fallback to general pool if no specific exams match (sanity check)
        const { data: fallBackPool } = await (supabase as any)
          .from('exam_questions')
          .select('id')
          .limit(10);
        await (supabase as any).from('battle_questions').insert(
          fallBackPool?.map((q: any, i: number) => ({ battle_id: battle.id, question_index: i, question_id: q.id }))
        );
      } else {
        const { data: pool } = await (supabase as any)
          .from('exam_questions')
          .select('id')
          .in('exam_id', examIds)
          .limit(300);
          
        if (!pool?.length) { creatingRef.current = false; return; }

        const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 10);
        await (supabase as any).from('battle_questions').insert(
          shuffled.map((q: any, i: number) => ({ battle_id: battle.id, question_index: i, question_id: q.id }))
        );
      }

      // Set battle to 'starting'
      await (supabase as any).from('battles').update({ status: 'starting' }).eq('id', battle.id);

      // Notify opponent via their queue record
      await (supabase as any).from('battle_queue')
        .update({ matched_battle_id: battle.id }).eq('user_id', opponent.user_id);

      // Remove self from queue
      await (supabase as any).from('battle_queue').delete().eq('user_id', user.id);

      if (!cancelledRef.current) {
        setPhase('found');
        setTimeout(() => navigate(`/battle/${battle.id}`), 900);
      }
    } catch (err) {
      console.error('createBattle error', err);
      creatingRef.current = false;
    }
  }

  async function removeFromQueue() {
    if (!user) return;
    await (supabase as any).from('battle_queue').delete().eq('user_id', user.id);
  }

  async function handleCancel() {
    cancelledRef.current = true;
    channelRef.current?.unsubscribe();
    await removeFromQueue();
    navigate('/battle');
  }

  const labelMap: Record<string, string> = { '1v1': '1v1 Battle', group: 'Group Battle', survival: 'Survival' };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-card rounded-3xl border border-border shadow-2xl p-10 w-full max-w-md text-center"
      >
        {/* Pulsing icon */}
        <div className="relative w-24 h-24 mx-auto mb-8">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shadow-xl shadow-red-500/30">
            <Swords className="w-12 h-12 text-white" />
          </div>
          {phase === 'searching' && <>
            <motion.div animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }} transition={{ duration: 1.6, repeat: Infinity }}
              className="absolute inset-0 rounded-full border-2 border-red-500" />
            <motion.div animate={{ scale: [1, 1.9, 1], opacity: [0.3, 0, 0.3] }} transition={{ duration: 1.6, repeat: Infinity, delay: 0.4 }}
              className="absolute inset-0 rounded-full border-2 border-orange-400" />
          </>}
        </div>

        <AnimatePresence mode="wait">
          {phase === 'found' ? (
            <motion.div key="found" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <div className="text-5xl mb-3">⚔️</div>
              <h2 className="font-display text-2xl font-bold text-green-500 mb-1">Opponent Found!</h2>
              <p className="text-muted-foreground">Loading battle arena…</p>
            </motion.div>
          ) : (
            <motion.div key="searching" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <h2 className="font-display text-2xl font-bold mb-2">
                {phase === 'creating' ? 'Setting up arena…' : 'Finding Opponent'}
              </h2>
              <div className="flex items-center justify-center gap-2 text-muted-foreground text-sm mb-2">
                <span className="px-3 py-1 rounded-full bg-muted font-medium capitalize">{labelMap[mode]}</span>
                <span className="px-3 py-1 rounded-full bg-muted font-medium capitalize">{difficulty}</span>
              </div>

              {/* Dots animation */}
              <div className="flex justify-center gap-2 my-5">
                {[0, 1, 2].map(i => (
                  <motion.div key={i}
                    animate={{ scale: [1, 1.6, 1], opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.22 }}
                    className="w-3 h-3 rounded-full bg-primary" />
                ))}
              </div>

              <div className="flex items-center justify-center gap-2 text-muted-foreground text-sm mb-6">
                <Clock className="w-4 h-4" />
                <span>{waitTime}s elapsed</span>
              </div>

              {/* Tip carousel */}
              <div className="bg-muted/50 rounded-xl p-4 mb-6 min-h-[52px] flex items-center justify-center">
                <AnimatePresence mode="wait">
                  <motion.p key={tipIdx} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    className="text-sm text-muted-foreground">
                    {tips[tipIdx]}
                  </motion.p>
                </AnimatePresence>
              </div>

              <Button variant="outline" className="w-full" onClick={handleCancel}>
                <X className="w-4 h-4 mr-2" /> Cancel
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
