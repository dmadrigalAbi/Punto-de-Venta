import React from 'react';
import { Monitor, Code2, Database, Terminal, ShieldCheck, BarChart3, Sun, Moon, Building2, UserCheck, LogOut, Users, Server } from 'lucide-react';
import { SucursalVermar, UsuarioOperador } from '../data/sucursales';

interface HeaderProps {
  activeTab: 'demo' | 'dashboard' | 'middleware' | 'code' | 'db' | 'console';
  setActiveTab: (tab: 'demo' | 'dashboard' | 'middleware' | 'code' | 'db' | 'console') => void;
  logsCount: number;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  activeSucursal?: SucursalVermar;
  activeUsuario?: UsuarioOperador;
  onOpenSucursalModal?: () => void;
  onOpenUsuariosModal?: () => void;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  logsCount,
  isDarkMode,
  onToggleDarkMode,
  activeSucursal,
  activeUsuario,
  onOpenSucursalModal,
  onOpenUsuariosModal,
  onLogout,
}) => {
  return (
    <header className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-50 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3 min-h-[4.5rem]">
          
          {/* Logo & Corporate Identity */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center font-black text-lg text-white shadow-md shadow-blue-500/20 ring-1 ring-white/20">
              IV
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white uppercase">
                  INDUSTRIAS VERMAR
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800 shadow-2xs">
                  <ShieldCheck className="w-3 h-3 mr-1 text-blue-600 dark:text-blue-400" />
                  POS Web v2.4
                </span>
                {activeSucursal && (
                  <button
                    type="button"
                    onClick={onOpenSucursalModal}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-700/80 shadow-2xs hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors cursor-pointer"
                    title="Haz clic para inspeccionar o cambiar Sucursal / Usuario Operador (Local + Nube)"
                  >
                    <Building2 className="w-3 h-3 mr-1 text-emerald-600 dark:text-emerald-400" />
                    <span>{activeSucursal.codigo} • {activeSucursal.nombreCorto}</span>
                    <span className="ml-1 px-1.5 py-0.5 bg-emerald-600 text-white rounded text-[9px] uppercase font-mono hidden xl:inline">
                      {activeSucursal.dbLocal}
                    </span>
                  </button>
                )}
                {onOpenUsuariosModal && (
                  <button
                    type="button"
                    onClick={onOpenUsuariosModal}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300 border border-indigo-300/60 dark:border-indigo-700/80 shadow-2xs hover:bg-indigo-100 dark:hover:bg-indigo-900 transition-colors cursor-pointer"
                    title="Catálogo para dar de alta usuarios en Nube & BD Local"
                  >
                    <Users className="w-3 h-3 mr-1 text-indigo-600 dark:text-indigo-400" />
                    <span>👥 Catálogo Usuarios (Nube / Local)</span>
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden md:flex items-center space-x-2">
                <span>Distribuidora de Parches, Cámaras y Accesorios para Llantas</span>
                {activeUsuario && (
                  <span className="text-slate-400 dark:text-slate-500 font-mono text-[11px]">
                    • Operador: <strong>{activeUsuario.nombre}</strong>
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Navigation Tabs & Theme Toggle */}
          <div className="flex items-center space-x-3">
            <nav className="flex items-center bg-slate-100/80 dark:bg-slate-800/80 p-1 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-2xs">
              <button
                onClick={() => setActiveTab('demo')}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'demo'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                }`}
              >
                <Monitor className="w-4 h-4" />
                <span>POS Venta</span>
              </button>

              <button
                onClick={() => setActiveTab('dashboard')}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span className="hidden sm:inline">Panel de Control</span>
                <span className="sm:hidden">Panel</span>
              </button>

              <button
                onClick={() => setActiveTab('middleware')}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'middleware'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                }`}
              >
                <Server className="w-4 h-4 text-blue-500" />
                <span className="hidden sm:inline">Middleware SAP B1</span>
                <span className="sm:hidden">SAP B1</span>
              </button>

              <button
                onClick={() => setActiveTab('db')}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'db'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                }`}
              >
                <Database className="w-4 h-4" />
                <span className="hidden sm:inline">Catálogo & SQLite</span>
                <span className="sm:hidden">BD</span>
              </button>

              <button
                onClick={() => setActiveTab('code')}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'code'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                }`}
              >
                <Code2 className="w-4 h-4" />
                <span className="hidden sm:inline">Código Python</span>
                <span className="sm:hidden">Python</span>
              </button>

              <button
                onClick={() => setActiveTab('console')}
                className={`relative flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'console'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                }`}
              >
                <Terminal className="w-4 h-4" />
                <span className="hidden sm:inline">Consola Logs</span>
                <span className="sm:hidden">Logs</span>
                {logsCount > 0 && (
                  <span className="bg-amber-500 text-white font-black text-[10px] px-1.5 py-0.2 rounded-full font-mono shadow-2xs">
                    {logsCount}
                  </span>
                )}
              </button>
            </nav>

            {/* Botón de Cajero / Login PIN */}
            {activeUsuario && (
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={onOpenSucursalModal}
                  className="px-3 py-1.5 rounded-2xl border transition-all cursor-pointer flex items-center space-x-2 bg-blue-50 dark:bg-blue-950/80 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900 shadow-2xs"
                  title="Cambiar Cajero firmado con PIN o Sucursal (Solo Admin)"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="text-xs sm:text-sm font-extrabold whitespace-nowrap">
                    {activeUsuario.nombre}
                  </span>
                  <span className={`text-[10px] font-black px-1.5 py-0.5 rounded uppercase ${
                    activeUsuario.rol === 'admin'
                      ? 'bg-purple-600 text-white'
                      : 'bg-blue-600 text-white'
                  }`}>
                    {activeUsuario.rol}
                  </span>
                </button>

                {onOpenUsuariosModal && (
                  <button
                    type="button"
                    onClick={onOpenUsuariosModal}
                    title="Catálogo para dar de alta usuarios en Nube & BD Local"
                    className="p-2 rounded-2xl border transition-all cursor-pointer flex items-center justify-center bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900 shadow-2xs active:scale-95"
                  >
                    <Users className="w-4 h-4" />
                  </button>
                )}

                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    title="Cerrar sesión POS (Volver a Pantalla de Login)"
                    className="p-2 rounded-2xl border transition-all cursor-pointer flex items-center justify-center bg-red-50 dark:bg-red-950/70 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900 shadow-2xs active:scale-95"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* Dark Mode Interruptor / Switch */}
            <button
              onClick={onToggleDarkMode}
              type="button"
              title={isDarkMode ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
              className="p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center space-x-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 shadow-2xs"
            >
              {isDarkMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold hidden md:inline text-amber-300">Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-bold hidden md:inline text-slate-700">Oscuro</span>
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </header>
  );
};


