import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Server,
  Key,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Code2,
  Play,
  FileText,
  Clock,
  Database,
  Building2,
  Send,
  Lock,
  Copy,
  Check,
  LogOut,
  Terminal,
} from 'lucide-react';
import { SapAuthService, SapSalesService, SapSessionInfo, IVentaPOS, validateVentaPayload } from '../services';

interface MiddlewareSapViewProps {
  onAddLog: (type: 'info' | 'error' | 'success' | 'sql', message: string) => void;
}

const SAMPLE_VALID_SALE: IVentaPOS = {
  transactionId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  CardCode: 'C20000',
  BPL_IDAssignedToInvoice: 10,
  DocDate: new Date().toISOString().split('T')[0],
  Lines: [
    {
      ItemCode: 'PAR-001',
      Quantity: 4,
      Price: 125.5,
      WarehouseCode: 'VER-GDL-01',
      TaxCode: 'IVA_16',
    },
    {
      ItemCode: 'CAM-015',
      Quantity: 2,
      Price: 310.0,
      WarehouseCode: 'VER-GDL-01',
      TaxCode: 'IVA_16',
    },
  ],
  Payments: [
    {
      PaymentMethod: 'CASH',
      Amount: 1122.0,
    },
  ],
};

const SAMPLE_INVALID_SALE = {
  transactionId: '', // Inválido: UUID vacío
  CardCode: 'C-MOSTRADOR',
  BPL_IDAssignedToInvoice: 'SUCURSAL_GDL', // Inválido: debe ser number
  DocDate: '03-08-2026', // Inválido: debe ser YYYY-MM-DD
  Lines: [
    {
      ItemCode: 'PAR-001',
      Quantity: 0, // Inválido: cantidad <= 0
      Price: -50, // Inválido: precio < 0
      WarehouseCode: '',
      TaxCode: 'IVA_16',
    },
  ],
  Payments: [],
};

const CODE_VENTA_INTERFACE = `/**
 * src/interfaces/venta.interface.ts
 * Contrato de datos y validación para el Middleware POS (33 sucursales) -> SAP B1
 */

export interface VentaLineItem {
  ItemCode: string;
  Quantity: number;
  Price: number;
  WarehouseCode: string;
  TaxCode: string;
}

export interface VentaPaymentItem {
  PaymentMethod: string;
  Amount: number;
}

export interface IVentaPOS {
  transactionId: string;           // UUID único para control de idempotencia
  CardCode: string;                // Código del cliente en SAP B1
  BPL_IDAssignedToInvoice: number; // ID de sucursal / filial multi-branch en SAP
  DocDate: string;                 // Fecha YYYY-MM-DD
  Lines: VentaLineItem[];          // Arreglo de artículos
  Payments: VentaPaymentItem[];    // Arreglo de pagos
}

export function validateVentaPayload(data: unknown): {
  valid: boolean;
  errors: string[];
  payload?: IVentaPOS;
} {
  // Validación estricta en tiempo de ejecución en la capa Node.js...
}`;

const CODE_SAP_AUTH_SERVICE = `/**
 * src/services/sapAuth.service.ts
 * Servicio de Autenticación y Token de Memoria con SAP Business One Service Layer
 */

export class SapAuthService {
  private static instance: SapAuthService;
  private currentSessionId: string | null = null;
  private sessionCreatedAt: number | null = null;
  private readonly SESSION_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutos por defecto SAP
  private loginPromise: Promise<string> | null = null;

  public static getInstance(): SapAuthService {
    if (!SapAuthService.instance) {
      SapAuthService.instance = new SapAuthService();
    }
    return SapAuthService.instance;
  }

  public async getSessionToken(): Promise<string> {
    const isExpired =
      !this.currentSessionId ||
      !this.sessionCreatedAt ||
      (Date.now() - this.sessionCreatedAt) >= this.SESSION_TIMEOUT_MS;

    if (isExpired) {
      return await this.login();
    }
    return this.currentSessionId!;
  }

  public async login(): Promise<string> {
    if (this.loginPromise) return this.loginPromise; // Promise Coalescing / Mutex lock

    this.loginPromise = this.performLogin();
    try {
      return await this.loginPromise;
    } finally {
      this.loginPromise = null;
    }
  }

  private async performLogin(): Promise<string> {
    const sapUrl = process.env.SAP_SERVICE_LAYER_URL || 'https://localhost:50015/b1s/v1';
    const payload = {
      CompanyDB: process.env.SAP_COMPANY || 'VERMAR_PROD',
      UserName: process.env.SAP_USER || 'manager',
      Password: process.env.SAP_PASSWORD || '',
    };
    // POST al endpoint /b1s/v1/Login y almacenamiento en memoria del SessionId
    // ...
  }
}`;

const CODE_MOCK_ROUTER = `/**
 * src/mocks/sapMock.router.ts
 * Mock Server local de SAP Business One (Service Layer) en Express
 */

import { Router, Request, Response } from 'express';

export const sapMockRouter = Router();

export const MOCK_SESSION_ID = 'mock-session-id-12345';
export const MOCK_SAP_VERSION = '10.0';

// 1. POST /b1s/v1/Login
// Recibe: CompanyDB, UserName, Password
// Devuelve: 200 OK -> {"SessionId": "mock-session-id-12345", "Version": "10.0"}
sapMockRouter.post('/Login', (req: Request, res: Response) => {
  const { CompanyDB, UserName, Password } = req.body || {};
  if (!CompanyDB || !UserName || !Password) {
    return res.status(400).json({
      error: { code: -1000, message: { lang: "es", value: "Faltan credenciales requeridas." } }
    });
  }
  res.status(200).json({ SessionId: MOCK_SESSION_ID, Version: MOCK_SAP_VERSION });
});

// 2. POST /b1s/v1/Invoices
// Valida cabecera o Cookie con 'mock-session-id-12345'
// Devuelve: 201 Created -> {"DocEntry": ..., "DocNum": ..., "Status": "bof_Paid"}
sapMockRouter.post('/Invoices', (req: Request, res: Response) => {
  const sessionId = req.headers['x-sap-session-id'] ||
    req.headers['b1session'] ||
    (req.headers.cookie?.match(/B1SESSION=([^;]+)/i) || [])[1];

  if (sessionId !== MOCK_SESSION_ID) {
    return res.status(401).json({
      error: { code: 301, message: { lang: "en-us", value: "Invalid session or session expired." } }
    });
  }

  res.status(201).json({
    DocEntry: Math.floor(Math.random() * 100000),
    DocNum: Math.floor(Math.random() * 1000),
    Status: "bof_Paid"
  });
});

export default sapMockRouter;`;

const CODE_APP_TS = `/**
 * src/app.ts
 * Middleware POS Vermar con Capa de Idempotencia en memoria (Redis-Ready) y SAP Mock Server
 */

import express, { Application, Request, Response } from 'express';
import { sapMockRouter } from './mocks/sapMock.router';
import { SapSalesService } from './services/sapSales.service';
import { validateVentaPayload, TicketVenta } from './interfaces/venta.interface';

export const app: Application = express();
app.use(express.json());

// Mapa de Idempotencia en memoria y Cola asíncrona global (migrar a Redis en producción)
export const colaVentas: TicketVenta[] = [];
export const idempotencyMap = new Map<
  string,
  { status: 'en_cola' | 'procesando' | 'completado' | 'fallido'; respuesta?: any; timestamp: number }
>();

// 1. SAP Mock Server local temporal
app.use('/b1s/v1', sapMockRouter);

// 2. Endpoint POST /api/ventas con control de Idempotencia y Cola Fase 3 (202 Accepted)
app.post('/api/ventas', async (req: Request, res: Response) => {
  const { transactionId } = req.body || {};
  if (!transactionId || typeof transactionId !== 'string') {
    return res.status(400).json({
      status: 400,
      message: "El campo 'transactionId' es obligatorio para prevenir duplicados.",
    });
  }

  const cleanTxId = transactionId.trim();
  const reg = idempotencyMap.get(cleanTxId);
  if (reg) {
    if (reg.status === 'en_cola') {
      return res.status(409).json({ status: 409, message: "Transacción en fila de espera para SAP B1." });
    }
    if (reg.status === 'procesando') {
      return res.status(409).json({
        status: 409,
        message: "Transacción actualmente en proceso de envío a SAP B1.",
      });
    }
    if (reg.status === 'completado') {
      res.setHeader('x-idempotency-cache', 'HIT');
      return res.status(200).json({ ...reg.respuesta, idempotencyCached: true });
    }
  }

  const validacion = validateVentaPayload(req.body);
  if (!validacion.valid || !validacion.payload) {
    return res.status(400).json({ status: 400, message: validacion.errors.join(' | ') });
  }

  // Encolar ticket y liberar al cajero de inmediato con estatus 202 Accepted
  idempotencyMap.set(cleanTxId, { status: 'en_cola', timestamp: Date.now() });
  colaVentas.push(validacion.payload);
  setTimeout(() => procesarColaWorker(), 0);

  res.status(202).json({
    success: true,
    status: 202,
    transactionId: cleanTxId,
    message: "[202 Accepted - BullMQ Simulado] Ticket recibido en cola (#" + colaVentas.length + ") para procesamiento asíncrono. Cajero liberado al instante.",
  });
});

// Endpoints auxiliares de Idempotencia y Cola
app.get('/api/idempotency/status', (_req, res) => res.json({ count: idempotencyMap.size, queueLength: colaVentas.length }));
app.delete('/api/idempotency/clear', (_req, res) => {
  idempotencyMap.clear();
  colaVentas.length = 0;
  res.json({ message: "Caché de idempotencia y cola limpias" });
});`;

export const MiddlewareSapView: React.FC<MiddlewareSapViewProps> = ({ onAddLog }) => {
  const [activeSubTab, setActiveSubTab] = useState<'tester' | 'interface_code' | 'service_code' | 'mock_code' | 'app_code'>('tester');
  const [sessionInfo, setSessionInfo] = useState<SapSessionInfo>(() =>
    SapAuthService.getInstance().getSessionInfo()
  );
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(false);
  const [jsonInput, setJsonInput] = useState<string>(() =>
    JSON.stringify(SAMPLE_VALID_SALE, null, 2)
  );
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    errors: string[];
    sapResponse?: unknown;
  } | null>(null);
  const [isProcessingSale, setIsProcessingSale] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setSessionInfo(SapAuthService.getInstance().getSessionInfo());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleTestLogin = async () => {
    setIsLoadingAuth(true);
    onAddLog('info', `[Middleware SAP] Iniciando login() hacia SAP Service Layer (/b1s/v1/Login)...`);
    try {
      const token = await SapAuthService.getInstance().login();
      const info = SapAuthService.getInstance().getSessionInfo();
      setSessionInfo(info);
      onAddLog(
        'success',
        `[SAP B1 Login Exitosa] Token 'SessionId' guardado en memoria (${token.substring(0, 12)}...). Vigencia: 20 minutos.`
      );
    } catch (error: unknown) {
      const err = error instanceof Error ? error.message : String(error);
      onAddLog('error', `[Error Login SAP] ${err}`);
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleTestGetToken = async () => {
    setIsLoadingAuth(true);
    onAddLog(
      'info',
      `[SapAuthService.getSessionToken()] Verificando en memoria si token existe o si pasaron > 20 min...`
    );
    try {
      const token = await SapAuthService.getInstance().getSessionToken();
      const info = SapAuthService.getInstance().getSessionInfo();
      setSessionInfo(info);
      onAddLog(
        'success',
        `[Token SAP Entregado] SessionId: ${token}. Expiración en: ${info.expiresInSeconds} segs.`
      );
    } catch (error: unknown) {
      const err = error instanceof Error ? error.message : String(error);
      onAddLog('error', `[Error getSessionToken] ${err}`);
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleTestLogout = async () => {
    await SapAuthService.getInstance().logout();
    setSessionInfo(SapAuthService.getInstance().getSessionInfo());
    onAddLog('info', `[SAP B1 Logout] Sesión cerrada y token en memoria eliminado.`);
  };

  const handleValidateAndSendSale = async () => {
    setIsProcessingSale(true);
    setValidationResult(null);
    try {
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(jsonInput);
      } catch {
        setValidationResult({
          valid: false,
          errors: ['Error de sintaxis JSON: El texto ingresado no es un JSON bien formado.'],
        });
        onAddLog('error', `[Error Middleware] JSON sintácticamente inválido.`);
        return;
      }

      // 1. Validar con TypeScript interface
      const validCheck = validateVentaPayload(parsedJson);
      if (!validCheck.valid) {
        setValidationResult({
          valid: false,
          errors: validCheck.errors,
        });
        onAddLog(
          'error',
          `[Middleware TypeScript] Rechazo de payload POS. Motivo: ${validCheck.errors[0]}`
        );
        return;
      }

      // 2. Procesar con SapSalesService encolando de forma asíncrona (Fase 3: Cola + 202 Accepted)
      onAddLog(
        'info',
        `[Middleware POS - Fase 3] Payload validado (BPL_ID: ${validCheck.payload?.BPL_IDAssignedToInvoice}, TxID: ${validCheck.payload?.transactionId}). Encolando en colaVentas para SAP Service Layer...`
      );

      const response = await SapSalesService.getInstance().encolarVentaPOS(parsedJson);

      setValidationResult({
        valid: response.success,
        errors: response.success ? [] : [response.message],
        sapResponse: response,
      });

      if (response.status === 409) {
        onAddLog('error', `[Idempotencia 409 Conflict] ${response.message}`);
      } else if (response.status === 200) {
        onAddLog('success', `[Idempotencia Caché 200 OK] ${response.message}`);
      } else if (response.status === 202) {
        onAddLog(
          'success',
          `[202 Accepted - BullMQ Simulado] ${response.message} • TxID: ${response.transactionId}`
        );
      } else if (response.success) {
        onAddLog(
          'success',
          `[SAP B1 Éxito 201 Created] Venta creada en SAP. DocNum: #${response.sapDocNum} • TxID: ${response.transactionId}`
        );
      } else {
        onAddLog('error', `[Error ERP] ${response.message}`);
      }
    } finally {
      setIsProcessingSale(false);
    }
  };

  const handleClearIdempotency = () => {
    const count = SapSalesService.getInstance().clearIdempotencyCache();
    onAddLog(
      'info',
      `[Idempotencia] Caché en memoria limpia (${count} registros eliminados). Puedes volver a enviar el mismo TxID.`
    );
  };

  const handleLoadSampleValid = () => {
    const freshSale: IVentaPOS = {
      ...SAMPLE_VALID_SALE,
      transactionId: 'tx-' + Math.random().toString(36).substring(2, 11) + '-' + Date.now(),
      DocDate: new Date().toISOString().split('T')[0],
    };
    setJsonInput(JSON.stringify(freshSale, null, 2));
    setValidationResult(null);
    onAddLog('info', `[Payload Cargado] JSON de venta válida con UUID idempotente nuevo.`);
  };

  const handleLoadSampleInvalid = () => {
    setJsonInput(JSON.stringify(SAMPLE_INVALID_SALE, null, 2));
    setValidationResult(null);
    onAddLog(
      'info',
      `[Payload Cargado] JSON con errores intencionales para probar validador TypeScript.`
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header Banner de Arquitectura SAP B1 */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-blue-800/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              <span>Arquitectura Middleware POS • 33 Sucursales</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              SAP Business One Service Layer Middleware (Node.js + TypeScript)
            </h2>
            <p className="text-sm sm:text-base text-blue-200/90 max-w-3xl leading-relaxed">
              Recibe las ventas de las <strong>33 sucursales</strong> (React Web & Escritorio Python SQLite),
              valida contratos estrictos en TypeScript (<code>IVentaPOS</code>) y gestiona la sesión en memoria (
              <code>SapAuthService</code>) con auto-renovación a los 20 minutos sin saturar el ERP.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleTestLogin}
              disabled={isLoadingAuth}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-extrabold text-xs sm:text-sm shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
            >
              <Key className="w-4 h-4" />
              <span>{isLoadingAuth ? 'Conectando...' : 'Conectar SAP (login())'}</span>
            </button>
            <button
              onClick={handleTestGetToken}
              disabled={isLoadingAuth}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 font-bold text-xs sm:text-sm transition-all flex items-center justify-center space-x-2 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingAuth ? 'animate-spin' : ''}`} />
              <span>Probar getSessionToken()</span>
            </button>
          </div>
        </div>

        {/* Status bar */}
        <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div className="flex items-center space-x-2.5">
            <Server className="w-4 h-4 text-emerald-400" />
            <div>
              <p className="text-slate-400 font-medium">Servidor SAP Service Layer</p>
              <p className="font-mono font-bold text-white">{sessionInfo.serverUrl}/Login</p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5">
            <Database className="w-4 h-4 text-blue-400" />
            <div>
              <p className="text-slate-400 font-medium">Empresa SAP (CompanyDB)</p>
              <p className="font-mono font-bold text-white">{sessionInfo.companyDb}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5">
            <Clock className="w-4 h-4 text-amber-400" />
            <div>
              <p className="text-slate-400 font-medium">Estado Token en Memoria</p>
              <p className="font-bold">
                {sessionInfo.isAuthenticated ? (
                  <span className="text-emerald-400 inline-flex items-center">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Activo ({sessionInfo.expiresInSeconds}s min restantes)
                  </span>
                ) : (
                  <span className="text-amber-400 inline-flex items-center">
                    <AlertTriangle className="w-3.5 h-3.5 mr-1" /> Expirado (&gt; 20 min) / No logueado
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5">
            <Building2 className="w-4 h-4 text-violet-400" />
            <div>
              <p className="text-slate-400 font-medium">Escalabilidad Multi-Branch</p>
              <p className="font-bold text-violet-300">33 Sucursales (BPL_ID 1 al 33)</p>
            </div>
          </div>
        </div>
      </div>

      {/* Selector de Pestañas Intermedias del Middleware */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveSubTab('tester')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'tester'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Play className="w-4 h-4" />
            <span>Probador POS & Validador SAP</span>
          </button>

          <button
            onClick={() => setActiveSubTab('interface_code')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'interface_code'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>src/interfaces/venta.interface.ts</span>
          </button>

          <button
            onClick={() => setActiveSubTab('service_code')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'service_code'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>src/services/sapAuth.service.ts</span>
          </button>

          <button
            onClick={() => setActiveSubTab('mock_code')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'mock_code'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Server className="w-4 h-4 text-emerald-500" />
            <span>src/mocks/sapMock.router.ts</span>
          </button>

          <button
            onClick={() => setActiveSubTab('app_code')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'app_code'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Code2 className="w-4 h-4 text-violet-500" />
            <span>src/app.ts (Conexión temporal)</span>
          </button>
        </div>

        {sessionInfo.isAuthenticated && (
          <button
            onClick={handleTestLogout}
            className="px-3 py-1.5 rounded-lg text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 hover:bg-red-100 transition-colors flex items-center space-x-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión SAP</span>
          </button>
        )}
      </div>

      {/* Contenido de pestaña activa */}
      {activeSubTab === 'tester' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Panel Izquierdo: Editor del Payload de Venta */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="p-2 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400">
                  <Send className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                    Simulador de Venta POS (33 Sucursales)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ingresa o modifica el JSON a enviar hacia SAP Business One
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={handleLoadSampleValid}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  Cargar Venta Válida
                </button>
                <button
                  type="button"
                  onClick={handleLoadSampleInvalid}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  Cargar JSON Inválido
                </button>
              </div>
            </div>

            <textarea
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              rows={14}
              className="w-full font-mono text-xs p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Ingresa el JSON con los campos requeridos: transactionId, CardCode, BPL_IDAssignedToInvoice, DocDate, Lines, Payments"
            />

            <div className="flex flex-col sm:flex-row items-center gap-2">
              <button
                type="button"
                onClick={handleValidateAndSendSale}
                disabled={isProcessingSale}
                className="flex-1 w-full py-3 px-6 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>
                  {isProcessingSale
                    ? 'Validando e interconectando con SAP B1...'
                    : 'Validar con TypeScript y Enviar a SAP Service Layer'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleClearIdempotency}
                title="Limpiar la caché de idempotencia en memoria para probar nuevamente el mismo TxID"
                className="py-3 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-all flex items-center justify-center space-x-1.5 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4 text-indigo-500" />
                <span>Limpiar Idempotencia</span>
              </button>
            </div>
          </div>

          {/* Panel Derecho: Respuesta del Middleware y Estado SAP */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col space-y-4">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400">
                <Terminal className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                  Resultado de Validación & Respuesta de SAP B1
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Comprobación del contrato <code>IVentaPOS</code> y del SessionId SAP en memoria
                </p>
              </div>
            </div>

            {/* Token details box */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                <span className="flex items-center space-x-1.5">
                  <Lock className="w-3.5 h-3.5 text-blue-500" />
                  <span>Token en Memoria (SapAuthService):</span>
                </span>
                <span className="font-mono text-blue-600 dark:text-blue-400">
                  {sessionInfo.sessionId ? `${sessionInfo.sessionId.substring(0, 16)}...` : 'N/A (Expira en 20 min)'}
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-500"
                  style={{
                    width: sessionInfo.isAuthenticated
                      ? `${Math.min(100, (sessionInfo.expiresInSeconds / 1200) * 100)}%`
                      : '0%',
                  }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Renovación auto: si expira &gt; 20 min</span>
                <span>
                  {sessionInfo.isAuthenticated
                    ? `Expira en ${Math.floor(sessionInfo.expiresInSeconds / 60)}m ${
                        sessionInfo.expiresInSeconds % 60
                      }s`
                    : 'Requiere Login'}
                </span>
              </div>
            </div>

            {/* Validation output */}
            <div className="flex-1 rounded-2xl bg-slate-950 p-4 font-mono text-xs text-slate-200 overflow-auto border border-slate-800 min-h-[260px] flex flex-col justify-between">
              <div>
                {!validationResult ? (
                  <div className="text-slate-500 flex flex-col items-center justify-center h-48 space-y-2">
                    <ShieldCheck className="w-8 h-8 text-slate-600" />
                    <span>Haz clic en "Validar con TypeScript y Enviar a SAP"</span>
                    <span className="text-[10px] text-slate-600">
                      Verificará transactionId, CardCode, BPL_IDAssignedToInvoice, DocDate, Lines y Payments
                    </span>
                  </div>
                ) : validationResult.valid ? (
                  <div className="space-y-3">
                    <div className="flex items-center space-x-2 text-emerald-400 font-bold">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span>¡VALIDACIÓN TYPESCRIPT Y ENVÍO A SAP EXITOSOS!</span>
                    </div>
                    <pre className="text-[11px] text-slate-300 bg-slate-900 p-3 rounded-xl overflow-x-auto">
                      {JSON.stringify(validationResult.sapResponse, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center space-x-2 text-red-400 font-bold">
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <span>PAYLOAD RECHAZADO EN MIDDLEWARE (TYPESCRIPT)</span>
                    </div>
                    <p className="text-slate-400 text-[11px]">
                      El Middleware evitó que la carga malformada llegara a SAP Business One:
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-red-300 text-[11px]">
                      {validationResult.errors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800 text-[10px] text-slate-500 flex justify-between">
                <span>Contrato: src/interfaces/venta.interface.ts</span>
                <span>SAP Auth: src/services/sapAuth.service.ts</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pestaña: Código de venta.interface.ts */}
      {activeSubTab === 'interface_code' && (
        <div className="bg-slate-900 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-white">
              <Code2 className="w-5 h-5 text-blue-400" />
              <h3 className="font-extrabold text-base">src/interfaces/venta.interface.ts</h3>
              <span className="px-2 py-0.5 rounded text-[10px] bg-blue-900/60 text-blue-300 font-mono">
                TypeScript Estricto
              </span>
            </div>
            <button
              onClick={() => handleCopy(CODE_VENTA_INTERFACE, 'iface')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
            >
              {copiedCode === 'iface' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Código</span>
                </>
              )}
            </button>
          </div>
          <pre className="font-mono text-xs text-slate-300 bg-slate-950 p-5 rounded-2xl overflow-x-auto leading-relaxed border border-slate-800/80">
            {CODE_VENTA_INTERFACE}
          </pre>
        </div>
      )}

      {/* Pestaña: Código de sapAuth.service.ts */}
      {activeSubTab === 'service_code' && (
        <div className="bg-slate-900 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-white">
              <FileText className="w-5 h-5 text-indigo-400" />
              <h3 className="font-extrabold text-base">src/services/sapAuth.service.ts</h3>
              <span className="px-2 py-0.5 rounded text-[10px] bg-indigo-900/60 text-indigo-300 font-mono">
                20m Token Auto-Renew + Promise Coalescing
              </span>
            </div>
            <button
              onClick={() => handleCopy(CODE_SAP_AUTH_SERVICE, 'service')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
            >
              {copiedCode === 'service' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Código</span>
                </>
              )}
            </button>
          </div>
          <pre className="font-mono text-xs text-slate-300 bg-slate-950 p-5 rounded-2xl overflow-x-auto leading-relaxed border border-slate-800/80">
            {CODE_SAP_AUTH_SERVICE}
          </pre>
        </div>
      )}

      {/* Pestaña: Código de sapMock.router.ts */}
      {activeSubTab === 'mock_code' && (
        <div className="bg-slate-900 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-white">
              <Server className="w-5 h-5 text-emerald-400" />
              <h3 className="font-extrabold text-base">src/mocks/sapMock.router.ts</h3>
              <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-900/60 text-emerald-300 font-mono">
                Express Mock • SessionId: mock-session-id-12345
              </span>
            </div>
            <button
              onClick={() => handleCopy(CODE_MOCK_ROUTER, 'mock')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
            >
              {copiedCode === 'mock' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Código</span>
                </>
              )}
            </button>
          </div>
          <pre className="font-mono text-xs text-slate-300 bg-slate-950 p-5 rounded-2xl overflow-x-auto leading-relaxed border border-slate-800/80">
            {CODE_MOCK_ROUTER}
          </pre>
        </div>
      )}

      {/* Pestaña: Código de app.ts */}
      {activeSubTab === 'app_code' && (
        <div className="bg-slate-900 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-white">
              <Code2 className="w-5 h-5 text-violet-400" />
              <h3 className="font-extrabold text-base">src/app.ts</h3>
              <span className="px-2 py-0.5 rounded text-[10px] bg-violet-900/60 text-violet-300 font-mono">
                app.use(&apos;/b1s/v1&apos;, sapMockRouter)
              </span>
            </div>
            <button
              onClick={() => handleCopy(CODE_APP_TS, 'app')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
            >
              {copiedCode === 'app' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Código</span>
                </>
              )}
            </button>
          </div>
          <pre className="font-mono text-xs text-slate-300 bg-slate-950 p-5 rounded-2xl overflow-x-auto leading-relaxed border border-slate-800/80">
            {CODE_APP_TS}
          </pre>
        </div>
      )}
    </div>
  );
};
