import React, { useState } from 'react';
import {
  Users,
  Cloud,
  Database,
  UserPlus,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Building2,
  KeyRound,
  Trash2,
  Edit2,
  X,
  Info,
  Sparkles,
  RefreshCw,
  Maximize2,
  Minimize2
} from 'lucide-react';
import {
  UsuarioOperador,
  SucursalVermar,
  SUCURSALES_VERMAR,
  getUsuariosVermar,
  addUsuarioVermar,
  deleteUsuarioVermar,
  getUsuariosForLocalBranch
} from '../data/sucursales';

interface UsuariosCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSucursal: SucursalVermar;
  activeUsuario: UsuarioOperador;
  onAddLog: (type: 'sql' | 'info' | 'quick_access' | 'cart' | 'error', msg: string) => void;
  onUsuariosUpdated?: () => void;
}

export const UsuariosCatalogModal: React.FC<UsuariosCatalogModalProps> = ({
  isOpen,
  onClose,
  activeSucursal,
  activeUsuario,
  onAddLog,
  onUsuariosUpdated
}) => {
  const [activeTab, setActiveTab] = useState<'cloud_all' | 'local_branch'>('cloud_all');
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  // Form State
  const [nombre, setNombre] = useState<string>('');
  const [puesto, setPuesto] = useState<string>('');
  const [rol, setRol] = useState<'operador' | 'gerente' | 'admin' | 'supervision'>('operador');
  const [sucursalId, setSucursalId] = useState<string>(activeSucursal.id);
  const [pin, setPin] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const [usuariosList, setUsuariosList] = useState<UsuarioOperador[]>(getUsuariosVermar());
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);

  if (!isOpen) return null;

  const refreshList = () => {
    setUsuariosList(getUsuariosVermar());
    if (onUsuariosUpdated) onUsuariosUpdated();
  };

  const handleOpenNewForm = () => {
    setEditingUserId(null);
    setNombre('');
    setPuesto('');
    setRol('operador');
    setSucursalId(activeSucursal.id);
    setPin('');
    setFormError('');
    setShowForm(true);
  };

  const handleOpenEditForm = (u: UsuarioOperador) => {
    setEditingUserId(u.id);
    setNombre(u.nombre);
    setPuesto(u.puesto);
    setRol(u.rol);
    setSucursalId(u.sucursalId);
    setPin(u.pin);
    setFormError('');
    setShowForm(true);
  };

  const handleSaveUsuario = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!nombre.trim()) {
      setFormError('Por favor ingrese el Nombre completo.');
      return;
    }
    if (!puesto.trim()) {
      setFormError('Por favor ingrese el Puesto / Cargo.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setFormError('El PIN debe constar exactamente de 4 dígitos numéricos (ej. 1234).');
      return;
    }

    const targetSucursal = SUCURSALES_VERMAR.find((s) => s.id === sucursalId) || activeSucursal;
    const isGlobalRole = rol === 'admin' || rol === 'supervision';

    const newUsuario: UsuarioOperador = {
      id: editingUserId || `USER-${Date.now().toString().slice(-6)}`,
      nombre: nombre.trim(),
      puesto: puesto.trim(),
      sucursalId: sucursalId,
      rol: rol,
      pin: pin,
      estadoValidacion: 'Validado Global Local + Nube ✓'
    };

    addUsuarioVermar(newUsuario);
    refreshList();
    setShowForm(false);

    // Registro del log según reglas solicitadas
    const logAction = editingUserId ? 'actualizado' : 'dado de alta';
    onAddLog(
      'sql',
      `INSERT INTO usuarios_cloud (id, nombre, puesto, sucursal_id, rol, pin) VALUES ('${newUsuario.id}', '${newUsuario.nombre}', '${newUsuario.puesto}', '${newUsuario.sucursalId}', '${newUsuario.rol}', '****');`
    );
    onAddLog(
      'info',
      `☁️ [ALTA EN NUBE]: Usuario '${newUsuario.nombre}' (${newUsuario.rol.toUpperCase()}) ${logAction} en el catálogo global de la nube.`
    );

    if (isGlobalRole || sucursalId === activeSucursal.id) {
      onAddLog(
        'info',
        `💻 [SINCRONIZACIÓN BD LOCAL - ${activeSucursal.codigo}]: El usuario '${newUsuario.nombre}' (${newUsuario.rol === 'supervision' ? 'Supervisión y Control' : newUsuario.rol === 'admin' ? 'Admin General' : 'Asignado a sucursal'}) se ha guardado en la base de datos local SQLite de ${activeSucursal.nombreCorto}.`
      );
    } else {
      onAddLog(
        'info',
        `💻 [SINCRONIZACIÓN BD LOCAL]: El usuario '${newUsuario.nombre}' se guardará en la BD Local de sucursal [${targetSucursal.codigo}] (${targetSucursal.nombreCorto}). No se incluye en la BD local de [${activeSucursal.codigo}] según regla de aislamiento.`
      );
    }
  };

  const handleDeleteUsuario = (u: UsuarioOperador) => {
    if (u.rol === 'admin' && usuariosList.filter((x) => x.rol === 'admin').length <= 1) {
      alert('No es posible eliminar el último Administrador General del sistema.');
      return;
    }
    if (window.confirm(`¿Confirma eliminar al usuario '${u.nombre}' de la nube y bases de datos locales?`)) {
      deleteUsuarioVermar(u.id);
      refreshList();
      onAddLog(
        'info',
        `🗑️ [CATÁLOGO USUARIOS]: Usuario '${u.nombre}' eliminado del catálogo en Nube y purgado de BD locales.`
      );
    }
  };

  const localBranchUsers = getUsuariosForLocalBranch(activeSucursal.id);

  return (
    <div
      className={`fixed inset-0 z-50 transition-all ${
        isFullScreen
          ? 'bg-white dark:bg-slate-900 p-0 flex flex-col'
          : 'bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200'
      }`}
    >
      <div
        className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden transition-all duration-200 ${
          isFullScreen
            ? 'w-full h-full max-w-none max-h-none rounded-none border-0 flex-1'
            : 'max-w-4xl w-full max-h-[90vh] rounded-3xl'
        }`}
      >
        
        {/* Header del Modal */}
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Catálogo de Alta de Usuarios
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700">
                  Nube + BD Local
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Administración centralizada • Regla de replicación por sucursal activa
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setIsFullScreen(!isFullScreen)}
              className="w-10 h-10 rounded-xl bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all cursor-pointer"
              title={isFullScreen ? 'Restaurar tamaño normal' : 'Pantalla completa'}
            >
              {isFullScreen ? (
                <Minimize2 className="w-5 h-5" />
              ) : (
                <Maximize2 className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsFullScreen(false);
                onClose();
              }}
              className="w-10 h-10 rounded-xl bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all cursor-pointer"
              title="Cerrar modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Reglas del Sistema - Explicación de las 2 reglas */}
        <div className="px-5 sm:px-6 py-3 bg-blue-50/70 dark:bg-blue-950/40 border-b border-blue-200/80 dark:border-blue-900/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 font-black text-blue-950 dark:text-blue-200">
              <Cloud className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>1. Alta Global en la Nube:</span>
              <span className="font-normal text-slate-700 dark:text-slate-300">
                Todos los usuarios se dan de alta y respaldan en el servidor central Cloud.
              </span>
            </div>
            <div className="flex items-center space-x-2 font-black text-emerald-950 dark:text-emerald-300">
              <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>2. Sincronización BD Local:</span>
              <span className="font-normal text-slate-700 dark:text-slate-300">
                En la BD local solo se guardan usuarios de la sucursal asignada +{' '}
                <strong>Admin General</strong> y <strong>Supervisión y Control</strong>.
              </span>
            </div>
          </div>

          {!showForm && (
            <button
              onClick={handleOpenNewForm}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-blue-600/20 transition-all flex items-center space-x-1.5 cursor-pointer shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Alta en Nube</span>
            </button>
          )}
        </div>

        {/* Contenido Principal (Formulario o Listas por Pestañas) */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {showForm ? (
            <form onSubmit={handleSaveUsuario} className="space-y-5 max-w-2xl mx-auto bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 sm:p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center">
                  <UserPlus className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" />
                  <span>
                    {editingUserId ? 'Editar Usuario en Catálogo Nube' : 'Nuevo Usuario (Alta en Nube)'}
                  </span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold flex items-center space-x-1"
                >
                  <X className="w-4 h-4" />
                  <span>Cancelar</span>
                </button>
              </div>

              {formError && (
                <div className="bg-red-50 dark:bg-red-500/20 border border-red-300 dark:border-red-500/50 rounded-xl p-3 text-xs font-bold text-red-800 dark:text-red-300 flex items-center space-x-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nombre Completo *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Daniel Madrigal R."
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Puesto / Cargo *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Cajero Turno Matutino / Auditora"
                    value={puesto}
                    onChange={(e) => setPuesto(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Perfil / Rol de Seguridad *
                  </label>
                  <select
                    value={rol}
                    onChange={(e) => setRol(e.target.value as any)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                  >
                    <option value="operador">Cajero / Operador (Solo Sucursal Asignada)</option>
                    <option value="gerente">Gerente de Sucursal (Solo Sucursal Asignada)</option>
                    <option value="supervision">Supervisión y Control (✔ Acceso Global y BD Local en todas)</option>
                    <option value="admin">Administrador General (✔ Acceso Global y BD Local en todas)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Sucursal Asignada *
                  </label>
                  <select
                    value={sucursalId}
                    onChange={(e) => setSucursalId(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                  >
                    {SUCURSALES_VERMAR.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.codigo} • {s.nombreCorto} ({s.dbLocal})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    PIN de Seguridad POS (4 dígitos) *
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    required
                    placeholder="••••"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full max-w-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono font-black tracking-widest text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Este PIN permitirá firmar sesión rápida al operador en el POS y cortes de caja.
                  </p>
                </div>
              </div>

              {/* Caja informativa de reglas del rol seleccionado */}
              <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs space-y-1">
                <div className="font-bold text-blue-900 dark:text-blue-200 flex items-center space-x-1.5">
                  <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>Destino de Almacenamiento según Regla:</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-snug">
                  1. <strong>Nube (Cloud DB):</strong> Se dará de alta en el servidor central instantáneamente.
                </p>
                <p className="text-slate-700 dark:text-slate-300 leading-snug">
                  2. <strong>BD Local SQLite:</strong>{' '}
                  {rol === 'admin' || rol === 'supervision' ? (
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                      ✔ Por ser perfil {rol === 'admin' ? 'Administrador General' : 'Supervisión y Control'}, se guardará en la base de datos local de las 6 sucursales.
                    </span>
                  ) : sucursalId === activeSucursal.id ? (
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                      ✔ Se guardará en la BD Local de {activeSucursal.nombreCorto} ({activeSucursal.dbLocal}).
                    </span>
                  ) : (
                    <span className="text-amber-700 dark:text-amber-400 font-bold">
                      ⚠ Solo se guardará en la BD Local de la sucursal {sucursalId}. NO existirá en la BD local de {activeSucursal.codigo}.
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-md shadow-blue-600/30 transition-all cursor-pointer"
                >
                  {editingUserId ? 'Guardar Cambios en Nube & Local' : 'Confirmar Alta en Nube'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Pestañas de Vista (Todos en Nube vs BD Local Sucursal Activa) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setActiveTab('cloud_all')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center space-x-2 ${
                      activeTab === 'cloud_all'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Cloud className="w-4 h-4" />
                    <span>Catálogo Global en la Nube ({usuariosList.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('local_branch')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center space-x-2 ${
                      activeTab === 'local_branch'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Database className="w-4 h-4" />
                    <span>BD Local {activeSucursal.codigo} ({localBranchUsers.length})</span>
                  </button>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {activeTab === 'cloud_all'
                    ? '☁️ Mostrando los 100% usuarios sincronizados en la Nube'
                    : `💻 BD Local ${activeSucursal.dbLocal} (Sucursal + Admin + Supervisión)`}
                </div>
              </div>

              {/* Lista de usuarios */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {(activeTab === 'cloud_all' ? usuariosList : localBranchUsers).map((u) => {
                  const branch = SUCURSALES_VERMAR.find((s) => s.id === u.sucursalId) || activeSucursal;
                  const isGlobalRole = u.rol === 'admin' || u.rol === 'supervision';
                  const isLocalPresent = localBranchUsers.some((x) => x.id === u.id);

                  return (
                    <div
                      key={u.id}
                      className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                                {u.nombre}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                              {u.puesto}
                            </p>
                          </div>

                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => handleOpenEditForm(u)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                              title="Editar Usuario"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteUsuario(u)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                              title="Eliminar Usuario"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Badges de rol y sucursal */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              u.rol === 'admin'
                                ? 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-500/40'
                                : u.rol === 'supervision'
                                ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-500/40'
                                : u.rol === 'gerente'
                                ? 'bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-500/40'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {u.rol === 'admin'
                              ? '🛡️ ADMINISTRADOR GENERAL'
                              : u.rol === 'supervision'
                              ? '👁️ SUPERVISIÓN Y CONTROL'
                              : u.rol === 'gerente'
                              ? '👔 GERENTE SUCURSAL'
                              : '👤 OPERADOR / CAJERO'}
                          </span>

                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300">
                            📍 {branch.codigo} ({branch.nombreCorto})
                          </span>
                        </div>
                      </div>

                      {/* Estado de sincronización en BD Local vs Nube */}
                      <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-[11px]">
                        <div className="flex items-center space-x-1 font-mono text-slate-500 dark:text-slate-400">
                          <KeyRound className="w-3.5 h-3.5 text-blue-500" />
                          <span>PIN: ••••</span>
                        </div>

                        <div className="flex items-center space-x-1.5 font-extrabold">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] flex items-center space-x-1 ${
                              isLocalPresent
                                ? 'bg-emerald-100 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-400'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isLocalPresent ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            <span>
                              {isLocalPresent
                                ? isGlobalRole
                                  ? '✔ BD Local (Acceso Global)'
                                  : '✔ BD Local (Sucursal)'
                                : '☁ Solo Nube (Otra Sucursal)'}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer del Modal */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-600 dark:text-slate-400 font-medium">
            <span>
              Total en Nube:{' '}
              <strong className="text-slate-900 dark:text-white">{usuariosList.length}</strong> usuarios • En BD
              Local de {activeSucursal.codigo}:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">{localBranchUsers.length}</strong>{' '}
              usuarios
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-extrabold transition-all cursor-pointer"
          >
            Cerrar Catálogo
          </button>
        </div>
      </div>
    </div>
  );
};
