import React, { useState } from 'react';
import { Producto } from '../types';
import { Database, Plus, RefreshCw, Search, Table, HardDrive, CheckCircle2 } from 'lucide-react';

interface DatabaseManagerViewProps {
  productos: Producto[];
  setProductos: React.Dispatch<React.SetStateAction<Producto[]>>;
  onAddLog: (type: 'sql' | 'info' | 'quick_access' | 'cart' | 'error', msg: string) => void;
  onResetCatalog: () => void;
}

export const DatabaseManagerView: React.FC<DatabaseManagerViewProps> = ({
  productos,
  setProductos,
  onAddLog,
  onResetCatalog,
}) => {
  const [testQuery, setTestQuery] = useState<string>('');
  const [queryResults, setQueryResults] = useState<Producto[] | null>(null);

  // New product form states
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState('Parches');
  const [precio, setPrecio] = useState('');
  const [stock, setStock] = useState('');
  const [stockMinimo, setStockMinimo] = useState('5');

  const [formSuccess, setFormSuccess] = useState(false);

  const handleRunTestQuery = (e: React.FormEvent) => {
    e.preventDefault();
    const term = testQuery.trim().toLowerCase();
    
    if (!term) {
      setQueryResults(null);
      return;
    }

    const filtered = productos.filter(
      (p) =>
        p.nombre.toLowerCase().includes(term) ||
        p.categoria.toLowerCase().includes(term) ||
        p.codigo.toLowerCase().includes(term)
    );

    setQueryResults(filtered);
    onAddLog('sql', `EXPLAIN QUERY: SELECT * FROM productos WHERE nombre LIKE '%${term}%' OR categoria LIKE '%${term}%'; [${filtered.length} filas]`);
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigo || !nombre || !precio || !stock) return;

    const newProd: Producto = {
      codigo: codigo.trim().toUpperCase(),
      nombre: nombre.trim(),
      categoria,
      precio: parseFloat(precio) || 0,
      stock: parseInt(stock, 10) || 0,
      stock_minimo: parseInt(stockMinimo, 10) || 5,
    };

    // Check primary key constraint
    if (productos.some((p) => p.codigo === newProd.codigo)) {
      onAddLog('error', `❌ [Error SQLite constraint]: PRIMARY KEY UNIQUE constraint failed: productos.codigo='${newProd.codigo}'`);
      alert(`El código '${newProd.codigo}' ya existe en la base de datos.`);
      return;
    }

    setProductos((prev) => [...prev, newProd]);
    onAddLog('sql', `INSERT INTO productos (codigo, nombre, categoria, precio, stock, stock_minimo) VALUES ('${newProd.codigo}', '${newProd.nombre}', '${newProd.categoria}', ${newProd.precio}, ${newProd.stock}, ${newProd.stock_minimo});`);

    setFormSuccess(true);
    setTimeout(() => setFormSuccess(false), 3000);

    // Reset form
    setCodigo('');
    setNombre('');
    setPrecio('');
    setStock('');
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6 text-slate-800 dark:text-slate-200 font-sans">
      {/* DB Overview Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <HardDrive className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
              Gestor de Base de Datos SQLite: <code className="text-blue-600 dark:text-blue-400 font-mono">industrias_vermar.db</code>
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Administración local offline. Tabla <code className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-blue-800 dark:text-blue-300 font-mono font-bold border border-slate-200 dark:border-slate-700">productos</code>.
          </p>
        </div>

        <button
          onClick={onResetCatalog}
          className="flex items-center space-x-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
          <span>Restablecer Catálogo Inicial</span>
        </button>
      </div>

      {/* Grid: SQL Schema & Add Product */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Table Schema & Query Tester (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Schema Definition Card */}
          <div className="bg-slate-900 border border-slate-800 text-slate-100 rounded-2xl p-4 shadow-md font-mono text-xs">
            <div className="flex items-center space-x-2 text-blue-400 font-bold mb-2 pb-2 border-b border-slate-800">
              <Table className="w-4 h-4 text-blue-400" />
              <span>Esquema SQL DDL ('productos')</span>
            </div>
            <pre className="text-slate-300 overflow-x-auto leading-relaxed">
{`CREATE TABLE IF NOT EXISTS productos (
    codigo TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    categoria TEXT NOT NULL,
    precio REAL NOT NULL,
    stock INTEGER NOT NULL,
    stock_minimo INTEGER DEFAULT 5
);`}
            </pre>
          </div>

          {/* SQL Query Tester */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-3 flex items-center">
              <Search className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" />
              Probar Consulta SQL LIKE en 'industrias_vermar.db'
            </h3>
            <form onSubmit={handleRunTestQuery} className="flex gap-2 mb-3">
              <input
                type="text"
                value={testQuery}
                onChange={(e) => setTestQuery(e.target.value)}
                placeholder="Ej. Parche, Cámara, 250ml..."
                className="flex-1 px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs transition-colors"
              >
                Ejecutar SQL
              </button>
            </form>

            {queryResults !== null && (
              <div className="mt-3 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                <div className="bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                  Resultados ({queryResults.length} fila/s):
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-2 font-bold">Código</th>
                      <th className="p-2 font-bold">Nombre</th>
                      <th className="p-2 font-bold">Categoría</th>
                      <th className="p-2 font-bold">Precio</th>
                      <th className="p-2 font-bold">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {queryResults.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-slate-500 italic">
                          Sin resultados para la consulta.
                        </td>
                      </tr>
                    ) : (
                      queryResults.map((p) => (
                        <tr key={p.codigo} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 font-mono">
                          <td className="p-2 font-bold text-blue-600 dark:text-blue-400">{p.codigo}</td>
                          <td className="p-2 font-sans font-medium text-slate-800 dark:text-slate-200">{p.nombre}</td>
                          <td className="p-2 text-slate-500 dark:text-slate-400">{p.categoria}</td>
                          <td className="p-2 text-emerald-600 dark:text-emerald-400 font-bold">${p.precio.toFixed(2)}</td>
                          <td className="p-2 text-slate-800 dark:text-slate-200">{p.stock}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Add Product Form (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center space-x-2 text-slate-900 dark:text-white font-bold mb-3 pb-2 border-b border-slate-200 dark:border-slate-800">
            <Plus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Insertar Nuevo Producto en SQLite</span>
          </div>

          {formSuccess && (
            <div className="mb-3 p-2.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs flex items-center space-x-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>¡Producto insertado en la base de datos!</span>
            </div>
          )}

          <form onSubmit={handleAddProduct} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Código (PRIMARY KEY):</label>
              <input
                type="text"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="Ej. P003, C003, I002"
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono uppercase text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Descripción / Nombre:</label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Parche Mediano Frío R-18"
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Categoría:</label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="Parches">Parches</option>
                <option value="Cámaras">Cámaras</option>
                <option value="Insumos">Insumos</option>
                <option value="Accesorios">Accesorios</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Precio ($):</label>
                <input
                  type="number"
                  step="0.5"
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                  placeholder="0.00"
                  required
                  className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-emerald-700 dark:text-emerald-400 font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Stock Inicial:</label>
                <input
                  type="number"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="0"
                  required
                  className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Stock Mínimo:</label>
                <input
                  type="number"
                  value={stockMinimo}
                  onChange={(e) => setStockMinimo(e.target.value)}
                  placeholder="5"
                  className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full mt-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-xs transition-colors cursor-pointer flex justify-center items-center space-x-1"
            >
              <Plus className="w-4 h-4" />
              <span>Guardar en industrias_vermar.db</span>
            </button>
          </form>
        </div>
      </div>

      {/* Catalog Table Full View */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="bg-slate-50 dark:bg-slate-800 px-4 py-3 border-b border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white text-xs flex justify-between items-center">
          <span>Catálogo Registrado en 'industrias_vermar.db'</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono font-normal">
            Total items: {productos.length}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Nombre del Producto</th>
                <th className="p-3">Categoría</th>
                <th className="p-3 text-right">Precio</th>
                <th className="p-3 text-center">Stock</th>
                <th className="p-3 text-center">Stock Mínimo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {productos.map((p) => (
                <tr key={p.codigo} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="p-3 font-bold text-blue-600 dark:text-blue-400">{p.codigo}</td>
                  <td className="p-3 font-sans font-medium text-slate-800 dark:text-slate-200">{p.nombre}</td>
                  <td className="p-3 font-sans text-slate-500 dark:text-slate-400">{p.categoria}</td>
                  <td className="p-3 text-right font-bold text-emerald-600 dark:text-emerald-400">${p.precio.toFixed(2)}</td>
                  <td className={`p-3 text-center font-bold ${p.stock <= p.stock_minimo ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40' : 'text-slate-800 dark:text-slate-200'}`}>
                    {p.stock}
                  </td>
                  <td className="p-3 text-center text-slate-400 dark:text-slate-500">{p.stock_minimo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
