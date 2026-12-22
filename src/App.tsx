import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types';

import { BrowserRouter, Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { MobileNav } from '@/components/layout/MobileNav';
import { QueryState } from '@/components/ui/QueryState';
import { useSync } from '@/hooks/useSync';

import Login from '@/pages/Login';
// Fica no pacote principal para abrir mesmo sem ligação
import ScanMobile from '@/pages/ScanMobile';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const ProductsList = lazy(() => import('@/pages/ProductsList'));
const ProductCreate = lazy(() => import('@/pages/ProductCreate'));
const ProductDetail = lazy(() => import('@/pages/ProductDetail'));
const WarehousesList = lazy(() => import('@/pages/WarehousesList'));
const WarehouseDetail = lazy(() => import('@/pages/WarehouseDetail'));
const MovementLog = lazy(() => import('@/pages/MovementLog'));
const Returns = lazy(() => import('@/pages/Returns'));
const AdminUsers = lazy(() => import('@/pages/AdminUsers'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 1000 * 60 * 5, retry: 1 },
  },
});

const pageTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/produtos': 'Catálogo de Produtos',
  '/produtos/novo': 'Novo Produto',
  '/scan': 'Scanner',
  '/armazens': 'Armazéns',
  '/movimentos': 'Movimentos',
  '/devolucoes': 'Devoluções',
  '/admin/utilizadores': 'Gestão de Utilizadores',
};

function AppLayout() {
  useSync();
  const location = useLocation();
  const path = location.pathname;

  let title = pageTitles[path] || '';
  if (!title) {
    if (path.startsWith('/produtos/')) title = 'Detalhe do Produto';
    else if (path.startsWith('/armazens/')) title = 'Detalhe do Armazém';
    else title = 'StockFlow';
  }

  return (
    <div className="min-h-screen bg-surface">
      <Sidebar />
      <div className="lg:ml-60">
        <Header title={title} />
        <main className="p-4 md:p-6 pb-24 lg:pb-6">
          <Suspense fallback={<QueryState />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}

function ProtectedRoute() {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="size-8 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  return <AppLayout />;
}

function RoleGuard({ roles, children }: { roles: UserRole[]; children: React.ReactNode }) {
  const { hasRole, loading } = useAuth();
  
  if (loading) return null;
  
  if (!hasRole(...roles)) {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            
            {/* Rotas Protegidas */}
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/produtos" element={<ProductsList />} />
              
              {/* Apenas admin e gestor podem criar produtos */}
              <Route 
                path="/produtos/novo" 
                element={
                  <RoleGuard roles={['admin', 'gestor']}>
                    <ProductCreate />
                  </RoleGuard>
                } 
              />
              
              <Route path="/produtos/:id" element={<ProductDetail />} />
              <Route path="/scan" element={<ScanMobile />} />
              <Route path="/armazens" element={<WarehousesList />} />
              <Route path="/armazens/:id" element={<WarehouseDetail />} />
              <Route path="/movimentos" element={<MovementLog />} />
              <Route path="/devolucoes" element={<Returns />} />
              
              {/* Apenas admin pode gerir utilizadores */}
              <Route 
                path="/admin/utilizadores" 
                element={
                  <RoleGuard roles={['admin']}>
                    <AdminUsers />
                  </RoleGuard>
                } 
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}