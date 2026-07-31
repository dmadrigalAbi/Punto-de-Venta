import React, { useState } from 'react';
import {
  Lock,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  Building2,
  UserCheck,
  LogIn,
  CheckCircle2,
  MapPin,
  Database,
  Cloud,
  X,
  Search,
  Users,
  Award,
  ChevronRight,
  Sparkles,
  Sun,
  Moon
} from 'lucide-react';
import {
  USUARIOS_VERMAR,
  SUCURSALES_VERMAR,
  UsuarioOperador,
  SucursalVermar,
  performBranchValidation,
  getUsuariosVermar
} from '../data/sucursales';

interface LoginScreenProps {
  onLoginSuccess: (usuario: UsuarioOperador, sucursal: SucursalVermar) => void;
  onAddLog: (type: 'sql' | 'info' | 'quick_access' | 'cart' | 'error', msg: string) => void;
  defaultUsuario?: UsuarioOperador;
  defaultSucursal?: SucursalVermar;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
  onOpenUsuariosModal?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  onAddLog,
  defaultUsuario,
  defaultSucursal,
  isDarkMode = false,
  onToggleDarkMode,
  onOpenUsuariosModal
}) => {
  const [selectedUser, setSelectedUser] = useState<UsuarioOperador | null>(defaultUsuario || null);
  const [inputPin, setInputPin] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<'all' | 'admin' | 'supervision' | 'gerente' | 'operador'>('all');

  // Sucursal seleccionada (si es Admin, puede elegir cualquiera; si no, es su sucursal fija)
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    defaultSucursal?.id || defaultUsuario?.sucursalId || 'CDMX-01'
  );

  // Al seleccionar un usuario, configuramos la sucursal por defecto
  const handleSelectUser = (user: UsuarioOperador) => {
    setSelectedUser(user);
    setInputPin('');
    setPinError('');
    // Si no es admin, obligatoriamente se fija a su sucursal asignada
    if (user.rol !== 'admin') {
      setSelectedBranchId(user.sucursalId);
    } else {
      // Si es admin, puede quedarse en la que ya estaba seleccionada o la de matriz
      setSelectedBranchId(user.sucursalId || 'CDMX-01');
    }
  };

  const handlePinInput = (digit: string) => {
    if (inputPin.length < 4) {
      const nextPin = inputPin + digit;
      setInputPin(nextPin);
      setPinError('');
    }
  };

  const handleBackspace = () => {
    setInputPin((prev) => prev.slice(0, -1));
    setPinError('');
  };

  const handleClearPin = () => {
    setInputPin('');
    setPinError('');
  };

  const handleQuickFillPin = (pin: string) => {
    setInputPin(pin);
    setPinError('');
  };

  const handleSubmitLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedUser) {
      setPinError('Seleccione un usuario de la lista');
      return;
    }

    if (inputPin !== selectedUser.pin) {
      setPinError('PIN de seguridad incorrecto. Intente nuevamente.');
      return;
    }

    const targetBranch = SUCURSALES_VERMAR.find((s) => s.id === selectedBranchId) || SUCURSALES_VERMAR[0];

    // Validación extra de seguridad: solo Admins pueden firmarse en una sucursal distinta a la suya
    if (selectedUser.rol !== 'admin' && targetBranch.id !== selectedUser.sucursalId) {
      setPinError('Acceso restringido: Solo Administradores pueden firmarse en una sucursal distinta a la suya.');
      return;
    }

    const validationResult = performBranchValidation(selectedUser, targetBranch);

    onAddLog(
      'info',
      `👤 [INICIO DE SESIÓN POS]: ${validationResult.message}`
    );

    if (selectedUser.rol === 'admin') {
      onAddLog(
        'sql',
        `🛡️ [ACCESO ADMINISTRADOR]: Sesión global iniciada en sucursal '${targetBranch.nombre}' (BD Local: ${targetBranch.dbLocal}).`
      );
    } else {
      onAddLog(
        'sql',
        `✅ [SESIÓN OPERADOR]: Conectado a BD Local '${targetBranch.dbLocal}' en sucursal asignada (${targetBranch.codigo}).`
      );
    }

    onLoginSuccess(selectedUser, targetBranch);
  };

  const filteredUsers = getUsuariosVermar().filter((u) => {
    const matchesSearch =
      u.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.puesto.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.sucursalId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = selectedRoleFilter === 'all' || u.rol === selectedRoleFilter;
    return matchesSearch && matchesRole;
  });

  const selectedUserBranch = SUCURSALES_VERMAR.find((s) => s.id === selectedBranchId) || SUCURSALES_VERMAR[0];

  return (
    <div className="min-h-screen bg-slate-100/90 dark:bg-slate-900 text-slate-900 dark:text-white flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans selection:bg-blue-600 selection:text-white transition-colors duration-200">
      {/* Encabezado Principal POS */}
      <header className="max-w-6xl mx-auto w-full flex flex-wrap items-center justify-between gap-4 py-3 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center font-black text-xl text-white shadow-lg shadow-blue-500/20 ring-1 ring-white/20">
            IV
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-black tracking-tight text-slate-900 dark:text-white uppercase">
                INDUSTRIAS VERMAR
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30">
                POS WEB v2.4
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Distribuidora de Parches, Cámaras y Accesorios para Llantas • RFC: IVE-980412-HM8
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-1.5 flex items-center space-x-2 shadow-2xs">
            <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-slate-700 dark:text-slate-300 font-mono font-bold">SQLite Local + Nube</span>
          </div>
          <div className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 rounded-xl px-3 py-1.5 flex items-center space-x-2 shadow-2xs">
            <Cloud className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="text-blue-900 dark:text-blue-200 font-extrabold">Control Multisucursal</span>
          </div>

          {onOpenUsuariosModal && (
            <button
              type="button"
              onClick={onOpenUsuariosModal}
              className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl px-3 py-1.5 flex items-center space-x-1.5 font-extrabold shadow-sm transition-all cursor-pointer text-xs"
              title="Catálogo de Alta de Usuarios (Nube / Local)"
            >
              <span>👥 Catálogo Usuarios</span>
            </button>
          )}

          {/* Botón Switch Modo Claro / Oscuro */}
          {onToggleDarkMode && (
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="px-3.5 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center space-x-2 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 shadow-xs active:scale-95"
              title={isDarkMode ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
            >
              {isDarkMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="font-extrabold text-xs">Modo Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="font-extrabold text-xs">Modo Oscuro</span>
                </>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Contenedor Central del Login */}
      <main className="max-w-6xl mx-auto w-full my-6 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* COLUMNA IZQUIERDA: Selección de Usuario / Operador (7 columnas) */}
          <div className="lg:col-span-7 bg-white/95 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-xl dark:shadow-2xl backdrop-blur-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700/70 pb-4">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center">
                  <Users className="w-5 h-5 mr-2 text-blue-600 dark:text-blue-400" />
                  <span>1. Seleccione Operador para Firmar</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  El perfil determina el acceso a sucursales y permisos de administración.
                </p>
              </div>

              {/* Filtro por rol */}
              <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-900/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                {(['all', 'admin', 'gerente', 'operador'] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setSelectedRoleFilter(role)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase transition-all cursor-pointer ${
                      selectedRoleFilter === role
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {role === 'all' ? 'Todos' : role}
                  </button>
                ))}
              </div>
            </div>

            {/* Barra de Búsqueda */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por nombre, puesto o sucursal (ej: CDMX, GDL, Admin)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Listado de usuarios con Scroll */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
              {filteredUsers.map((user) => {
                const isSelected = selectedUser?.id === user.id;
                const isAdmin = user.rol === 'admin';
                const userBranch = SUCURSALES_VERMAR.find((s) => s.id === user.sucursalId);

                return (
                  <div
                    key={user.id}
                    onClick={() => handleSelectUser(user)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-600/20 border-blue-500 ring-2 ring-blue-500/40 shadow-md'
                        : 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700/70 hover:border-blue-400/60 hover:bg-slate-100 dark:hover:bg-slate-900/80'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white leading-snug">
                          {user.nombre}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        )}
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                        {user.puesto}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {isAdmin ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-500/40 uppercase">
                            🛡️ ADMIN • ACCESO TOTAL
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 uppercase">
                            📍 {userBranch?.codigo} • {userBranch?.nombreCorto}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
                      <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                        PIN: ****
                      </span>
                      <span className={`font-bold uppercase ${
                        isSelected ? 'text-blue-600 dark:text-blue-300' : 'text-slate-500 dark:text-slate-400'
                      }`}>
                        {isSelected ? 'Seleccionado ✓' : 'Clic para firmar →'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* COLUMNA DERECHA: Autenticación PIN y Selección de Sucursal (5 columnas) */}
          <div className="lg:col-span-5 bg-white/95 dark:bg-slate-800/80 border-2 border-blue-500/40 dark:border-blue-500/60 rounded-3xl p-5 sm:p-6 shadow-xl dark:shadow-2xl backdrop-blur-md space-y-5">
            <div className="border-b border-slate-200 dark:border-slate-700/70 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center">
                  <KeyRound className="w-5 h-5 mr-2 text-emerald-600 dark:text-emerald-400" />
                  <span>2. Autenticación y Sucursal</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ingrese PIN y confirme la sucursal de operación.
                </p>
              </div>
              {selectedUser && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setInputPin('');
                    setPinError('');
                  }}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-xs font-bold"
                  title="Cambiar usuario"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            {selectedUser ? (
              <form onSubmit={handleSubmitLogin} className="space-y-5">
                {/* Tarjeta del Usuario Seleccionado */}
                <div className="bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Usuario Operador:
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                      selectedUser.rol === 'admin'
                        ? 'bg-purple-600 text-white'
                        : selectedUser.rol === 'gerente'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-extrabold'
                    }`}>
                      {selectedUser.rol === 'admin' ? '🛡️ ADMINISTRADOR GLOBAL' : selectedUser.rol}
                    </span>
                  </div>
                  <div className="font-extrabold text-slate-900 dark:text-white text-sm">
                    {selectedUser.nombre}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {selectedUser.puesto}
                  </div>
                </div>

                {/* CONTROL DE SUCURSALES (ACCESO ADMIN VS RESTRINGIDO) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold uppercase text-slate-700 dark:text-slate-300 flex items-center">
                      <Building2 className="w-4 h-4 mr-1.5 text-blue-600 dark:text-blue-400" />
                      <span>Sucursal Operativa:</span>
                    </label>
                    {selectedUser.rol === 'admin' ? (
                      <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 uppercase bg-emerald-100 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/30 px-2 py-0.5 rounded-full">
                        ✓ Permitido en cualquier sucursal
                      </span>
                    ) : (
                      <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-400 uppercase bg-amber-100 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 px-2 py-0.5 rounded-full">
                        🔒 Solo sucursal asignada
                      </span>
                    )}
                  </div>

                  {selectedUser.rol === 'admin' ? (
                    <div className="space-y-2">
                      <select
                        value={selectedBranchId}
                        onChange={(e) => setSelectedBranchId(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-blue-500 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-400"
                      >
                        {SUCURSALES_VERMAR.map((s) => (
                          <option key={s.id} value={s.id}>
                            🏢 {s.codigo} • {s.nombreCorto} ({s.dbLocal})
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-blue-900 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/60 rounded-xl p-2.5 flex items-start space-x-2">
                        <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>
                          Como <strong>Administrador Global</strong>, tiene permisos para ver las 6 sucursales y firmar sesión en cualquiera de ellas.
                        </span>
                      </p>
                    </div>
                  ) : (
                    <div className="bg-slate-50 dark:bg-slate-900/90 border border-amber-500/40 rounded-xl p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-xs text-slate-900 dark:text-white">
                        <span>{selectedUserBranch.nombreCorto}</span>
                        <span className="text-amber-600 dark:text-amber-400 font-mono text-[11px]">
                          [{selectedUserBranch.codigo}]
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                        📍 <strong>Sucursal Asignada:</strong> {selectedUserBranch.direccion}
                      </p>
                      <div className="pt-1 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                        <span>BD Local: <strong>{selectedUserBranch.dbLocal}</strong></span>
                        <span className="text-amber-600 dark:text-amber-400 font-bold">Solo Admin puede cambiar</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* INGRESO DE PIN CON TECLADO NUMÉRICO POS */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold uppercase text-slate-700 dark:text-slate-300">
                      PIN de Seguridad POS (4 dígitos):
                    </label>
                    <button
                      type="button"
                      onClick={() => handleQuickFillPin(selectedUser.pin)}
                      className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 px-2.5 py-1 rounded-lg border border-emerald-300 dark:border-emerald-500/30 transition-colors cursor-pointer flex items-center space-x-1"
                    >
                      <span>⚡ Probar PIN:</span>
                      <span className="font-mono font-black underline">{selectedUser.pin}</span>
                    </button>
                  </div>

                  {/* Campo visual del PIN */}
                  <div className="flex items-center justify-center space-x-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-4">
                    {[0, 1, 2, 3].map((index) => {
                      const hasDigit = inputPin.length > index;
                      return (
                        <div
                          key={index}
                          className={`w-12 h-14 rounded-xl border-2 flex items-center justify-center text-2xl font-black font-mono transition-all ${
                            hasDigit
                              ? 'bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-500/20'
                              : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-600'
                          }`}
                        >
                          {hasDigit ? '•' : ''}
                        </div>
                      );
                    })}
                  </div>

                  {/* Teclado en pantalla (Numpad) */}
                  <div className="grid grid-cols-3 gap-2">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        onClick={() => handlePinInput(digit)}
                        className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-600 text-slate-900 dark:text-white font-extrabold text-base transition-colors cursor-pointer active:scale-95 border border-slate-200 dark:border-slate-600/80 shadow-2xs"
                      >
                        {digit}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleClearPin}
                      className="py-3 rounded-xl bg-red-100 hover:bg-red-200 dark:bg-red-500/20 dark:hover:bg-red-500/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30 font-extrabold text-xs transition-colors cursor-pointer active:scale-95 uppercase"
                    >
                      Limpiar
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePinInput('0')}
                      className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-600 text-slate-900 dark:text-white font-extrabold text-base transition-colors cursor-pointer active:scale-95 border border-slate-200 dark:border-slate-600/80 shadow-2xs"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={handleBackspace}
                      className="py-3 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700/80 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600/80 font-extrabold text-xs transition-colors cursor-pointer active:scale-95 uppercase"
                    >
                      ⌫ Borrar
                    </button>
                  </div>

                  {pinError && (
                    <div className="bg-red-100 dark:bg-red-500/20 border border-red-300 dark:border-red-500/50 rounded-xl p-3 text-xs font-bold text-red-800 dark:text-red-300 flex items-center space-x-2">
                      <ShieldAlert className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
                      <span>{pinError}</span>
                    </div>
                  )}
                </div>

                {/* BOTÓN SUBMIT LOGIN */}
                <button
                  type="submit"
                  disabled={inputPin.length !== 4}
                  className={`w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider transition-all flex items-center justify-center space-x-2 ${
                    inputPin.length === 4
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-xl shadow-blue-600/30 cursor-pointer active:scale-95'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <LogIn className="w-5 h-5" />
                  <span>Iniciar Sesión en {selectedUserBranch.nombreCorto}</span>
                </button>
              </form>
            ) : (
              <div className="py-12 px-6 text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-blue-600 dark:text-blue-400">
                  <UserCheck className="w-7 h-7" />
                </div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white uppercase">
                  Seleccione un Operador
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                  Haga clic en cualquiera de los usuarios de la lista izquierda para ingresar su PIN y acceder al POS.
                </p>
                <div className="pt-2">
                  <span className="inline-block px-3 py-1 rounded-full bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-500/30 text-[11px] font-bold">
                    🛡️ Admins eligen sucursal libremente
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Pie de Página */}
      <footer className="max-w-6xl mx-auto w-full pt-4 border-t border-slate-200 dark:border-slate-800 text-center text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
        <span>
          © {new Date().getFullYear()} <strong>INDUSTRIAS VERMAR, S.A. DE C.V.</strong> — Todos los derechos reservados.
        </span>
        <span className="flex items-center space-x-1.5 font-mono text-emerald-600 dark:text-emerald-400">
          <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-ping" />
          <span>Sincronización Local + Nube Activa</span>
        </span>
      </footer>
    </div>
  );
};
