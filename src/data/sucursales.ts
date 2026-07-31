export interface SucursalVermar {
  id: string;
  nombre: string;
  nombreCorto: string;
  codigo: string;
  dbLocal: string;
  dbCloud: string;
  direccion: string;
  telefono: string;
  rfc: string;
  estatusSincronizacion: 'Sincronizada' | 'Pendiente' | 'Modo Local';
}

export interface UsuarioOperador {
  id: string;
  nombre: string;
  puesto: string;
  sucursalId: string;
  rol: 'operador' | 'gerente' | 'admin' | 'supervision';
  pin: string;
  estadoValidacion: string;
}

export interface BranchValidationResult {
  isSuccess: boolean;
  user: UsuarioOperador;
  sucursal: SucursalVermar;
  localDbStatus: 'CONECTADO_OK' | 'NO_ENCONTRADA';
  cloudDbStatus: 'SINCRONIZADO_OK' | 'DESCONECTADO';
  timestamp: string;
  message: string;
}

export const SUCURSALES_VERMAR: SucursalVermar[] = [
  {
    id: 'CDMX-01',
    nombre: 'Sucursal Matriz - Ciudad de México',
    nombreCorto: 'Matriz CDMX',
    codigo: 'CDMX-01',
    dbLocal: 'industrias_vermar_cdmx.db',
    dbCloud: 'firestore://vermar-cloud-cdmx-prod',
    direccion: 'Av. Insurgentes Sur 1450, Col. Actipan, Benito Juárez, 03230 Ciudad de México, CDMX',
    telefono: '(55) 8920-1122',
    rfc: 'IVE-980412-HM8',
    estatusSincronizacion: 'Sincronizada'
  },
  {
    id: 'GDL-02',
    nombre: 'Sucursal Occidente - Guadalajara',
    nombreCorto: 'Occidente GDL',
    codigo: 'GDL-02',
    dbLocal: 'industrias_vermar_gdl.db',
    dbCloud: 'firestore://vermar-cloud-gdl-prod',
    direccion: 'Av. Mariano Otero 3200, Col. Verde Valle, 44550 Guadalajara, Jal.',
    telefono: '(33) 3640-8890',
    rfc: 'IVE-980412-HM8',
    estatusSincronizacion: 'Sincronizada'
  },
  {
    id: 'MTY-03',
    nombre: 'Sucursal Norte - Monterrey',
    nombreCorto: 'Norte MTY',
    codigo: 'MTY-03',
    dbLocal: 'industrias_vermar_mty.db',
    dbCloud: 'firestore://vermar-cloud-mty-prod',
    direccion: 'Av. Gonzalitos 800, Col. Chepevera, 64030 Monterrey, N.L.',
    telefono: '(81) 8345-9000',
    rfc: 'IVE-980412-HM8',
    estatusSincronizacion: 'Sincronizada'
  },
  {
    id: 'PUE-04',
    nombre: 'Sucursal Oriente / Bajío - Puebla',
    nombreCorto: 'Oriente PUE',
    codigo: 'PUE-04',
    dbLocal: 'industrias_vermar_pue.db',
    dbCloud: 'firestore://vermar-cloud-pue-prod',
    direccion: 'Blvd. Hermanos Serdán 450, Col. San Rafael Oriente, 72020 Puebla, Pue.',
    telefono: '(222) 248-1150',
    rfc: 'IVE-980412-HM8',
    estatusSincronizacion: 'Sincronizada'
  }
];

export const USUARIOS_VERMAR: UsuarioOperador[] = [
  {
    id: 'admin-1',
    nombre: 'Daniel Madrigal (Admin General)',
    puesto: 'Director General / Administrador POS',
    sucursalId: 'CDMX-01',
    rol: 'admin',
    pin: '0000',
    estadoValidacion: 'Validado Global Local + Nube ✓'
  },
  {
    id: 'admin-2',
    nombre: 'Elena Vázquez (Auditora Admin)',
    puesto: 'Supervisión y Control Multisucursal',
    sucursalId: 'CDMX-01',
    rol: 'supervision',
    pin: '8888',
    estadoValidacion: 'Validado Global Local + Nube ✓'
  },
  {
    id: 'user-1',
    nombre: 'Carlos Mendoza',
    puesto: 'Gerente General Matriz CDMX',
    sucursalId: 'CDMX-01',
    rol: 'gerente',
    pin: '1001',
    estadoValidacion: 'Validado Local + Nube ✓'
  },
  {
    id: 'user-2',
    nombre: 'Operador Mostrador (Caja 1)',
    puesto: 'Cajero Principal CDMX',
    sucursalId: 'CDMX-01',
    rol: 'operador',
    pin: '1234',
    estadoValidacion: 'Validado Local + Nube ✓'
  },
  {
    id: 'user-3',
    nombre: 'Ana Torres',
    puesto: 'Caja 2 / Refacciones y Accesorios',
    sucursalId: 'CDMX-01',
    rol: 'operador',
    pin: '2002',
    estadoValidacion: 'Validado Local + Nube ✓'
  },
  {
    id: 'user-4',
    nombre: 'Fernando López',
    puesto: 'Gerente Sucursal Occidente',
    sucursalId: 'GDL-02',
    rol: 'gerente',
    pin: '3001',
    estadoValidacion: 'Validado Local + Nube ✓'
  },
  {
    id: 'user-5',
    nombre: 'Mariana Rojas',
    puesto: 'Caja 1 Guadalajara',
    sucursalId: 'GDL-02',
    rol: 'operador',
    pin: '3002',
    estadoValidacion: 'Validado Local + Nube ✓'
  },
  {
    id: 'user-6',
    nombre: 'Alejandro Garza',
    puesto: 'Gerente Sucursal Norte',
    sucursalId: 'MTY-03',
    rol: 'gerente',
    pin: '4001',
    estadoValidacion: 'Validado Local + Nube ✓'
  },
  {
    id: 'user-7',
    nombre: 'Lorena Treviño',
    puesto: 'Caja 1 Monterrey',
    sucursalId: 'MTY-03',
    rol: 'operador',
    pin: '4002',
    estadoValidacion: 'Validado Local + Nube ✓'
  },
  {
    id: 'user-8',
    nombre: 'Patricia Morales',
    puesto: 'Gerente Sucursal Oriente',
    sucursalId: 'PUE-04',
    rol: 'gerente',
    pin: '5001',
    estadoValidacion: 'Validado Local + Nube ✓'
  },
  {
    id: 'user-9',
    nombre: 'Daniel Juárez',
    puesto: 'Caja 1 Puebla',
    sucursalId: 'PUE-04',
    rol: 'operador',
    pin: '5002',
    estadoValidacion: 'Validado Local + Nube ✓'
  }
];

const LOCAL_STORAGE_SUCURSAL_KEY = 'vermar_pos_active_sucursal_id';
const LOCAL_STORAGE_USER_KEY = 'vermar_pos_active_user_id';
const LOCAL_STORAGE_USUARIOS_KEY = 'vermar_pos_usuarios_list_v1';

export function getUsuariosVermar(): UsuarioOperador[] {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_USUARIOS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Could not load usuarios from localStorage:', e);
  }
  return USUARIOS_VERMAR;
}

export function saveUsuariosVermar(list: UsuarioOperador[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_USUARIOS_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('Could not save usuarios to localStorage:', e);
  }
}

export function addUsuarioVermar(newUser: UsuarioOperador): UsuarioOperador[] {
  const current = getUsuariosVermar();
  const exists = current.some((u) => u.id === newUser.id);
  const updated = exists
    ? current.map((u) => (u.id === newUser.id ? newUser : u))
    : [...current, newUser];
  saveUsuariosVermar(updated);
  return updated;
}

export function deleteUsuarioVermar(userId: string): UsuarioOperador[] {
  const current = getUsuariosVermar();
  const updated = current.filter((u) => u.id !== userId);
  saveUsuariosVermar(updated);
  return updated;
}

/**
 * Regla de negocio:
 * En la BD local de una sucursal se guardan sólo los usuarios asignados a esa sucursal
 * Y los usuarios con perfil de Administrador General y Supervisión y Control.
 */
export function getUsuariosForLocalBranch(branchId: string): UsuarioOperador[] {
  const all = getUsuariosVermar();
  return all.filter(
    (u) =>
      u.sucursalId === branchId ||
      u.rol === 'admin' ||
      u.rol === 'supervision'
  );
}

export function getActiveSucursal(): SucursalVermar {
  try {
    const savedId = localStorage.getItem(LOCAL_STORAGE_SUCURSAL_KEY);
    if (savedId) {
      const found = SUCURSALES_VERMAR.find((s) => s.id === savedId);
      if (found) return found;
    }
  } catch (e) {
    console.warn('Could not load sucursal from localStorage:', e);
  }
  return SUCURSALES_VERMAR[0]; // Default: Matriz CDMX
}

export function setActiveSucursalStorage(sucursalId: string): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_SUCURSAL_KEY, sucursalId);
  } catch (e) {
    console.warn('Could not save sucursal to localStorage:', e);
  }
}

export function getActiveUsuario(): UsuarioOperador {
  try {
    const savedId = localStorage.getItem(LOCAL_STORAGE_USER_KEY);
    const usuarios = getUsuariosVermar();
    if (savedId) {
      const found = usuarios.find((u) => u.id === savedId);
      if (found) return found;
    }
  } catch (e) {
    console.warn('Could not load user from localStorage:', e);
  }
  const all = getUsuariosVermar();
  return all[1] || all[0] || USUARIOS_VERMAR[0];
}

export function setActiveUsuarioStorage(usuarioId: string): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_USER_KEY, usuarioId);
  } catch (e) {
    console.warn('Could not save user to localStorage:', e);
  }
}

export function performBranchValidation(
  usuario: UsuarioOperador,
  sucursal: SucursalVermar
): BranchValidationResult {
  const isGlobalAccess =
    usuario.rol === 'admin' || usuario.rol === 'supervision';
  const isMatch = isGlobalAccess || usuario.sucursalId === sucursal.id;
  const nowStr = new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  return {
    isSuccess: isMatch,
    user: usuario,
    sucursal: sucursal,
    localDbStatus: 'CONECTADO_OK',
    cloudDbStatus: 'SINCRONIZADO_OK',
    timestamp: nowStr,
    message: isGlobalAccess
      ? `Usuario '${usuario.nombre}' (${usuario.rol.toUpperCase()}) autenticado con ACCESO GLOBAL MULTISUCURSAL. Sucursal Local '${sucursal.dbLocal}' y Nube ('${sucursal.dbCloud}') validadas.`
      : isMatch
      ? `Usuario '${usuario.nombre}' autenticado en sucursal local. Sucursal Local '${sucursal.dbLocal}' y Nube ('${sucursal.dbCloud}') validadas correctamente.`
      : `¡Aviso! El usuario '${usuario.nombre}' está asignado a la sucursal [${usuario.sucursalId}]. Sin permisos de Admin o Supervisión para operar en [${sucursal.codigo}].`
  };
}
