import { useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Package, Euro, ArrowLeftRight, AlertTriangle, TrendingDown, Clock } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { KpiCard } from '@/components/domain/KpiCard';
import { Badge } from '@/components/ui/Badge';
import { QueryState } from '@/components/ui/QueryState';
import { useAlerts } from '@/hooks/useAlerts';
import { useDashboard } from '@/hooks/useDashboard';
import { formatCurrency } from '@/utils/formatters';

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { data, isLoading, error } = useDashboard();
  const { alerts, error: alertsError } = useAlerts();
  const ready = !!data;

  // O sino do cabeçalho aponta para aqui
  useEffect(() => {
    if (ready && location.hash === '#alertas') document.getElementById('alertas')?.scrollIntoView();
  }, [ready, location]);

  if (isLoading || !data) return <QueryState error={error} />;
  const { kpis, chart, topProducts } = data;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard title="Total Produtos" value={kpis.total_products} icon={<Package size={18} />} variant="accent" />
        <KpiCard title="Capital em Stock" value={formatCurrency(kpis.total_capital)} icon={<Euro size={18} />} variant="success" />
        <KpiCard title="Movimentos Hoje" value={kpis.movements_today} icon={<ArrowLeftRight size={18} />} />
        <KpiCard
          title="Alertas Ativos"
          value={kpis.active_alerts}
          icon={<AlertTriangle size={18} />}
          variant={kpis.active_alerts > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* Chart + Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-surface-raised border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text-secondary mb-4">Saídas — Últimos 7 dias</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chart}>
              <XAxis dataKey="day" tick={{ fill: '#8b90a0', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: '#5c6178', fontSize: 12 }} axisLine={false} tickLine={false} width={30} />
              <Tooltip
                contentStyle={{ background: '#1a1d27', border: '1px solid #2e3345', borderRadius: '8px', fontSize: '13px' }}
                itemStyle={{ color: '#e8eaf0' }}
                labelStyle={{ color: '#8b90a0' }}
              />
              <Bar dataKey="saidas" name="Saídas" fill="#4f8cff" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-surface-raised border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text-secondary mb-4">Mais saídas — Últimos 30 dias</h2>
          {topProducts.length === 0 && <p className="text-sm text-text-muted">Sem saídas neste período.</p>}
          <div className="space-y-3">
            {topProducts.map(({ product, quantity }, i) => (
              <div
                key={product.id}
                onClick={() => navigate(`/produtos/${product.id}`)}
                className="flex items-center gap-3 p-2 -mx-2 rounded-lg hover:bg-surface-overlay cursor-pointer transition-colors"
              >
                <span className="text-xs text-text-muted w-4 text-right">{i + 1}.</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{product.name}</p>
                  <p className="text-xs text-text-muted">{product.sku}</p>
                </div>
                <span className="text-sm font-mono font-semibold text-text-secondary">{quantity}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alerts */}
      <div id="alertas" className="scroll-mt-24 bg-surface-raised border border-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-text-secondary mb-4">Alertas Ativos</h2>
        {alertsError ? (
          <QueryState error={alertsError} />
        ) : alerts.length === 0 && (
          <p className="text-sm text-text-muted">Sem alertas.</p>
        )}
        <div className="space-y-2">
          {alerts.map(alert => (
            <div
              key={`${alert.alert_type}-${alert.title}-${alert.entity_id}`}
              onClick={() => navigate(`/produtos/${alert.entity_id}`)}
              className="flex items-center gap-3 p-3 rounded-lg bg-surface-overlay/50 hover:bg-surface-overlay transition-colors cursor-pointer"
            >
              {alert.alert_type === 'low_stock' ? (
                <TrendingDown size={16} className="text-danger shrink-0" />
              ) : (
                <Clock size={16} className="text-warning shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{alert.title}</p>
                <p className="text-xs text-text-muted">{alert.description}</p>
              </div>
              <Badge variant={alert.alert_type === 'low_stock' ? 'danger' : 'warning'} dot>
                {alert.alert_type === 'low_stock' ? 'Stock baixo' : 'Validade'}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
