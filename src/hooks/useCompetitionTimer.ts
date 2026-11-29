import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface CompetitionSettings {
  end_time: string | null;
  is_active: boolean;
}

interface TimerState {
  settings: CompetitionSettings | null;
  isLoading: boolean;
  isExpired: boolean;
  timeLeft: { days: number; hours: number; minutes: number; seconds: number } | null;
}

export function useCompetitionTimer(): TimerState {
  const [settings, setSettings] = useState<CompetitionSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState<TimerState['timeLeft']>(null);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const fetchSettings = async () => {
      try {
        const { data, error } = await supabase.rpc('get_competition_timer_status');
        if (!error && isMounted) {
          setSettings(data?.[0] ?? null);
        }
      } catch {
        // Keep the last valid timer status if the network is temporarily unavailable.
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void fetchSettings();

    const refreshInterval = window.setInterval(() => {
      if (!document.hidden) void fetchSettings();
    }, 30000);
    const refreshOnFocus = () => void fetchSettings();
    window.addEventListener('focus', refreshOnFocus);

    return () => {
      isMounted = false;
      window.clearInterval(refreshInterval);
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, []);

  useEffect(() => {
    if (!settings?.is_active || !settings?.end_time) {
      setTimeLeft(null);
      setIsExpired(false);
      return;
    }

    const calculateTimeLeft = () => {
      const endTime = new Date(settings.end_time).getTime();
      const now = Date.now();
      const diff = endTime - now;

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        setIsExpired(true);
        return;
      }

      setIsExpired(false);
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [settings]);

  return { settings, isLoading, isExpired, timeLeft };
}
