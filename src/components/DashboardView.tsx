import React, { useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  LineChart,
  Line,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  Package,
  AlertTriangle,
  DollarSign,
  PieChart as PieIcon,
  Filter,
  Layers,
  ArrowUpRight,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Boxes,
} from 'lucide-react';
import { Producto } from '../types';

interface DashboardViewProps {
  productos: Producto[];
  onAddLog?: (type: 'info' | 'sql' | 'error' | 'cart' | 'quick_access', message: string) => void;
}

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

// Dummy daily sales history data for demonstration
const DAILY_SALES_DATA = [
  { dia: 'Lun 21', ventasMonto: 4250, piezasVendidas: 68, transacciones: 12 },
  { dia: 'Mar 22', ventasMonto: 5800, piezasVendidas: 94, transacciones: 18 },
  { dia: 'Mié 23', ventasMonto: 3900, piezasVendidas: 52, transacciones: 11 },
  { dia: 'Jue 24', ventasMonto: 7100, piezasVendidas: 115, transacciones: 22 },
  { dia: 'Vie 25', ventasMonto: 9450, piezasVendidas: 142, transacciones: 29 },
  { dia: 'Sáb 26', ventasMonto: 11200, piezasVendidas: 185, transacciones: 34 },
  { dia: 'Dom 27', ventasMonto: 6300, piezasVendidas: 88, transacciones: 16 },
  { dia: 'Hoy (Lun)', ventasMonto: 8520, piezasVendidas: 124, transacciones: 24 },
];

export const DashboardView: React.FC<DashboardViewProps> = ({ productos, onAddLog }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('todas');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');

  // Categories list
  const categories = useMemo(() => {
    const cats = Array.from(new Set(productos.map((p) => p.categoria)));
    return ['todas', ...cats];
  }, [productos]);

  // Filtered products
  const filteredProducts = useMemo(() => {
    return productos.filter((p) => {
      const matchCat = selectedCategory === 'todas' || p.categoria === selectedCategory;
      const matchStock = stockFilter === 'all' || p.stock <= p.stock_minimo;
      return matchCat && matchStock;
    });
  }, [productos, selectedCategory, stockFilter]);

  // Calculated KPI Metrics
  const totalValorInventario = useMemo(() => {
    return productos.reduce((acc, p) => acc + p.precio * p.stock, 0);
  }, [productos]);

  const totalPiezasStock = useMemo(() => {
    return productos.reduce((acc, p) => acc + p.stock, 0);
  }, [productos]);

  const productosStockBajo = useMemo(() => {
    return productos.filter((p) => p.stock <= p.stock_minimo);
  }, [productos]);

  const promedioStockPorItem = useMemo(() => {
    if (productos.length === 0) return 0;
    return Math.round(totalPiezasStock / productos.length);
  }, [productos.length, totalPiezasStock]);

  // Data for Inventory by Category PieChart
  const categoryChartData = useMemo(() => {
    const map: Record<string, { count: number; totalValor: number; totalStock: number }> = {};
    productos.forEach((p) => {
      if (!map[p.categoria]) {
        map[p.categoria] = { count: 0, totalValor: 0, totalStock: 0 };
      }
      map[p.categoria].count += 1;
      map[p.categoria].totalValor += p.precio * p.stock;
      map[p.categoria].totalStock += p.stock;
    });

    return Object.keys(map).map((cat) => ({
      name: cat,
      valor: map[cat].totalValor,
      stock: map[cat].totalStock,
      itemsCount: map[cat].count,
    }));
  }, [productos]);

  // Inventory Level Chart Data per Product
  const inventoryLevelChartData = useMemo(() => {
    return filteredProducts.map((p) => ({
      name: p.nombre.length > 20 ? p.nombre.substring(0, 18) + '...' : p.nombre,
      fullName: p.nombre,
      codigo: p.codigo,
      stock: p.stock,
      stockMinimo: p.stock_minimo,
      valorTotal: p.precio * p.stock,
      esCritico: p.stock <= p.stock_minimo,
    }));
  }, [filteredProducts]);

  // Top products by total inventory value
  const topValuedProducts = useMemo(() => {
    return [...productos]
      .map((p) => ({
        codigo: p.codigo,
        nombre: p.nombre,
        valor: p.precio * p.stock,
        stock: p.stock,
        precio: p.precio,
      }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5);
  }, [productos]);

  return (
    <div className="p-3 sm:p-6 bg-slate-100/70 dark:bg-slate-950 min-h-[calc(100vh-4rem)] text-slate-900 dark:text-slate-100 font-sans transition-colors">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* HEADER TITLE BAR */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold shadow-md shadow-blue-500/20">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Panel de Control & Estadísticas POS
                </h1>
                <span className="bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 flex items-center">
                  <TrendingUp className="w-3 h-3 mr-1" />
                  Métricas en Tiempo Real
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                Análisis de tendencias de ventas, valuación de stock y monitoreo de inventarios para Industrias Vermar.
              </p>
            </div>
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <Filter className="w-3.5 h-3.5 text-slate-400 ml-1.5" />
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  if (onAddLog) onAddLog('info', `📊 [PANEL]: Filtro de categoría cambiado a '${e.target.value}'.`);
                }}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 py-1 px-2 focus:outline-none cursor-pointer"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    {cat === 'todas' ? 'Todas las Categorías' : cat}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextFilter = stockFilter === 'all' ? 'low' : 'all';
                setStockFilter(nextFilter);
                if (onAddLog) {
                  onAddLog('info', `📊 [PANEL]: Filtro de estado cambiado a '${nextFilter === 'low' ? 'Solo Stock Bajo' : 'Todos'}'.`);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer border ${
                stockFilter === 'low'
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{stockFilter === 'low' ? 'Mostrando Stock Bajo' : 'Filtrar Stock Bajo'}</span>
            </button>
          </div>
        </div>

        {/* TOP KPI METRICS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* KPI 1: Valor Total del Inventario */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden group hover:border-blue-300 dark:hover:border-blue-600 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Valor del Inventario
              </span>
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                ${totalValorInventario.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <div className="flex items-center text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
                <span>Catálogo activo ({productos.length} items)</span>
              </div>
            </div>
          </div>

          {/* KPI 2: Total Unidades en Stock */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden group hover:border-emerald-300 dark:hover:border-emerald-600 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Piezas en Almacén
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                <Boxes className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                {totalPiezasStock.toLocaleString('es-MX')} <span className="text-xs text-slate-400 font-normal font-sans">pzas</span>
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                Promedio: ~{promedioStockPorItem} pzas por producto
              </p>
            </div>
          </div>

          {/* KPI 3: Alertas de Stock Bajo */}
          <div className={`border rounded-2xl p-4 shadow-xs relative overflow-hidden transition-all ${
            productosStockBajo.length > 0
              ? 'bg-amber-50/60 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 hover:border-amber-300'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Alertas de Reabastecimiento
              </span>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold ${
                productosStockBajo.length > 0 ? 'bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}>
                {productosStockBajo.length > 0 ? <ShieldAlert className="w-5 h-5 animate-bounce" /> : <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
              </div>
            </div>
            <div className="mt-3">
              <p className={`text-2xl font-black font-mono tracking-tight ${
                productosStockBajo.length > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-slate-900 dark:text-white'
              }`}>
                {productosStockBajo.length} <span className="text-xs font-normal font-sans text-slate-500 dark:text-slate-400">producto(s)</span>
              </p>
              <p className={`text-[11px] font-semibold mt-1 ${
                productosStockBajo.length > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}>
                {productosStockBajo.length > 0 ? '⚠️ Stock por debajo del mínimo' : '✓ Stock saludable en almacén'}
              </p>
            </div>
          </div>

          {/* KPI 4: Ventas Estimadas del Día */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden group hover:border-purple-300 dark:hover:border-purple-600 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Venta Proyectada Hoy
              </span>
              <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/80 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                $8,520.00 <span className="text-xs text-slate-400 font-normal font-sans">MXN</span>
              </p>
              <p className="text-[11px] font-medium text-purple-700 dark:text-purple-300 mt-1">
                +14.2% vs. promedio de la semana
              </p>
            </div>
          </div>

        </div>

        {/* CHARTS ROW 1: TENDENCIA DE VENTAS DIARIAS & DISTRIBUCION POR CATEGORIA */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Chart 1: Daily Sales Trend (Area / Line Chart) */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
                  <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Histórico de Ventas Diarias ($ MXN)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Monitoreo de ingresos generados en la caja mostrador por día.
                </p>
              </div>
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                Últimos 8 días
              </span>
            </div>

            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={DAILY_SALES_DATA} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVentas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" />
                  <XAxis dataKey="dia" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    formatter={(value: any) => [`$${Number(value).toLocaleString('es-MX')} MXN`, 'Ventas Total']}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                    itemStyle={{ color: '#60a5fa', fontWeight: 'bold' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="ventasMonto"
                    stroke="#2563eb"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorVentas)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Inventory Distribution by Category (Pie Chart) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
                  <PieIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Distribución por Categoría</span>
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Valuación ($ MXN) de inventario por familias de producto.
              </p>
            </div>

            <div className="h-56 w-full relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryChartData}
                    dataKey="valor"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {categoryChartData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any) => [`$${Number(value).toLocaleString('es-MX')} MXN`, 'Valor Total']}
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Category Custom Legend */}
            <div className="mt-2 space-y-1.5 max-h-32 overflow-y-auto pr-1 text-xs">
              {categoryChartData.map((cat, idx) => (
                <div key={cat.name} className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                  <div className="flex items-center space-x-2 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                    />
                    <span className="font-medium truncate">{cat.name}</span>
                  </div>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    ${cat.valor.toLocaleString('es-MX')}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* CHARTS ROW 2: NIVEL DE INVENTARIO ACTUAL POR PRODUCTO (BarChart) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
                <Package className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Nivel de Inventario Actual vs. Stock Mínimo Requerido</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Comparativa de unidades disponibles en almacén contra el nivel crítico de reabastecimiento por producto.
              </p>
            </div>
            
            <div className="flex items-center space-x-3 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="flex items-center">
                <span className="w-3 h-3 bg-indigo-600 rounded-xs mr-1.5 inline-block"></span> Stock Actual
              </span>
              <span className="flex items-center">
                <span className="w-3 h-3 bg-red-400 rounded-xs mr-1.5 inline-block"></span> Stock Mínimo
              </span>
            </div>
          </div>

          <div className="h-80 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryLevelChartData} margin={{ top: 20, right: 20, left: -10, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: any, name: any) => [
                    `${value} pzas`,
                    name === 'stock' ? 'Stock Actual' : 'Stock Mínimo',
                  ]}
                  labelFormatter={(label, items) => {
                    if (items && items[0]) {
                      const itemData = items[0].payload;
                      return `[${itemData.codigo}] ${itemData.fullName}`;
                    }
                    return label;
                  }}
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="stock" name="Stock Actual" fill="#4f46e5" radius={[6, 6, 0, 0]} barSize={28} />
                <Bar dataKey="stockMinimo" name="Stock Mínimo" fill="#f87171" radius={[6, 6, 0, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* BOTTOM SECTION: TOP VALUED PRODUCTS & LOW STOCK ACTION BOARD */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Top Valued Products Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2 mb-1">
                <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Top Productos por Valor en Almacén</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Artículos que concentran la mayor capitalización en el inventario actual.
              </p>

              <div className="space-y-2.5">
                {topValuedProducts.map((p, i) => (
                  <div key={p.codigo} className="flex items-center justify-between p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-all">
                    <div className="flex items-center space-x-3">
                      <span className="w-6 h-6 rounded-lg bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 text-xs font-black flex items-center justify-center font-mono shrink-0">
                        #{i + 1}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-1">{p.nombre}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          Cód: {p.codigo} | Stock: {p.stock} pzas | ${p.precio.toFixed(2)} c/u
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-black text-slate-900 dark:text-white font-mono block">
                        ${p.valor.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </span>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">MXN</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Low Stock Alerts & Quick Restock Suggestions */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>Estado de Alertas & Reabastecimiento</span>
                </h3>
                <span className="bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold text-[10px] px-2 py-0.5 rounded-full">
                  {productosStockBajo.length} Críticos
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Lista de sugerencias automáticas de reposición prioritaria para evitar desabasto en mostrador.
              </p>

              {productosStockBajo.length === 0 ? (
                <div className="p-8 text-center bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800 rounded-2xl">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                  <p className="text-xs font-extrabold text-emerald-900 dark:text-emerald-300">¡Todo el stock está en niveles óptimos!</p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">Ningún producto se encuentra por debajo del límite mínimo.</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {productosStockBajo.map((p) => (
                    <div key={p.codigo} className="flex items-center justify-between p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900 px-1.5 py-0.5 rounded-md mr-1.5">
                          {p.codigo}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{p.nombre}</span>
                        <div className="flex items-center space-x-2 mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                          <span>Stock: <strong className="text-red-600 dark:text-red-400 font-mono font-bold">{p.stock}</strong> pzas</span>
                          <span>•</span>
                          <span>Mínimo: <strong className="font-mono">{p.stock_minimo}</strong> pzas</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="bg-red-600 text-white font-mono text-[10px] font-bold px-2 py-1 rounded-lg inline-flex items-center shadow-2xs">
                          Faltan {p.stock_minimo - p.stock + 10} pzas
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center font-medium">
                <RefreshCw className="w-3.5 h-3.5 mr-1.5 text-blue-600 dark:text-blue-400" />
                Actualizado automáticamente con el estado del sistema POS
              </span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
