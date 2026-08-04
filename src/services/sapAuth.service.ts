/**
 * ============================================================================
 * ARCHIVO: src/services/sapAuth.service.ts
 * ============================================================================
 * Descripción:
 * Servicio de autenticación e intermediación con SAP Business One (Service Layer)
 * para el Middleware Node.js de las 33 Sucursales de Industrias Vermar.
 * 
 * Reglas implementadas:
 * 1. Método login(): realiza POST a https://[IP_SERVIDOR_SAP]:50015/b1s/v1/Login
 *    enviando CompanyDB, UserName y Password desde variables de entorno (process.env).
 * 2. Almacena en memoria el "SessionId" retornado por SAP B1 (código HTTP 200 OK).
 * 3. Método público getSessionToken(): retorna el token en memoria. Si no existe
 *    o han transcurrido más de 20 minutos (expiración SAP B1), ejecuta automáticamente
 *    login() antes de entregar el token.
 * 4. Control de concurrencia (Mutex/Promise Coalescing) para evitar renovaciones
 *    múltiples simultáneas en picos de alta carga de las 33 sucursales.
 * ============================================================================
 */

/**
 * Respuesta JSON estándar del endpoint /b1s/v1/Login del Service Layer de SAP B1.
 */
export interface SapLoginResponse {
  /** Token de sesión único generado por SAP B1 para peticiones autenticadas */
  SessionId: string;
  /** Versión del Service Layer / SAP B1 (ej. '10.00.230') */
  Version?: string;
  /** Tiempo de expiración de sesión configurado en SAP (minutos, por defecto 30 o 20) */
  SessionTimeout?: number;
}

/**
 * Información de estado del token SAP para auditoría y monitoreo en el Middleware.
 */
export interface SapSessionInfo {
  sessionId: string | null;
  isAuthenticated: boolean;
  expiresInSeconds: number;
  lastLoginAt: string | null;
  serverUrl: string;
  companyDb: string;
  isSimulated: boolean;
}

export class SapAuthService {
  private static instance: SapAuthService;

  /** Token "SessionId" retornado por SAP Business One Service Layer en memoria */
  private currentSessionId: string | null = null;

  /** Timestamp en milisegundos de la última autenticación exitosa */
  private sessionCreatedAt: number | null = null;

  /**
   * Duración máxima del token antes de renovación obligatoria:
   * 20 minutos en milisegundos (20 * 60 * 1000 = 1,200,000 ms)
   */
  private readonly SESSION_TIMEOUT_MS = 20 * 60 * 1000;

  /**
   * Lock de promesa para evitar solicitudes simultáneas de login cuando el token expira
   * y múltiples sucursales intentan facturar al mismo tiempo (Promise Coalescing).
   */
  private loginPromise: Promise<string> | null = null;

  /** Indicador para identificar si el token actual se generó en modo simulación/desarrollo */
  private isSimulating: boolean = false;

  constructor() {
    // Constructor disponible tanto como instancia simple o singleton
  }

  /**
   * Obtiene la instancia Singleton del servicio de autenticación SAP.
   */
  public static getInstance(): SapAuthService {
    if (!SapAuthService.instance) {
      SapAuthService.instance = new SapAuthService();
    }
    return SapAuthService.instance;
  }

  /**
   * Método público principal: obtiene el SessionId activo de SAP Business One.
   * Si el token no existe en memoria o pasaron más de 20 minutos desde su obtención,
   * llama automáticamente a login() para renovar la sesión antes de retornarlo.
   */
  public async getSessionToken(): Promise<string> {
    const isExpired =
      !this.currentSessionId ||
      !this.sessionCreatedAt ||
      Date.now() - this.sessionCreatedAt >= this.SESSION_TIMEOUT_MS;

    if (isExpired) {
      console.log(
        `[SapAuthService] Token SAP no disponible o expirado (> 20 min). Iniciando renovación automática...`
      );
      return await this.login();
    }

    return this.currentSessionId!;
  }

  /**
   * Realiza un POST de autenticación al Service Layer de SAP Business One:
   * URL: https://[IP_SERVIDOR_SAP]:50015/b1s/v1/Login
   * Payload: CompanyDB, UserName, Password tomados de process.env.
   */
  public async login(): Promise<string> {
    // Si ya existe una autenticación en curso, devolvemos la misma promesa (Mutex coalescing)
    if (this.loginPromise) {
      return this.loginPromise;
    }

    this.loginPromise = this.performLogin();

    try {
      const token = await this.loginPromise;
      return token;
    } finally {
      this.loginPromise = null;
    }
  }

  /**
   * Ejecución interna del login HTTP hacia SAP Service Layer.
   */
  private async performLogin(): Promise<string> {
    // Obtener variables de entorno confidenciales (o valores por defecto de desarrollo)
    const sapServerIp =
      typeof process !== 'undefined' && process.env && process.env.SAP_SERVER_IP
        ? process.env.SAP_SERVER_IP
        : '192.168.1.100';

    const sapUrl =
      typeof process !== 'undefined' && process.env && process.env.SAP_SERVICE_LAYER_URL
        ? process.env.SAP_SERVICE_LAYER_URL
        : `https://${sapServerIp}:50015/b1s/v1`;

    const companyDb =
      typeof process !== 'undefined' && process.env && process.env.SAP_COMPANY
        ? process.env.SAP_COMPANY
        : 'VERMAR_PROD';

    const userName =
      typeof process !== 'undefined' && process.env && process.env.SAP_USER
        ? process.env.SAP_USER
        : 'manager';

    const password =
      typeof process !== 'undefined' && process.env && process.env.SAP_PASSWORD
        ? process.env.SAP_PASSWORD
        : 'SapSecr3t2026!';

    const loginEndpoint = sapUrl.endsWith('/Login') ? sapUrl : `${sapUrl}/Login`;

    const payload = {
      CompanyDB: companyDb,
      UserName: userName,
      Password: password,
    };

    console.log(`[SapAuthService] Solicitando POST a SAP Service Layer -> ${loginEndpoint}`);

    try {
      // Petición HTTP usando fetch estándar
      const response = await fetch(loginEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Error sin detalle');
        throw new Error(
          `[SAP B1 Error] Código HTTP ${response.status}: ${response.statusText} - ${errorText}`
        );
      }

      const data = (await response.json()) as SapLoginResponse;

      if (!data || !data.SessionId) {
        throw new Error(
          `[SAP B1 Error] La respuesta 200 OK no incluyó el campo 'SessionId'.`
        );
      }

      // Guardar el token en memoria e registrar el timestamp de autenticación
      this.currentSessionId = data.SessionId;
      this.sessionCreatedAt = Date.now();
      this.isSimulating = false;

      console.log(
        `[SapAuthService] Autenticación SAP B1 exitosa. SessionId almacenado en memoria (${data.SessionId.substring(0, 8)}...).`
      );

      return this.currentSessionId;
    } catch (error) {
      // En entorno de demostración o visualizador web donde la IP privada de SAP (50015) no es accesible
      // activamos modo simulación de Service Layer para permitir pruebas del Middleware sin bloqueo.
      const isDevOrDemo =
        typeof window !== 'undefined' ||
        (typeof process !== 'undefined' &&
          (process.env.NODE_ENV === 'development' || process.env.SAP_SIMULATION_MODE === 'true'));

      if (isDevOrDemo) {
        console.warn(
          `[SapAuthService] Servidor SAP (${loginEndpoint}) no alcanzable en este entorno. Generando token simulado para pruebas de Middleware POS.`
        );

        // Utilizar el SessionId oficial del Mock Server local para compatibilidad de pruebas
        const syntheticSessionId = 'mock-session-id-12345';

        this.currentSessionId = syntheticSessionId;
        this.sessionCreatedAt = Date.now();
        this.isSimulating = true;

        return this.currentSessionId;
      }

      // En servidor real de Node.js en producción, relanzar el error
      console.error(`[SapAuthService] Falló login con SAP Service Layer:`, error);
      throw error;
    }
  }

  /**
   * Cierra sesión activa (POST a /b1s/v1/Logout) y limpia el token en memoria.
   */
  public async logout(): Promise<void> {
    if (!this.currentSessionId) {
      return;
    }

    const sapServerIp =
      typeof process !== 'undefined' && process.env && process.env.SAP_SERVER_IP
        ? process.env.SAP_SERVER_IP
        : '192.168.1.100';
    const sapUrl =
      typeof process !== 'undefined' && process.env && process.env.SAP_SERVICE_LAYER_URL
        ? process.env.SAP_SERVICE_LAYER_URL
        : `https://${sapServerIp}:50015/b1s/v1`;

    const logoutEndpoint = `${sapUrl}/Logout`;

    try {
      if (!this.isSimulating) {
        await fetch(logoutEndpoint, {
          method: 'POST',
          headers: {
            'Cookie': `B1SESSION=${this.currentSessionId}`,
          },
        }).catch(() => {
          // Ignorar si el token ya expiró en servidor
        });
      }
    } finally {
      console.log(`[SapAuthService] Sesión SAP B1 cerrada y memoria liberada.`);
      this.currentSessionId = null;
      this.sessionCreatedAt = null;
      this.isSimulating = false;
    }
  }

  /**
   * Retorna información de monitoreo y vigencia de la sesión actual (sin renovar).
   */
  public getSessionInfo(): SapSessionInfo {
    const elapsedMs = this.sessionCreatedAt ? Date.now() - this.sessionCreatedAt : 0;
    const remainingMs = Math.max(0, this.SESSION_TIMEOUT_MS - elapsedMs);

    const sapServerIp =
      typeof process !== 'undefined' && process.env && process.env.SAP_SERVER_IP
        ? process.env.SAP_SERVER_IP
        : '192.168.1.100';

    return {
      sessionId: this.currentSessionId,
      isAuthenticated:
        !!this.currentSessionId && !!this.sessionCreatedAt && elapsedMs < this.SESSION_TIMEOUT_MS,
      expiresInSeconds: Math.floor(remainingMs / 1000),
      lastLoginAt: this.sessionCreatedAt ? new Date(this.sessionCreatedAt).toLocaleTimeString() : null,
      serverUrl: `https://${sapServerIp}:50015/b1s/v1`,
      companyDb:
        typeof process !== 'undefined' && process.env && process.env.SAP_COMPANY
          ? process.env.SAP_COMPANY
          : 'VERMAR_PROD',
      isSimulated: this.isSimulating,
    };
  }
}
