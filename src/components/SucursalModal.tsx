import React, { useState } from 'react';
import {
  Building2,
  UserCheck,
  ShieldCheck,
  CheckCircle2,
  Database,
  Cloud,
  MapPin,
  Phone,
  RefreshCw,
  X,
  Award,
  Lock,
  KeyRound,
  ShieldAlert,
  LogIn
} from 'lucide-react';
import {
  SucursalVermar,
  UsuarioOperador,
  SUCURSALES_VERMAR,
  USUARIOS_VERMAR,
  performBranchValidation,
  BranchValidationResult
} from '../data/sucursales';

interface SucursalModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSucursal: SucursalVermar;
  setActiveSucursal: (sucursal: SucursalVermar) => void;
  activeUsuario: UsuarioOperador;
  setActiveUsuario: (usuario: UsuarioOperador) => void;
  onAddLog: (type: 'sql' | 'info' | 'quick_access' | 'cart' | 'error', message: string) => void;
}

export const SucursalModal: React.FC<SucursalModalProps> = ({
  isOpen,
  onClose,
  activeSucursal,
  setActiveSucursal,
  activeUsuario,
  setActiveUsuario,
  onAddLog,
}) => {
  const [selectedUserId, setSelectedUserId] = useState<string>(activeUsuario.id);
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [validationResult, setValidationResult] = useState<BranchValidationResult | null>(null);
  const [activeTab, setActiveTab] = useState<'login' | 'sucursales'>('login');

  // Estado para PIN de autenticación POS
  const [pendingLoginUser, setPendingLoginUser] = useState<UsuarioOperador | null>(null);
  const [inputPin, setInputPin] = useState<string>('');
  const [pinErrorMsg, setPinErrorMsg] = useState<string>('');

  if (!isOpen) return null;

  const handleSignIn = (usuarioId: string) => {
    const foundUser = USUARIOS_VERMAR.find((u) => u.id === usuarioId);
    if (!foundUser) return;

    // Abrimos reto de PIN para firmar sesión
    setPendingLoginUser(foundUser);
    setInputPin('');
    setPinErrorMsg('');
  };

  const handleConfirmPinLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pendingLoginUser) return;

    if (inputPin !== pendingLoginUser.pin) {
      setPinErrorMsg('PIN de seguridad incorrecto. Intente de nuevo.');
      return;
    }

    const isAdmin = pendingLoginUser.rol === 'admin';
    // Solo un Admin puede quedarse u operar en cualquier sucursal. Los demás son redirigidos a su sucursal de origen.
    const targetSucursal = isAdmin
      ? activeSucursal
      : SUCURSALES_VERMAR.find((s) => s.id === pendingLoginUser.sucursalId) || SUCURSALES_VERMAR[0];

    setSelectedUserId(pendingLoginUser.id);
    setIsValidating(true);
    setValidationResult(null);
    setPinErrorMsg('');

    onAddLog(
      'info',
      `👤 [AUTENTICACIÓN POS]: Usuario '${pendingLoginUser.nombre}' (${pendingLoginUser.rol.toUpperCase()}) firmado con PIN OK.`
    );

    setTimeout(() => {
      const result = performBranchValidation(pendingLoginUser, targetSucursal);
      setValidationResult(result);
      setIsValidating(false);

      setActiveUsuario(pendingLoginUser);
      setActiveSucursal(targetSucursal);
      setPendingLoginUser(null);

      if (!isAdmin && targetSucursal.id !== activeSucursal.id) {
        onAddLog(
          'info',
          `🔒 [RESTRICCIÓN DE PERFIL]: Acceso restringido a su sucursal asignada (${targetSucursal.nombreCorto}). Solo los Administradores pueden firmarse u operar en otras sucursales.`
        );
      } else {
        onAddLog(
          'sql',
          `✅ [SESIÓN ACTIVA]: BD Local '${targetSucursal.dbLocal}' y Nube ('${targetSucursal.dbCloud}') sincronizadas.`
        );
      }
    }, 400);
  };

  const handleManualBranchSelect = (sucursal: SucursalVermar) => {
    if (activeUsuario.rol !== 'admin') {
      onAddLog(
        'error',
        `🔒 [ACCESO RESTRINGIDO]: Solo usuarios con perfil ADMINISTRADOR pueden visualizar o cambiar la sucursal activa. El usuario '${activeUsuario.nombre}' está asignado a ${activeSucursal.nombreCorto}.`
      );
      return;
    }

    setActiveSucursal(sucursal);
    const result = performBranchValidation(activeUsuario, sucursal);
    setValidationResult(result);
    onAddLog(
      'info',
      `🏢 [SUCURSAL OPERATIVA ADMIN]: Administrador '${activeUsuario.nombre}' cambió operación a '${sucursal.nombre}' (SQLite: ${sucursal.dbLocal}).`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* MODAL HEADER */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-6 py-4 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/90 flex items-center justify-center text-white shadow-md border border-blue-400/30">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold uppercase tracking-tight text-white">
                Validación de Sucursal & Autenticación POS
              </h3>
              <p className="text-xs text-blue-200/80">
                Industrias Vermar — Control de Acceso por Perfil & PIN
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700/80 p-2 rounded-xl transition-colors cursor-pointer"
            title="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ACTIVE SUCURSAL BANNER */}
        <div className="bg-blue-50/80 dark:bg-blue-950/50 px-6 py-3.5 border-b border-blue-200/60 dark:border-blue-900/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="flex -space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse ring-2 ring-emerald-300" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-900 dark:text-blue-300">
                  SUCURSAL OPERANDO ACTIVA:
                </span>
                <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono text-xs font-bold shadow-2xs">
                  {activeSucursal.codigo}
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {activeSucursal.nombre}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end text-right">
            <span className="text-[11px] font-mono font-medium text-emerald-700 dark:text-emerald-400 flex items-center">
              <Database className="w-3 h-3 mr-1" />
              {activeSucursal.dbLocal}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center mt-0.5">
              <Cloud className="w-3 h-3 mr-1 text-blue-500" />
              Validada Local + Nube ({activeUsuario.rol === 'admin' ? 'Acceso Admin' : 'Asignada'})
            </span>
          </div>
        </div>

        {/* TAB STRIP */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950 px-6 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all flex items-center space-x-2 border-b-2 cursor-pointer ${
              activeTab === 'login'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Firmar Cajero / Autenticación PIN</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sucursales')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all flex items-center space-x-2 border-b-2 cursor-pointer ${
              activeTab === 'sucursales'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Red de Sucursales {activeUsuario.rol !== 'admin' && '🔒 (Admin)'}</span>
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'login' && (
            <div className="space-y-5">
              {/* MODAL DE PIN SI HAY UN USUARIO PENDIENTE */}
              {pendingLoginUser ? (
                <div className="bg-slate-50 dark:bg-slate-800/90 border-2 border-blue-500/80 rounded-2xl p-5 shadow-lg space-y-4 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">
                        <KeyRound className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase">
                          Ingrese PIN de Seguridad POS
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Autenticando a: <strong className="text-slate-900 dark:text-white">{pendingLoginUser.nombre}</strong>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingLoginUser(null)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="bg-blue-100/60 dark:bg-blue-950/70 border border-blue-300/60 dark:border-blue-800/60 rounded-xl p-3 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-900 dark:text-blue-300 block">
                        Perfil del Usuario:
                      </span>
                      <span className="text-xs font-bold text-blue-950 dark:text-blue-200 flex items-center">
                        {pendingLoginUser.rol === 'admin' && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-600 text-white text-[10px] font-black mr-1.5 uppercase">
                            ADMINISTRADOR GLOBAL
                          </span>
                        )}
                        {pendingLoginUser.rol === 'gerente' && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-black mr-1.5 uppercase">
                            GERENTE DE SUCURSAL
                          </span>
                        )}
                        {pendingLoginUser.rol === 'operador' && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-600 text-white text-[10px] font-black mr-1.5 uppercase">
                            OPERADOR POS
                          </span>
                        )}
                        <span>{pendingLoginUser.puesto}</span>
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 uppercase block font-medium">PIN Prueba:</span>
                      <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm">
                        {pendingLoginUser.pin}
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleConfirmPinLogin} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        PIN de 4 dígitos:
                      </label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="password"
                          maxLength={4}
                          autoFocus
                          value={inputPin}
                          onChange={(e) => {
                            setInputPin(e.target.value);
                            setPinErrorMsg('');
                          }}
                          placeholder="••••"
                          className="w-36 text-center font-mono text-lg font-extrabold tracking-widest px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => setInputPin(pendingLoginUser.pin)}
                          className="text-xs font-bold px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                        >
                          ⚡ Completar PIN ({pendingLoginUser.pin})
                        </button>
                      </div>
                      {pinErrorMsg && (
                        <p className="text-xs font-bold text-red-600 dark:text-red-400 mt-1.5">
                          ⚠️ {pinErrorMsg}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setPendingLoginUser(null)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer flex items-center space-x-1.5"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Firmar y Validar Sucursal</span>
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      1. Seleccione Cajero / Operador para Iniciar Sesión con PIN:
                    </label>
                    <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400">
                      🛡️ Admins pueden firmarse en cualquier sucursal
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {USUARIOS_VERMAR.map((usuario) => {
                      const isSelected = usuario.id === activeUsuario.id;
                      const suc = SUCURSALES_VERMAR.find((s) => s.id === usuario.sucursalId);
                      const isAdmin = usuario.rol === 'admin';
                      return (
                        <div
                          key={usuario.id}
                          onClick={() => handleSignIn(usuario.id)}
                          className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between ${
                            isSelected
                              ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 dark:border-blue-400 ring-2 ring-blue-500/20'
                              : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center space-x-1.5">
                              <span className="font-bold text-sm text-slate-900 dark:text-white">
                                {usuario.nombre}
                              </span>
                              {isSelected && (
                                <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                              {usuario.puesto}
                            </p>
                            <div className="flex flex-wrap items-center gap-1 pt-1">
                              {isAdmin ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border border-purple-300/50">
                                  🛡️ ADMINISTRADOR • ACCESO A TODAS
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                  {suc?.codigo} • {suc?.nombreCorto}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[10px] font-mono uppercase bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded font-bold block">
                              PIN ****
                            </span>
                            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold block mt-1">
                              Firmar →
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* AUTOMATIC VALIDATION BANNER */}
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <h4 className="text-xs font-black uppercase text-emerald-900 dark:text-emerald-300">
                      2. Auditoría Inteligente: Sucursal Local vs Nube
                    </h4>
                  </div>
                  {isValidating ? (
                    <span className="inline-flex items-center text-xs font-bold text-amber-700 dark:text-amber-300">
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      Validando base de datos...
                    </span>
                  ) : (
                    <span className="inline-flex items-center text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                      Validación Completa
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-lg border border-emerald-200/60 dark:border-emerald-800/60">
                    <span className="text-[10px] text-slate-500 uppercase block font-bold">
                      Base de Datos Local (SQLite3):
                    </span>
                    <span className="font-mono text-emerald-800 dark:text-emerald-300 font-bold block mt-0.5">
                      {activeSucursal.dbLocal}
                    </span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block mt-0.5">
                      ✓ Esquema validado • 100% Offline
                    </span>
                  </div>
                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-lg border border-emerald-200/60 dark:border-emerald-800/60">
                    <span className="text-[10px] text-slate-500 uppercase block font-bold">
                      Nodo Nube (Firestore Central):
                    </span>
                    <span className="font-mono text-blue-800 dark:text-blue-300 font-bold block mt-0.5">
                      {activeSucursal.dbCloud}
                    </span>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 block mt-0.5">
                      ✓ Sincronizado para {activeUsuario.nombre}
                    </span>
                  </div>
                </div>

                {validationResult && (
                  <div className="bg-emerald-100/60 dark:bg-emerald-900/40 p-2.5 rounded-lg text-xs font-medium text-emerald-900 dark:text-emerald-200 border border-emerald-300/60 dark:border-emerald-700/60">
                    <p className="flex items-center font-bold">
                      <Award className="w-4 h-4 mr-1.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{validationResult.message}</span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'sucursales' && (
            <div className="space-y-4">
              {/* ALERTA DE RESTRICCIÓN DE ACCESO SI NO ES ADMIN */}
              {activeUsuario.rol !== 'admin' && (
                <div className="bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700/80 rounded-xl p-3.5 flex items-start space-x-3 text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-extrabold uppercase">
                      Acceso Restringido a Red de Sucursales
                    </p>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                      Su usuario firmado (<strong>{activeUsuario.nombre}</strong> •{' '}
                      <strong>{activeUsuario.rol.toUpperCase()}</strong>) está asignado exclusivamente a{' '}
                      <strong>{activeSucursal.nombreCorto}</strong>. Solo los usuarios con perfil{' '}
                      <strong>ADMINISTRADOR</strong> tienen permiso para ver el listado de otras sucursales o firmarse en cualquier sucursal.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                  {activeUsuario.rol === 'admin'
                    ? 'Seleccione Sucursal Operativa (Acceso Administrador Global):'
                    : 'Sucursal Operativa Asignada:'}
                </h4>
                <div className="grid grid-cols-1 gap-3">
                  {SUCURSALES_VERMAR.map((suc) => {
                    const isCurrent = suc.id === activeSucursal.id;
                    const isAdmin = activeUsuario.rol === 'admin';
                    const isAllowed = isAdmin || suc.id === activeUsuario.sucursalId;

                    return (
                      <div
                        key={suc.id}
                        onClick={() => {
                          if (isAllowed) {
                            handleManualBranchSelect(suc);
                          }
                        }}
                        className={`p-4 rounded-xl border transition-all flex items-center justify-between ${
                          !isAllowed
                            ? 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60 cursor-not-allowed'
                            : isCurrent
                            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 dark:border-blue-400 ring-2 ring-blue-500/20 cursor-pointer'
                            : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-blue-400 cursor-pointer'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 font-mono text-xs font-extrabold">
                              {suc.codigo}
                            </span>
                            <h5 className="font-bold text-sm text-slate-900 dark:text-white">
                              {suc.nombre}
                            </h5>
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                                ACTIVA HOY
                              </span>
                            )}
                            {!isAllowed && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold flex items-center">
                                <Lock className="w-2.5 h-2.5 mr-1" />
                                SOLO ADMIN
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center">
                            <MapPin className="w-3.5 h-3.5 mr-1 text-slate-400 shrink-0" />
                            <span>{suc.direccion}</span>
                          </p>
                          <div className="flex items-center space-x-4 text-xs font-mono pt-1 text-slate-600 dark:text-slate-300">
                            <span className="flex items-center">
                              <Database className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                              {suc.dbLocal}
                            </span>
                            <span className="flex items-center">
                              <Phone className="w-3.5 h-3.5 mr-1 text-blue-500" />
                              {suc.telefono}
                            </span>
                          </div>
                        </div>

                        <div className="text-right pl-3 shrink-0">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300">
                            {suc.estatusSincronizacion}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="bg-slate-50 dark:bg-slate-900/90 px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center">
            <UserCheck className="w-4 h-4 mr-1.5 text-blue-600 dark:text-blue-400" />
            <span>
              Usuario firmado actual: <strong>{activeUsuario.nombre}</strong> ({activeUsuario.puesto}) •{' '}
              <span className="font-bold text-blue-600 dark:text-blue-400 uppercase">
                {activeUsuario.rol}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
          >
            Confirmar y Operar POS
          </button>
        </div>

      </div>
    </div>
  );
};

