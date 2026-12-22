import { useState, useEffect, useCallback, useContext, createContext } from 'react';
import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { User, UserRole } from '@/types';

// ── Auth Context ─────────────────────────────────────────────────────────────

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ── Auth Provider ─────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  /** Fetch the profile (with role) from the `profiles` table */
  const fetchProfile = useCallback(async (userId: string, email: string): Promise<User | null> => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, name, email, role, active, created_at')
      .eq('id', userId)
      .single();

    if (error || !data) {
      console.error('🔴 Erro ao ir buscar o perfil à DB:', error);
      // Fallback: use only auth data, role unknown
      return { id: userId, email, name: email, role: 'caixa', created_at: new Date().toISOString() };
    }

    return {
      id: data.id,
      email: data.email ?? email,
      name: data.name,
      role: data.role as UserRole,
      active: data.active,
      created_at: data.created_at,
    };
  }, []);

  // Listen to auth state changes on mount
  useEffect(() => {
    let isMounted = true;

    // ESCAPE HATCH: Se o Supabase encravar, libertamos a UI ao fim de 3 segundos
    const timeout = setTimeout(() => {
      if (isMounted) {
        console.warn('⚠️ TIMEOUT: O Supabase demorou demasiado tempo a responder. A forçar saída do loading...');
        setLoading(false);
      }
    }, 3000);

    // O onAuthStateChange dispara automaticamente um evento 'INITIAL_SESSION' 
    // mal o componente monta. Portanto, NÃO devemos chamar getSession() ao mesmo tempo
    // para evitar deadlocks no navigator.locks do Supabase!
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      console.log('🔔 Evento AuthStateChange:', _event);
      
      // Usamos setTimeout para libertar a thread e evitar o deadlock no navigator.locks
      // do Supabase, dado que o fetchProfile vai internamente chamar getSession().
      setTimeout(async () => {
        try {
          if (session?.user) {
            const profile = await fetchProfile(session.user.id, session.user.email ?? '');
            // Contas por aprovar ou desativadas não entram na aplicação.
            if (isMounted) setUser(profile?.active === false ? null : profile);
          } else {
            if (isMounted) setUser(null);
          }
        } catch (err) {
          console.error('🔴 Erro no Auth State Change:', err);
        } finally {
          if (isMounted) {
            clearTimeout(timeout);
            setLoading(false);
          }
        }
      }, 0);
    });

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message;

    const { data: profile } = await supabase
      .from('profiles')
      .select('active')
      .eq('id', data.user.id)
      .single();
    if (profile?.active === false) {
      await supabase.auth.signOut();
      return 'A conta está inativa. Pede a um administrador para a ativar.';
    }
    return null;
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    queryClient.clear(); // a próxima pessoa não vê os dados desta
  }, [queryClient]);

  const hasRole = useCallback((...roles: UserRole[]) => {
    return user ? roles.includes(user.role) : false;
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

// ── useAuth Hook ──────────────────────────────────────────────────────────────

// This hook intentionally shares the context module with its provider.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
