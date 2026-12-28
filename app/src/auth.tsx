import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { createContext, type ReactNode, use, useEffect, useState } from 'react';
import { supabase } from './supabase';

type Auth = {
  uid: string | null;
  name: string | null;
  /** Wraps an action so signed-out people are asked to sign in first. */
  gate: (action: () => void) => () => void;
};
const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const client = useQueryClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).finally(onReady);
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'SIGNED_OUT') client.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [onReady, client]);

  const uid = session?.user.id ?? null;
  const profile = useQuery({
    queryKey: ['profile', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles').select('display_name').eq('id', uid!).single();
      if (error) throw error;
      return data as { display_name: string | null };
    },
  });
  const name = profile.data?.display_name ?? null;
  const gate = (action: () => void) => () => (uid && name ? action() : router.push('/sign-in'));

  return <Ctx value={{ uid, name, gate }}>{children}</Ctx>;
}

export function useAuth(): Auth {
  const auth = use(Ctx);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
