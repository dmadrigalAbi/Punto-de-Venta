import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { TkinterPosView } from './components/TkinterPosView';
import { DashboardView } from './components/DashboardView';
import { MiddlewareSapView } from './components/MiddlewareSapView';
import { PythonCodeViewer } from './components/PythonCodeViewer';
import { DatabaseManagerView } from './components/DatabaseManagerView';
import { ConsolePanel } from './components/ConsolePanel';
import { SucursalModal } from './components/SucursalModal';
import { LoginScreen } from './components/LoginScreen';
import { UsuariosCatalogModal } from './components/UsuariosCatalogModal';
import { INITIAL_PRODUCTS } from './data/initialCatalog';
import { Producto, ConsoleLog } from './types';
import {
  SucursalVermar,
  UsuarioOperador,
  getActiveSucursal,
  getActiveUsuario,
  setActiveSucursalStorage,
  setActiveUsuarioStorage,
} from './data/sucursales';

export default function App() {
  const [activeTab, setActiveTab] = useState<'demo' | 'dashboard' | 'middleware' | 'code' | 'db' | 'console'>('demo');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [productos, setProductos] = useState<Producto[]>(INITIAL_PRODUCTS);

  const [activeSucursal, setActiveSucursalState] = useState<SucursalVermar>(() => getActiveSucursal());
  const [activeUsuario, setActiveUsuarioState] = useState<UsuarioOperador>(() => getActiveUsuario());
  const [isSucursalModalOpen, setIsSucursalModalOpen] = useState<boolean>(false);
  const [isUsuariosModalOpen, setIsUsuariosModalOpen] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  const handleSetActiveSucursal = (sucursal: SucursalVermar) => {
    setActiveSucursalState(sucursal);
    setActiveSucursalStorage(sucursal.id);
  };

  const handleSetActiveUsuario = (usuario: UsuarioOperador) => {
    setActiveUsuarioState(usuario);
    setActiveUsuarioStorage(usuario.id);
  };

  const [logs, setLogs] = useState<ConsoleLog[]>([
    {
      id: '1',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: "=================================================================",
    },
    {
      id: '2',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: "   INDUSTRIAS VERMAR - INICIANDO SISTEMA POS LOCAL (SQLITE)      ",
    },
    {
      id: '3',
      timestamp: new Date().toLocaleTimeString(),
      type: 'sql',
      message: `[SQLite BD] Base de datos '${getActiveSucursal().dbLocal}' inicializada correctamente con 5 productos iniciales.`,
    },
    {
      id: '4',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: `🏢 [SUCURSAL ACTIVA]: Operando en ${getActiveSucursal().nombre} (${getActiveSucursal().codigo}) • Operador: ${getActiveUsuario().nombre}`,
    },
  ]);

  // Effect to toggle 'dark' class on document Element
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const handleAddLog = React.useCallback((type: ConsoleLog['type'], message: string) => {
    const newLog: ConsoleLog = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message,
    };
    setLogs((prev) => [newLog, ...prev]);
  }, []);

  const handleToggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      handleAddLog(
        'info',
        `🎨 [TEMA]: Modo de interfaz cambiado a ${next ? 'Oscuro (Dark Mode)' : 'Claro (Light Mode)'}.`
      );
      return next;
    });
  };

  const handleResetCatalog = () => {
    setProductos(INITIAL_PRODUCTS);
    handleAddLog('sql', "[SQLite BD] Catálogo de prueba restablecido en 'industrias_vermar.db'.");
  };

  const handleClearLogs = () => {
    setLogs([]);
  };

  const handleLoginSuccess = (usuario: UsuarioOperador, sucursal: SucursalVermar) => {
    handleSetActiveUsuario(usuario);
    handleSetActiveSucursal(sucursal);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    handleAddLog(
      'info',
      `🔒 [POS BLOQUEADO]: El operador '${activeUsuario.nombre}' cerró sesión y volvió a la pantalla de autenticación.`
    );
  };

  if (!isAuthenticated) {
    return (
      <>
        <LoginScreen
          onLoginSuccess={handleLoginSuccess}
          onAddLog={handleAddLog}
          defaultUsuario={activeUsuario}
          defaultSucursal={activeSucursal}
          isDarkMode={isDarkMode}
          onToggleDarkMode={handleToggleDarkMode}
          onOpenUsuariosModal={() => setIsUsuariosModalOpen(true)}
        />
        <UsuariosCatalogModal
          isOpen={isUsuariosModalOpen}
          onClose={() => setIsUsuariosModalOpen(false)}
          activeSucursal={activeSucursal}
          activeUsuario={activeUsuario}
          onAddLog={handleAddLog}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/80 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white transition-colors duration-200">
      {/* Top Corporate Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        logsCount={logs.length}
        isDarkMode={isDarkMode}
        onToggleDarkMode={handleToggleDarkMode}
        activeSucursal={activeSucursal}
        activeUsuario={activeUsuario}
        onOpenSucursalModal={() => setIsSucursalModalOpen(true)}
        onOpenUsuariosModal={() => setIsUsuariosModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Main Tab Content */}
      <main className="flex-1 bg-slate-100/60 dark:bg-slate-950 pb-12 transition-colors duration-200">
        {activeTab === 'demo' && (
          <TkinterPosView
            productos={productos}
            setProductos={setProductos}
            onAddLog={handleAddLog}
            activeSucursal={activeSucursal}
            activeUsuario={activeUsuario}
            onOpenSucursalModal={() => setIsSucursalModalOpen(true)}
            setActiveSucursal={handleSetActiveSucursal}
            setActiveUsuario={handleSetActiveUsuario}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            productos={productos}
            onAddLog={handleAddLog}
          />
        )}

        {activeTab === 'middleware' && (
          <MiddlewareSapView onAddLog={handleAddLog} />
        )}

        {activeTab === 'code' && <PythonCodeViewer />}

        {activeTab === 'db' && (
          <DatabaseManagerView
            productos={productos}
            setProductos={setProductos}
            onAddLog={handleAddLog}
            onResetCatalog={handleResetCatalog}
          />
        )}

        {activeTab === 'console' && (
          <ConsolePanel logs={logs} onClearLogs={handleClearLogs} />
        )}
      </main>

      {/* Corporate Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-4 text-center text-xs text-slate-500 dark:text-slate-400 shadow-xs transition-colors">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            © Industrias Vermar - Sistema POS Oficial. Parches, Cámaras y Accesorios.
          </span>
          <span className="text-slate-500 dark:text-slate-400 font-medium">
            Desarrollado para Industrias Vermar • Soluciones de Software POS
          </span>
        </div>
      </footer>

      {/* Modal de Validación de Sucursal Local + Nube & Selección de Cajero */}
      <SucursalModal
        isOpen={isSucursalModalOpen}
        onClose={() => setIsSucursalModalOpen(false)}
        activeSucursal={activeSucursal}
        setActiveSucursal={handleSetActiveSucursal}
        activeUsuario={activeUsuario}
        setActiveUsuario={handleSetActiveUsuario}
        onAddLog={handleAddLog}
      />

      {/* Catálogo de Usuarios en Nube & BD Local */}
      <UsuariosCatalogModal
        isOpen={isUsuariosModalOpen}
        onClose={() => setIsUsuariosModalOpen(false)}
        activeSucursal={activeSucursal}
        activeUsuario={activeUsuario}
        onAddLog={handleAddLog}
      />
    </div>
  );
}

