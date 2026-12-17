import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { DailyPlan, OperatingCode, MonthlyPlan, ToolsState, WeeklyPlan } from '@/types/planner';

/**
 * Keeps the Weekly Plan, Monthly Plan and Tools pages in the user's account
 * (they used to live only on the device), and moves work done before sign-up
 * into the new account.
 *
 * The device copy stays the working copy; this hook merges the account copy in
 * on sign-in (newest wins per week/month) and saves changes back a second later.
 */

interface Extras {
  weeklyPlans: Record<string, WeeklyPlan>;
  monthlyPlans: Record<string, MonthlyPlan>;
  tools: ToolsState;
}

interface Options {
  user: { id: string } | null;
  isLocalLoaded: boolean;
  local: Extras;
  applyFromCloud: (patch: Partial<Extras>) => void;
  // Guest work to carry into a new account
  cloudLoaded: boolean;
  localDailyPlans: Record<string, DailyPlan>;
  cloudDailyPlans: Record<string, DailyPlan>;
  saveDailyPlan: (date: string, plan: DailyPlan) => Promise<void>;
  localOperatingCode: OperatingCode;
  cloudOperatingCode: OperatingCode;
  updateOperatingCode: (updates: Partial<OperatingCode>) => Promise<void>;
}

const time = (iso?: string) => (iso ? new Date(iso).getTime() || 0 : 0);

const weeklyToRow = (userId: string, p: WeeklyPlan) => ({
  user_id: userId,
  week_start: p.weekStart,
  objective: p.objective,
  focus_theme: p.focusTheme,
  key_outcomes: p.keyOutcomes,
  appointments: p.appointments,
  notes: p.notes,
  comfort_vs_standards: p.comfortVsStandards,
  sacrifice_momentum: p.sacrificeMomentum,
  updated_at: p.updatedAt || new Date().toISOString(),
});

const monthlyToRow = (userId: string, p: MonthlyPlan) => ({
  user_id: userId,
  month_key: p.monthKey,
  priorities: p.priorities,
  metrics: p.metrics,
  focus: p.focus,
  reflection: p.reflection,
  remove_next: p.removeNext,
  updated_at: p.updatedAt || new Date().toISOString(),
});

const toolsToRow = (userId: string, t: ToolsState) => ({
  user_id: userId,
  time_entries: t.timeEntries,
  distractions: t.distractions,
  morning_routine: t.morningRoutine,
  evening_routine: t.eveningRoutine,
  priority_matrix: t.priorityMatrix,
  updated_at: t.updatedAt || new Date().toISOString(),
});

const hasContent = (p: DailyPlan) =>
  (p.tasks && p.tasks.length > 0) || !!p.intention || !!p.sacrifice || !!p.comfortRefused || !!p.endOfDayReview;

export function useCloudExtras(opts: Options) {
  const { user, isLocalLoaded, local, applyFromCloud } = opts;
  const [ready, setReady] = useState(false);
  const pushed = useRef<Record<string, string>>({});
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userId = user?.id || null;

  // 1. On sign-in: merge account copy with device copy.
  useEffect(() => {
    setReady(false);
    pushed.current = {};
    if (!userId || !isLocalLoaded) return;
    let cancelled = false;

    (async () => {
      try {
        const [w, m, t] = await Promise.all([
          supabase.from('weekly_plans').select('*').eq('user_id', userId).order('week_start', { ascending: false }).limit(60),
          supabase.from('monthly_plans').select('*').eq('user_id', userId).order('month_key', { ascending: false }).limit(24),
          supabase.from('tools_state').select('*').eq('user_id', userId).maybeSingle(),
        ]);
        if (cancelled) return;

        const weekly = { ...local.weeklyPlans };
        for (const r of w.data || []) {
          const cloud: WeeklyPlan = {
            weekStart: r.week_start,
            objective: r.objective || '',
            focusTheme: r.focus_theme || '',
            keyOutcomes: Array.isArray(r.key_outcomes) ? r.key_outcomes : ['', '', ''],
            appointments: r.appointments || '',
            notes: r.notes || '',
            comfortVsStandards: r.comfort_vs_standards || '',
            sacrificeMomentum: r.sacrifice_momentum || '',
            updatedAt: r.updated_at,
          };
          const mine = weekly[cloud.weekStart];
          if (!mine || time(cloud.updatedAt) >= time(mine.updatedAt)) weekly[cloud.weekStart] = cloud;
          pushed.current[`w:${cloud.weekStart}`] = JSON.stringify(weekly[cloud.weekStart]);
        }

        const monthly = { ...local.monthlyPlans };
        for (const r of m.data || []) {
          const cloud: MonthlyPlan = {
            monthKey: r.month_key,
            priorities: Array.isArray(r.priorities) ? r.priorities : ['', '', ''],
            metrics: Array.isArray(r.metrics) ? r.metrics : ['', '', ''],
            focus: r.focus || '',
            reflection: r.reflection || '',
            removeNext: r.remove_next || '',
            updatedAt: r.updated_at,
          };
          const mine = monthly[cloud.monthKey];
          if (!mine || time(cloud.updatedAt) >= time(mine.updatedAt)) monthly[cloud.monthKey] = cloud;
          pushed.current[`m:${cloud.monthKey}`] = JSON.stringify(monthly[cloud.monthKey]);
        }

        let tools = local.tools;
        if (t.data && time(t.data.updated_at) >= time(local.tools.updatedAt)) {
          tools = {
            timeEntries: t.data.time_entries || local.tools.timeEntries,
            distractions: t.data.distractions || [],
            morningRoutine: t.data.morning_routine || local.tools.morningRoutine,
            eveningRoutine: t.data.evening_routine || local.tools.eveningRoutine,
            priorityMatrix: t.data.priority_matrix || local.tools.priorityMatrix,
            updatedAt: t.data.updated_at,
          };
          pushed.current.tools = JSON.stringify(tools);
        }

        applyFromCloud({ weeklyPlans: weekly, monthlyPlans: monthly, tools });
        setReady(true);
      } catch (err) {
        console.error('[cloud extras] load failed', err);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Run once per sign-in, after the device copy has loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isLocalLoaded]);

  // 2. After that: save changed weeks, months and Tools to the account.
  useEffect(() => {
    if (!ready || !userId) return;
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(async () => {
      const weekRows = Object.values(local.weeklyPlans).filter(
        (p) => pushed.current[`w:${p.weekStart}`] !== JSON.stringify(p)
      );
      const monthRows = Object.values(local.monthlyPlans).filter(
        (p) => pushed.current[`m:${p.monthKey}`] !== JSON.stringify(p)
      );
      const toolsChanged = pushed.current.tools !== JSON.stringify(local.tools) && !!local.tools.updatedAt;

      try {
        if (weekRows.length) {
          const { error } = await supabase
            .from('weekly_plans')
            .upsert(weekRows.map((p) => weeklyToRow(userId, p)), { onConflict: 'user_id,week_start' });
          if (!error) weekRows.forEach((p) => (pushed.current[`w:${p.weekStart}`] = JSON.stringify(p)));
          else console.error('[cloud extras] weekly save failed', error);
        }
        if (monthRows.length) {
          const { error } = await supabase
            .from('monthly_plans')
            .upsert(monthRows.map((p) => monthlyToRow(userId, p)), { onConflict: 'user_id,month_key' });
          if (!error) monthRows.forEach((p) => (pushed.current[`m:${p.monthKey}`] = JSON.stringify(p)));
          else console.error('[cloud extras] monthly save failed', error);
        }
        if (toolsChanged) {
          const { error } = await supabase
            .from('tools_state')
            .upsert(toolsToRow(userId, local.tools), { onConflict: 'user_id' });
          if (!error) pushed.current.tools = JSON.stringify(local.tools);
          else console.error('[cloud extras] tools save failed', error);
        }
      } catch (err) {
        console.error('[cloud extras] save failed', err);
      }
    }, 1000);
    return () => {
      if (pushTimer.current) clearTimeout(pushTimer.current);
    };
  }, [ready, userId, local.weeklyPlans, local.monthlyPlans, local.tools]);

  // 3. Once per account: carry over daily plans and principles made before signing up.
  const {
    cloudLoaded, localDailyPlans, cloudDailyPlans, saveDailyPlan,
    localOperatingCode, cloudOperatingCode, updateOperatingCode,
  } = opts;
  useEffect(() => {
    if (!userId || !cloudLoaded || !isLocalLoaded) return;
    const flag = `the_operator_guest_moved_${userId}`;
    if (localStorage.getItem(flag)) return;
    localStorage.setItem(flag, new Date().toISOString());

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    Object.entries(localDailyPlans).forEach(([date, plan]) => {
      if (new Date(date + 'T00:00:00') < cutoff) return;
      if (!hasContent(plan)) return;
      const cloud = cloudDailyPlans[date];
      if (cloud && hasContent(cloud)) return; // the account already has this day
      void saveDailyPlan(date, plan);
    });

    const codeUpdates: Partial<OperatingCode> = {};
    if (localOperatingCode.businessContext && !cloudOperatingCode.businessContext) {
      codeUpdates.businessContext = localOperatingCode.businessContext;
    }
    if (Object.keys(codeUpdates).length) void updateOperatingCode(codeUpdates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, cloudLoaded, isLocalLoaded]);
}
