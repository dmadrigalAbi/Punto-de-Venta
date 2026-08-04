import React, { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import jsPDF from 'jspdf';
import { Producto, CartItem } from '../types';
import { IVentaPOS } from '../interfaces/venta.interface';
import {
  guardarVentaOffline,
  sincronizarCatalogoLocal,
  sqliteDbService,
  obtenerProductosLocales,
} from '../services/sqliteDb.service';
import { SucursalVermar, UsuarioOperador } from '../data/sucursales';
import {
  Search,
  Building2,
  Zap,
  AlertTriangle,
  ShoppingCart,
  RefreshCw,
  CheckCircle2,
  Plus,
  Trash2,
  Edit3,
  X,
  Check,
  Package,
  BarChart3,
  ChevronDown,
  DollarSign,
  FileText,
  TrendingUp,
  AlertCircle,
  Printer,
  Store,
  PlusCircle,
  PieChart,
  Banknote,
  CreditCard,
  ArrowRightLeft,
  FileCheck,
  QrCode,
  Smartphone,
  Wifi,
  WifiOff,
  Cloud,
  CloudOff,
  Database,
  Server,
  CloudUpload,
  Send,
  CheckSquare,
  Square,
  BellRing,
  Keyboard,
  Calculator,
  ShieldAlert,
  Coins,
  Receipt,
  UserCheck,
  Clock,
  Maximize2,
  Minimize2,
  FileDown,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronLeft,
  ChevronRight,
  Download
} from 'lucide-react';

export interface VentaRecord {
  id: string;
  folio: string;
  fecha: string;
  hora: string;
  items: CartItem[];
  total: number;
  piezas: number;
  formaPago?: string;
  montoRecibido?: number;
  cambio?: number;
  isOffline?: boolean;
  syncedOnline?: boolean;
  syncedAt?: string;
}

export interface CorteDeCajaRecord {
  id: string;
  folioCorte: string;
  fecha: string;
  hora: string;
  cajero: string;
  fondoInicial: number;
  ventasEfectivo: number;
  ventasTarjeta: number;
  ventasTransferencia: number;
  totalVentas: number;
  efectivoEsperadoEnCaja: number;
  efectivoContado: number;
  diferencia: number;
  tarjetaContado?: number;
  tarjetaDiferencia?: number;
  transferenciaContado?: number;
  transferenciaDiferencia?: number;
  estado: 'Cuadrado' | 'Sobrante' | 'Faltante';
  observaciones: string;
  totalFoliosAtendidos: number;
  ticketFolios: string[];
  numeroAjustes?: number;
}

interface TkinterPosViewProps {
  productos: Producto[];
  setProductos?: React.Dispatch<React.SetStateAction<Producto[]>>;
  onAddLog: (type: 'sql' | 'info' | 'quick_access' | 'cart' | 'error', msg: string) => void;
  activeSucursal?: SucursalVermar;
  activeUsuario?: UsuarioOperador;
  onOpenSucursalModal?: () => void;
  setActiveSucursal?: (sucursal: SucursalVermar) => void;
  setActiveUsuario?: (usuario: UsuarioOperador) => void;
}

export const TkinterPosView: React.FC<TkinterPosViewProps> = ({
  productos,
  setProductos,
  onAddLog,
  activeSucursal,
  activeUsuario,
  onOpenSucursalModal,
  setActiveSucursal,
  setActiveUsuario
}) => {
  // Main Navigation State (Menú Principal)
  const [activeModule, setActiveModule] = useState<'ventas' | 'inventario' | 'reportes' | 'sincronizacion'>('ventas');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  // Top Menu Dropdown States
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // VENTAS MODULE STATES
  // ---------------------------------------------------------------------------
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filteredProducts, setFilteredProducts] = useState<Producto[]>(productos);
  const [selectedProduct, setSelectedProduct] = useState<Producto | null>(null);
  const [selectedQty, setSelectedQty] = useState<number>(1);
  const [cart, setCart] = useState<CartItem[]>([]);

  // Connection mode (Online / Offline switch)
  const [isOnline, setIsOnline] = useState<boolean>(false);

  // Modal state for quantity prompt (Tkinter simpledialog emulation)
  const [modalProduct, setModalProduct] = useState<Producto | null>(null);
  const [modalQty, setModalQty] = useState<number>(1);
  const [modalOpen, setModalOpen] = useState<boolean>(false);

  // Modal state for Payment Method prompt (Forma de Pago)
  const [paymentModalOpen, setPaymentModalOpen] = useState<boolean>(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'Efectivo' | 'Tarjeta Débito' | 'Tarjeta Crédito' | 'Transferencia' | 'Cheque'>('Efectivo');
  const [amountPaidInput, setAmountPaidInput] = useState<string>('');
  const [billpocketAuthCode, setBillpocketAuthCode] = useState<string>('');
  const [billpocketStatus, setBillpocketStatus] = useState<'pending' | 'approved'>('pending');

  // Payment processing & Toast notification states (Fase 3: SAP B1 Middleware integration)
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentSuccessToast, setPaymentSuccessToast] = useState<string | null>(null);

  // Shortcuts Help Modal & Search Input Ref
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Predictive Search & POS Category Filter States
  const [posCategoryFilter, setPosCategoryFilter] = useState<string>('Todas');
  const [showPredictiveDropdown, setShowPredictiveDropdown] = useState<boolean>(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const predictiveContainerRef = useRef<HTMLDivElement>(null);

  // Helper to normalize strings for predictive accent-insensitive matching
  const normalizeStr = (str: string) => {
    return str
      ? str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      : '';
  };

  // Helper to highlight matching text in search results
  const renderHighlightedText = (text: string, query: string) => {
    if (!query || !query.trim()) return <span>{text}</span>;
    const normalizedText = normalizeStr(text);
    const normalizedQuery = normalizeStr(query.trim());
    const matchIndex = normalizedText.indexOf(normalizedQuery);

    if (matchIndex === -1) return <span>{text}</span>;

    const start = text.substring(0, matchIndex);
    const match = text.substring(matchIndex, matchIndex + query.trim().length);
    const end = text.substring(matchIndex + query.trim().length);

    return (
      <span>
        {start}
        <mark className="bg-amber-200 text-amber-950 font-extrabold px-0.5 rounded-2xs">
          {match}
        </mark>
        {end}
      </span>
    );
  };

  // ---------------------------------------------------------------------------
  // INVENTARIO MODULE STATES
  // ---------------------------------------------------------------------------
  const [invCategoryFilter, setInvCategoryFilter] = useState<string>('Todas');
  const [invSearchTerm, setInvSearchTerm] = useState<string>('');
  const [onlyLowStock, setOnlyLowStock] = useState<boolean>(false);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  // New product form fields
  const [newCodigo, setNewCodigo] = useState<string>('');
  const [newNombre, setNewNombre] = useState<string>('');
  const [newCategoria, setNewCategoria] = useState<string>('Parches');
  const [newPrecio, setNewPrecio] = useState<string>('');
  const [newStock, setNewStock] = useState<string>('');
  const [newStockMin, setNewStockMin] = useState<string>('5');

  // ---------------------------------------------------------------------------
  // PWA INSTALLATION PROMPT STATE & LISTENERS
  // ---------------------------------------------------------------------------
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      onAddLog('info', '📲 [PWA]: Evento beforeinstallprompt detectado. Aplicación lista para instalar en Escritorio.');
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      onAddLog('info', '📲 [PWA]: La aplicación PWA ya se encuentra instalada en el sistema.');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [onAddLog]);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choiceResult = await deferredPrompt.userChoice;
    if (choiceResult?.outcome === 'accepted') {
      onAddLog('info', '📲 [PWA]: Instalación en escritorio aceptada por el cajero.');
    } else {
      onAddLog('info', '📲 [PWA]: Instalación en escritorio descartada.');
    }
    setDeferredPrompt(null);
  };

  // ---------------------------------------------------------------------------
  // CATALOG SYNC & TOAST NOTIFICATION STATES
  // ---------------------------------------------------------------------------
  const [isSyncingCatalog, setIsSyncingCatalog] = useState<boolean>(false);
  const [catalogSyncToast, setCatalogSyncToast] = useState<{
    message: string;
    type: 'success' | 'warning';
  } | null>(null);
  const hasAutoSyncedRef = useRef<boolean>(false);

  /**
   * Actualiza el estado 'productos' de React a partir de los registros locales en SQLite 'productos_local'
   */
  const actualizarProductosDesdeLocal = React.useCallback(
    (locales: ReturnType<typeof sqliteDbService.obtenerProductosLocales>, rawItems?: any[]) => {
      if (!setProductos || locales.length === 0) return;
      const actualizados: Producto[] = locales.map((rec, index) => {
        const raw = rawItems?.[index] || {};
        return {
          codigo: rec.id,
          nombre: rec.nombre,
          categoria: raw.categoria || raw.ItmsGrpName || 'Parches',
          precio: rec.precio,
          stock: raw.stock !== undefined ? Number(raw.stock) : 50,
          stock_minimo: raw.stock_minimo !== undefined ? Number(raw.stock_minimo) : 5,
        };
      });
      setProductos(actualizados);
    },
    [setProductos]
  );

  /**
   * 1. Al Iniciar el Día (Carga Automática):
   * Se ejecuta automáticamente la función 'sincronizarCatalogoLocal()' al arrancar la aplicación en el navegador.
   */
  useEffect(() => {
    if (hasAutoSyncedRef.current) return;
    hasAutoSyncedRef.current = true;

    const autoSyncAlIniciarDia = async () => {
      onAddLog('info', '🌅 [INICIO DEL DÍA]: Ejecutando sincronización automática de catálogo con el Middleware...');
      try {
        const res = await sincronizarCatalogoLocal();

        if (res.success) {
          onAddLog(
            'sql',
            `💾 [SQLite Bulk Insert]: ${res.count} productos almacenados en 'productos_local' al iniciar el día.`
          );
          onAddLog('info', '✅ [INICIO DEL DÍA]: Catálogo actualizado automáticamente desde el Middleware.');

          const locales = sqliteDbService.obtenerProductosLocales();
          actualizarProductosDesdeLocal(locales, res.rawItems);

          setCatalogSyncToast({
            message: 'Catálogo actualizado automáticamente desde el Middleware',
            type: 'success',
          });
        } else {
          onAddLog('error', '🌐 [INICIO DEL DÍA]: Middleware no disponible. Modo Offline activo.');
          const locales = sqliteDbService.obtenerProductosLocales();
          actualizarProductosDesdeLocal(locales);

          setCatalogSyncToast({
            message: 'Iniciando en Modo Offline. Usando inventario local',
            type: 'warning',
          });
        }
      } catch (err) {
        // En caso de que el Middleware no responda por falta de conexión
        onAddLog('error', '⚠️ [INICIO DEL DÍA]: Error de red al intentar sincronizar. Cargando inventario guardado.');
        const locales = sqliteDbService.obtenerProductosLocales();
        actualizarProductosDesdeLocal(locales);

        setCatalogSyncToast({
          message: 'Iniciando en Modo Offline. Usando inventario local',
          type: 'warning',
        });
      } finally {
        setTimeout(() => {
          setCatalogSyncToast(null);
        }, 6000);
      }
    };

    autoSyncAlIniciarDia();
  }, [onAddLog, actualizarProductosDesdeLocal]);

  /**
   * 2. Descarga Manual mediante Botón "Sincronizar Inventario"
   */
  const handleManualCatalogSync = async () => {
    if (isSyncingCatalog) return;
    setIsSyncingCatalog(true);
    setCatalogSyncToast(null);

    onAddLog('info', '🔄 [DESCARGA MANUAL SAP]: Ejecutando sincronizarCatalogoLocal()...');

    try {
      const res = await sincronizarCatalogoLocal();

      if (res.success) {
        onAddLog(
          'sql',
          `💾 [SQLite Bulk Insert]: ${res.count} productos almacenados en 'productos_local' desde SAP B1.`
        );
        onAddLog('info', '✅ ¡Inventario y Precios actualizados desde SAP con éxito!');

        const locales = sqliteDbService.obtenerProductosLocales();
        actualizarProductosDesdeLocal(locales, res.rawItems);

        setCatalogSyncToast({
          message: '¡Inventario y Precios actualizados desde SAP con éxito!',
          type: 'success',
        });
      } else {
        onAddLog(
          'error',
          `⚠️ Modo Offline activo. Usando inventario local precargado (${res.mensaje})`
        );

        const locales = sqliteDbService.obtenerProductosLocales();
        actualizarProductosDesdeLocal(locales);

        setCatalogSyncToast({
          message: 'Modo Offline activo. Usando inventario local precargado',
          type: 'warning',
        });
      }
    } catch (err) {
      console.error('Error al sincronizar catálogo:', err);
      setCatalogSyncToast({
        message: 'Modo Offline activo. Usando inventario local precargado',
        type: 'warning',
      });
    } finally {
      setIsSyncingCatalog(false);
      setTimeout(() => {
        setCatalogSyncToast(null);
      }, 6000);
    }
  };

  // ---------------------------------------------------------------------------
  // SINCRONIZACIÓN MODULE STATES
  // ---------------------------------------------------------------------------
  const [selectedOfflineIds, setSelectedOfflineIds] = useState<string[]>([]);
  const [syncFilter, setSyncFilter] = useState<'pending' | 'synced' | 'all'>('pending');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // REPORTES MODULE & SALES HISTORY
  // ---------------------------------------------------------------------------
  const [salesHistory, setSalesHistory] = useState<VentaRecord[]>([
    {
      id: 'v1',
      folio: 'F-1001',
      fecha: new Date().toLocaleDateString('es-MX'),
      hora: '09:15 AM',
      items: [
        {
          producto: productos[0] || { codigo: 'P001', nombre: 'Parche Camión Frío R-22', categoria: 'Parches', precio: 45, stock: 50, stock_minimo: 10 },
          cantidad: 2,
          subtotal: 90.0
        },
        {
          producto: productos[4] || { codigo: 'I001', nombre: 'Cemento Químico p/Parches 250ml', categoria: 'Insumos', precio: 95, stock: 15, stock_minimo: 3 },
          cantidad: 1,
          subtotal: 95.0
        }
      ],
      total: 185.0,
      piezas: 3,
      formaPago: 'Efectivo',
      montoRecibido: 200.0,
      cambio: 15.0,
      isOffline: true,
      syncedOnline: false
    },
    {
      id: 'v2',
      folio: 'F-1002',
      fecha: new Date().toLocaleDateString('es-MX'),
      hora: '10:30 AM',
      items: [
        {
          producto: productos[2] || { codigo: 'C001', nombre: 'Cámara Talle 750-16 Válvula TR-15', categoria: 'Cámaras', precio: 340, stock: 20, stock_minimo: 5 },
          cantidad: 1,
          subtotal: 340.0
        }
      ],
      total: 340.0,
      piezas: 1,
      formaPago: 'Tarjeta Débito',
      montoRecibido: 340.0,
      cambio: 0.0,
      isOffline: true,
      syncedOnline: false
    },
    {
      id: 'v3',
      folio: 'F-1003',
      fecha: new Date().toLocaleDateString('es-MX'),
      hora: '11:45 AM',
      items: [
        {
          producto: productos[1] || { codigo: 'P002', nombre: 'Parche Auto Frío R-12', categoria: 'Parches', precio: 28, stock: 100, stock_minimo: 15 },
          cantidad: 3,
          subtotal: 84.0
        }
      ],
      total: 84.0,
      piezas: 3,
      formaPago: 'Transferencia',
      montoRecibido: 84.0,
      cambio: 0.0,
      isOffline: false,
      syncedOnline: true,
      syncedAt: '11:46 AM'
    }
  ]);
  const [selectedTicketDetail, setSelectedTicketDetail] = useState<VentaRecord | null>(null);

  // ---------------------------------------------------------------------------
  // CORTE DE CAJA & ARQUEO DE CAJA STATES
  // ---------------------------------------------------------------------------
  const [reportesSubTab, setReportesSubTab] = useState<'ventas' | 'corte'>('corte');
  const [corteModalOpen, setCorteModalOpen] = useState<boolean>(false);
  const [corteFullScreen, setCorteFullScreen] = useState<boolean>(false);
  const [corteDetailModalOpen, setCorteDetailModalOpen] = useState<boolean>(false);
  const [selectedCorteDetail, setSelectedCorteDetail] = useState<CorteDeCajaRecord | null>(null);
  const corteReportRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);

  const handleDownloadCortePDF = async (corte: CorteDeCajaRecord) => {
    try {
      setIsGeneratingPdf(true);
      onAddLog('info', `📄 [PDF REPORTE]: Generando documento PDF oficial vectorial para corte ${corte.folioCorte}...`);

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      let y = 18;

      // 1. BRANDING & HEADER
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text("INDUSTRIAS VERMAR, S.A. DE C.V.", 15, y);

      // Folio Badge (right side)
      doc.setFillColor(236, 253, 245); // emerald-50
      doc.setDrawColor(110, 231, 183); // emerald-300
      doc.rect(138, y - 5, 57, 7, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(6, 95, 70); // emerald-800
      doc.text(corte.folioCorte, 166.5, y - 0.5, { align: "center" });

      y += 5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105); // slate-600
      doc.text("Distribución e Industrias de Parches y Cámaras Vulcanizadas", 15, y);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${corte.fecha} - ${corte.hora}`, 195, y, { align: "right" });

      y += 4.5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("RFC: IVE-980412-HM8 | Tel: (55) 8920-1122", 15, y);

      y += 4;
      doc.setDrawColor(16, 185, 129); // emerald-500
      doc.setLineWidth(0.6);
      doc.line(15, y, 195, y);

      // 2. TITLE BAR
      y += 6;
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(15, y, 180, 8, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(52, 211, 153); // emerald-400
      doc.text("REPORTE OFICIAL DE ARQUEO Y CORTE DE CAJA (CIERRE DE TURNO)", 105, y + 5.2, { align: "center" });

      // 3. OPERATOR & SUMMARY GRID
      y += 13;
      doc.setFillColor(248, 250, 252); // slate-50
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.rect(15, y, 180, 22, "FD");

      // Col 1
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text("CAJERO / OPERADOR:", 20, y + 6);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(corte.cajero, 20, y + 11);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text("FONDO INICIAL CAJA:", 20, y + 16);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(`$${corte.fondoInicial.toFixed(2)} MXN`, 20, y + 20.5);

      // Col 2
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text("TOTAL FOLIOS ATENDIDOS:", 105, y + 6);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(29, 78, 216); // blue-700
      doc.text(`${corte.totalFoliosAtendidos} ventas registradas`, 105, y + 11);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text("RESULTADO ARQUEO:", 105, y + 16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      if (corte.estado === 'Cuadrado') doc.setTextColor(6, 95, 70);
      else if (corte.estado === 'Sobrante') doc.setTextColor(30, 64, 175);
      else doc.setTextColor(185, 28, 28);
      doc.text(`${corte.estado} (${corte.numeroAjustes ?? 0} ${((corte.numeroAjustes ?? 0) === 1 ? 'ajuste' : 'ajustes')})`, 105, y + 20.5);

      // 4. DESGLOSE FINANCIERO DE VENTAS
      y += 28;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text("DESGLOSE FINANCIERO DE VENTAS", 15, y);

      y += 3;
      doc.setFillColor(241, 245, 249); // slate-100
      doc.rect(15, y, 180, 6, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text("CONCEPTO / CANAL", 18, y + 4.2);
      doc.text("MONTO ($ MXN)", 192, y + 4.2, { align: "right" });

      const financialRows = [
        { label: "(+) Ventas en Efectivo", value: `$${corte.ventasEfectivo.toFixed(2)}` },
        { label: "(+) Ventas en Tarjeta (Débito/Crédito)", value: `$${corte.ventasTarjeta.toFixed(2)}` },
        { label: "(+) Ventas por Transferencia / Cheque", value: `$${corte.ventasTransferencia.toFixed(2)}` },
      ];

      y += 6;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      financialRows.forEach((row) => {
        doc.setDrawColor(226, 232, 240);
        doc.line(15, y + 6, 195, y + 6);
        doc.text(row.label, 18, y + 4);
        doc.text(row.value, 192, y + 4, { align: "right" });
        y += 6;
      });

      // Total Ventas Row
      doc.setFillColor(248, 250, 252);
      doc.rect(15, y, 180, 7, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text("TOTAL VENTAS REGISTRADAS EN TURNO", 18, y + 4.6);
      doc.setFontSize(10);
      doc.setTextColor(4, 120, 87); // emerald-700
      doc.text(`$${corte.totalVentas.toFixed(2)}`, 192, y + 4.8, { align: "right" });

      // 5. AUDITORÍA DE CONCILIACIÓN POR FORMA DE PAGO
      y += 13;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text("AUDITORÍA DE CONCILIACIÓN POR FORMA DE PAGO", 15, y);

      y += 3;
      doc.setFillColor(241, 245, 249);
      doc.rect(15, y, 180, 6, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text("FORMA DE PAGO", 18, y + 4.2);
      doc.text("SISTEMA", 120, y + 4.2, { align: "right" });
      doc.text("CAPTURADO", 155, y + 4.2, { align: "right" });
      doc.text("DIFERENCIA", 192, y + 4.2, { align: "right" });

      const auditRows = [
        {
          label: "Efectivo (esperado en caja)",
          sis: corte.efectivoEsperadoEnCaja,
          cap: corte.efectivoContado,
          dif: corte.diferencia
        },
        {
          label: "Tarjeta / Bauchers",
          sis: corte.ventasTarjeta,
          cap: corte.tarjetaContado ?? corte.ventasTarjeta,
          dif: corte.tarjetaDiferencia ?? 0
        },
        {
          label: "Transferencia / Depósito",
          sis: corte.ventasTransferencia,
          cap: corte.transferenciaContado ?? corte.ventasTransferencia,
          dif: corte.transferenciaDiferencia ?? 0
        }
      ];

      y += 6;
      auditRows.forEach((row) => {
        doc.setDrawColor(226, 232, 240);
        doc.line(15, y + 6, 195, y + 6);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(30, 41, 59);
        doc.text(row.label, 18, y + 4);
        doc.text(`$${row.sis.toFixed(2)}`, 120, y + 4, { align: "right" });
        doc.text(`$${row.cap.toFixed(2)}`, 155, y + 4, { align: "right" });

        doc.setFont("helvetica", "bold");
        if (row.dif > 0) doc.setTextColor(29, 78, 216); // blue
        else if (row.dif < 0) doc.setTextColor(220, 38, 38); // red
        else doc.setTextColor(30, 41, 59);
        doc.text(`${row.dif > 0 ? '+' : ''}$${row.dif.toFixed(2)}`, 192, y + 4, { align: "right" });
        y += 6;
      });

      // 6. REAJUSTES & CAPTURA AUDIT BOX
      y += 5;
      const tieneAjustes = (corte.numeroAjustes ?? 0) > 0;
      doc.setFillColor(tieneAjustes ? 254 : 240, tieneAjustes ? 243 : 253, tieneAjustes ? 199 : 244); // amber-100 / emerald-50
      doc.setDrawColor(tieneAjustes ? 245 : 167, tieneAjustes ? 158 : 243, tieneAjustes ? 11 : 208);
      doc.rect(15, y, 180, 11, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(tieneAjustes ? 146 : 6, tieneAjustes ? 64 : 95, tieneAjustes ? 14 : 70);
      const auditTitle = tieneAjustes ? "AUDITORÍA DE REAJUSTES EN CAPTURA:" : "AUDITORÍA DE CAPTURA:";
      doc.text(auditTitle, 18, y + 4.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      const auditText = tieneAjustes
        ? `El cajero/operador regresó al Paso 1 para corregir o reajustar importes en ${corte.numeroAjustes} ${((corte.numeroAjustes ?? 0) === 1 ? 'ocasión' : 'ocasiones')} antes del cierre.`
        : "Cierre registrado directamente en la primera captura de valores (sin reajustes).";
      doc.text(auditText, 18, y + 8.5);

      // 7. OBSERVACIONES (si existen)
      if (corte.observaciones) {
        y += 14;
        doc.setFillColor(254, 252, 232);
        doc.setDrawColor(254, 240, 138);
        doc.rect(15, y, 180, 12, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(133, 77, 14);
        doc.text("OBSERVACIONES DE CIERRE:", 18, y + 4.5);
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(30, 41, 59);
        doc.text(corte.observaciones.slice(0, 110), 18, y + 9);
      }

      // 8. SIGNATURE LINES
      const sigY = 245;
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.4);
      doc.line(30, sigY, 90, sigY);
      doc.line(120, sigY, 180, sigY);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(corte.cajero, 60, sigY + 4.5, { align: "center" });
      doc.text("Gerencia / Auditoría", 150, sigY + 4.5, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text("Firma Cajero Operador", 60, sigY + 8.5, { align: "center" });
      doc.text("Firma de Conformidad", 150, sigY + 8.5, { align: "center" });

      // 9. FOOTER
      doc.setDrawColor(203, 213, 225);
      doc.line(15, 274, 195, 274);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text("Documento auditado y registrado en BD 'industrias_vermar.db' - Sistema POS VERMAR v2.5", 105, 280, { align: "center" });

      doc.save(`Reporte_Corte_Caja_${corte.folioCorte}.pdf`);
      onAddLog('info', `✅ [PDF DESCARGADO]: Se generó con éxito el archivo Reporte_Corte_Caja_${corte.folioCorte}.pdf.`);
    } catch (err) {
      console.error('Error generando PDF:', err);
      alert('Error al generar el documento PDF. Por favor reintente.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrintCortePDF = (corte: CorteDeCajaRecord) => {
    onAddLog('info', `🖨️ [IMPRESIÓN CORTE]: Abriendo vista previa de impresión para ${corte.folioCorte}...`);
    const printContent = corteReportRef.current?.innerHTML;
    if (!printContent) return;

    const win = window.open('', '_blank', 'width=850,height=950');
    if (win) {
      win.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Reporte_Corte_Caja_${corte.folioCorte}</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; padding: 20px; color: #0f172a; background-color: #ffffff; }
              @page { size: A4; margin: 10mm; }
              @media print {
                body { padding: 0; }
                button { display: none !important; }
              }
            </style>
          </head>
          <body>
            ${printContent}
            <script>
              setTimeout(() => {
                window.print();
              }, 500);
            </script>
          </body>
        </html>
      `);
      win.document.close();
    }
  };

  const [fondoInicial, setFondoInicial] = useState<number>(1000.0);
  const [cajeroNombre, setCajeroNombre] = useState<string>('Operador Mostrador (Caja 1)');
  const [corteStep, setCorteStep] = useState<1 | 2>(1);
  const [ajustesCount, setAjustesCount] = useState<number>(0);
  const [arqueoMontoInput, setArqueoMontoInput] = useState<string>('');
  const [tarjetaContadoInput, setTarjetaContadoInput] = useState<string>('');
  const [transferenciaContadoInput, setTransferenciaContadoInput] = useState<string>('');
  const [corteObservaciones, setCorteObservaciones] = useState<string>('');

  // Bill & Coin Denominations counter
  const [billCounts, setBillCounts] = useState<{ [key: string]: number }>({
    b1000: 0,
    b500: 0,
    b200: 0,
    b100: 0,
    b50: 0,
    b20: 0,
    monedas: 0
  });

  const calculateDenominationsTotal = () => {
    return (
      (billCounts.b1000 || 0) * 1000 +
      (billCounts.b500 || 0) * 500 +
      (billCounts.b200 || 0) * 200 +
      (billCounts.b100 || 0) * 100 +
      (billCounts.b50 || 0) * 50 +
      (billCounts.b20 || 0) * 20 +
      (billCounts.monedas || 0)
    );
  };

  const [corteHistorial, setCorteHistorial] = useState<CorteDeCajaRecord[]>([
    {
      id: 'c1',
      folioCorte: 'CORTE-20260728-001',
      fecha: '28/07/2026',
      hora: '08:00 PM',
      cajero: 'Juan Pérez (Turno Tarde)',
      fondoInicial: 1000.0,
      ventasEfectivo: 2450.0,
      ventasTarjeta: 1200.0,
      ventasTransferencia: 500.0,
      totalVentas: 4150.0,
      efectivoEsperadoEnCaja: 3450.0,
      efectivoContado: 3450.0,
      diferencia: 0.0,
      tarjetaContado: 1200.0,
      tarjetaDiferencia: 0.0,
      transferenciaContado: 500.0,
      transferenciaDiferencia: 0.0,
      estado: 'Cuadrado',
      observaciones: 'Cierre de turno previo sin novedades. Billetes verificados.',
      totalFoliosAtendidos: 14,
      ticketFolios: ['F-0985', 'F-0999']
    }
  ]);

  // Calculations for current active session
  const shiftVentasEfectivo = salesHistory
    .filter((s) => !s.formaPago || s.formaPago === 'Efectivo')
    .reduce((acc, s) => acc + s.total, 0);

  const shiftVentasTarjeta = salesHistory
    .filter((s) => s.formaPago && (s.formaPago.includes('Tarjeta') || s.formaPago.includes('Débito') || s.formaPago.includes('Crédito')))
    .reduce((acc, s) => acc + s.total, 0);

  const shiftVentasTransferencia = salesHistory
    .filter((s) => s.formaPago && (s.formaPago.includes('Transferencia') || s.formaPago.includes('Cheque')))
    .reduce((acc, s) => acc + s.total, 0);

  const shiftTotalVentas = salesHistory.reduce((acc, s) => acc + s.total, 0);
  const shiftEfectivoEsperado = fondoInicial + shiftVentasEfectivo;

  const effectiveArqueoContado = arqueoMontoInput !== ''
    ? (parseFloat(arqueoMontoInput) || 0)
    : calculateDenominationsTotal();

  const effectiveTarjetaContado = parseFloat(tarjetaContadoInput) || 0;
  const effectiveTransferenciaContado = parseFloat(transferenciaContadoInput) || 0;

  const shiftDiferenciaEfectivo = effectiveArqueoContado - shiftEfectivoEsperado;
  const shiftDiferenciaTarjeta = effectiveTarjetaContado - shiftVentasTarjeta;
  const shiftDiferenciaTransferencia = effectiveTransferenciaContado - shiftVentasTransferencia;

  const totalSistemaEsperadoGlobal = shiftEfectivoEsperado + shiftVentasTarjeta + shiftVentasTransferencia;
  const totalCapturadoGlobal = effectiveArqueoContado + effectiveTarjetaContado + effectiveTransferenciaContado;
  const shiftDiferenciaGlobal = totalCapturadoGlobal - totalSistemaEsperadoGlobal;

  const areImportesCapturados =
    arqueoMontoInput.trim() !== '' &&
    tarjetaContadoInput.trim() !== '' &&
    transferenciaContadoInput.trim() !== '';

  const handleTryGoToStep2 = () => {
    if (!areImportesCapturados) {
      alert('⚠️ No se puede avanzar al Paso 2: Debe ingresar/capturar los importes para todos los tipos de pago (Efectivo, Tarjeta y Transferencia) en el Paso 1.');
      return;
    }
    setCorteStep(2);
  };

  const handleReturnToStep1 = () => {
    setAjustesCount((prev) => {
      const next = prev + 1;
      onAddLog('info', `✏️ [CORTE DE CAJA]: Operador regresó a modificar importes en Paso 1 (Ajuste #${next}).`);
      return next;
    });
    setCorteStep(1);
  };

  const handleOpenCorteModal = () => {
    setCorteStep(1);
    setAjustesCount(0);
    setArqueoMontoInput('');
    setTarjetaContadoInput('');
    setTransferenciaContadoInput('');
    setBillCounts({
      b1000: 0,
      b500: 0,
      b200: 0,
      b100: 0,
      b50: 0,
      b20: 0,
      monedas: 0
    });
    setCorteObservaciones('');
    setCorteModalOpen(true);
    onAddLog('info', '💵 [CORTE DE CAJA]: Abriendo módulo de captura por tipo de pago.');
  };

  const handleConfirmCorteDeCaja = () => {
    const contadoEf = effectiveArqueoContado;
    const contadoTar = effectiveTarjetaContado;
    const contadoTrans = effectiveTransferenciaContado;

    const diffEf = shiftDiferenciaEfectivo;
    const diffTar = shiftDiferenciaTarjeta;
    const diffTrans = shiftDiferenciaTransferencia;
    const diffGlobal = shiftDiferenciaGlobal;

    let estado: 'Cuadrado' | 'Sobrante' | 'Faltante' = 'Cuadrado';
    if (diffGlobal > 0.01) estado = 'Sobrante';
    if (diffGlobal < -0.01) estado = 'Faltante';

    const newFolioNum = corteHistorial.length + 1;
    const dateStr = new Date().toLocaleDateString('es-MX');
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateCompact = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const folioCorte = `CORTE-${dateCompact}-${String(newFolioNum).padStart(3, '0')}`;

    const newCorte: CorteDeCajaRecord = {
      id: `corte_${Date.now()}`,
      folioCorte,
      fecha: dateStr,
      hora: timeStr,
      cajero: cajeroNombre || 'Operador Mostrador',
      fondoInicial,
      ventasEfectivo: shiftVentasEfectivo,
      ventasTarjeta: shiftVentasTarjeta,
      ventasTransferencia: shiftVentasTransferencia,
      totalVentas: shiftTotalVentas,
      efectivoEsperadoEnCaja: shiftEfectivoEsperado,
      efectivoContado: contadoEf,
      diferencia: diffEf,
      tarjetaContado: contadoTar,
      tarjetaDiferencia: diffTar,
      transferenciaContado: contadoTrans,
      transferenciaDiferencia: diffTrans,
      estado,
      observaciones: corteObservaciones || (ajustesCount > 0 ? `Corte registrado con ${ajustesCount} ajuste(s) o modificaciones en captura.` : 'Corte de caja procesado.'),
      totalFoliosAtendidos: salesHistory.length,
      ticketFolios: salesHistory.map((s) => s.folio),
      numeroAjustes: ajustesCount
    };

    setCorteHistorial((prev) => [newCorte, ...prev]);
    setCorteModalOpen(false);
    setCorteFullScreen(false);
    setSelectedCorteDetail(newCorte);
    setCorteDetailModalOpen(true);

    onAddLog(
      'sql',
      `INSERT INTO cortes_caja (folio, fecha, hora, cajero, fondo_inicial, ventas_efectivo, total_ventas, esperado, contado, diferencia, estado) VALUES ('${folioCorte}', '${dateStr}', '${timeStr}', '${cajeroNombre}', ${fondoInicial}, ${shiftVentasEfectivo}, ${shiftTotalVentas}, ${shiftEfectivoEsperado}, ${contadoEf}, ${diffEf}, '${estado}');`
    );
    onAddLog(
      estado === 'Cuadrado' ? 'info' : 'error',
      `✅ [CORTE DE CAJA FINALIZADO]: ${folioCorte} registrado. Estado: ${estado} (${diffEf >= 0 ? '+' : ''}$${diffEf.toFixed(2)} MXN). Total ventas: $${shiftTotalVentas.toFixed(2)}.`
    );
  };

  // Offline sales calculations & helpers
  const offlineSales = salesHistory.filter((s) => s.isOffline === true);
  const pendingOfflineSales = salesHistory.filter((s) => s.isOffline === true && !s.syncedOnline);
  const syncedOfflineSales = salesHistory.filter((s) => s.isOffline === true && s.syncedOnline);
  const pendingOfflineTotal = pendingOfflineSales.reduce((acc, s) => acc + s.total, 0);

  const getDisplayedOfflineSales = () => {
    if (syncFilter === 'pending') return pendingOfflineSales;
    if (syncFilter === 'synced') return syncedOfflineSales;
    return offlineSales;
  };

  const handleToggleSelectOffline = (id: string) => {
    setSelectedOfflineIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllOffline = (salesList: VentaRecord[]) => {
    const listIds = salesList.map((s) => s.id);
    const allSelected = listIds.length > 0 && listIds.every((id) => selectedOfflineIds.includes(id));

    if (allSelected) {
      setSelectedOfflineIds((prev) => prev.filter((id) => !listIds.includes(id)));
    } else {
      const merged = Array.from(new Set([...selectedOfflineIds, ...listIds]));
      setSelectedOfflineIds(merged);
    }
  };

  const handleSyncSales = (idsToSync: string[]) => {
    const targetSales = salesHistory.filter(
      (s) => idsToSync.includes(s.id) && s.isOffline && !s.syncedOnline
    );

    if (targetSales.length === 0) return;

    setIsSyncing(true);
    const count = targetSales.length;
    const totalMonto = targetSales.reduce((acc, s) => acc + s.total, 0);
    const foliosStr = targetSales.map((s) => s.folio).join(', ');

    onAddLog('sql', `POST /api/v1/ventas/sync_offline { folios: [${foliosStr}], total_monto: ${totalMonto.toFixed(2)}, items_count: ${count} } -> 200 OK`);

    setTimeout(() => {
      const syncTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      setSalesHistory((prev) =>
        prev.map((s) => {
          if (idsToSync.includes(s.id)) {
            return {
              ...s,
              syncedOnline: true,
              syncedAt: syncTimeStr
            };
          }
          return s;
        })
      );

      setSelectedOfflineIds((prev) => prev.filter((id) => !idsToSync.includes(id)));
      setIsSyncing(false);
      setSyncSuccessMessage(
        `¡Sincronización Exitosa! Se enviaron ${count} venta(s) offline (${foliosStr}) por $${totalMonto.toFixed(2)} MXN a la Nube.`
      );

      onAddLog('info', `☁️ [SINCRONIZACIÓN NUBE EXITOSA]: ${count} nota(s) (${foliosStr}) por $${totalMonto.toFixed(2)} MXN marcadas como sincronizadas.`);
    }, 600);
  };

  const onAddLogRef = useRef(onAddLog);
  useEffect(() => {
    onAddLogRef.current = onAddLog;
  }, [onAddLog]);

  // ---------------------------------------------------------------------------
  // INVENTORY MONITORING & REORDER POINT SYSTEM (PUNTO DE REORDEN)
  // ---------------------------------------------------------------------------
  const prevStockMapRef = useRef<{ [codigo: string]: number }>({});

  // Automatic Inventory Monitor Effect:
  // Continuously monitors product stock levels and triggers automatic notifications in the Console Panel
  // whenever a product falls at or below its defined reorder point (stock_minimo).
  useEffect(() => {
    productos.forEach((p) => {
      const prevStock = prevStockMapRef.current[p.codigo];
      if (prevStock !== undefined && p.stock < prevStock && p.stock <= p.stock_minimo) {
        const deficit = p.stock_minimo - p.stock;
        onAddLogRef.current(
          'error',
          `🚨 [ALERTA DE PUNTO DE REORDEN ALCANZADO]: ¡Atención! El producto "${p.nombre}" (Código: ${p.codigo}) bajó a ${p.stock} unidades (Punto de reorden mínimo: ${p.stock_minimo} pzas). Déficit: ${deficit} pzas. Notificación enviada al Panel de Consola.`
        );
      }
      prevStockMapRef.current[p.codigo] = p.stock;
    });
  }, [productos]);

  const runReorderPointScan = () => {
    onAddLog('info', '🔍 [MONITOR DE INVENTARIO]: Ejecutando auditoría de Puntos de Reorden en el catálogo...');
    
    const lowStockItems = productos.filter((p) => p.stock <= p.stock_minimo);

    if (lowStockItems.length === 0) {
      onAddLog('info', '✅ [MONITOR DE INVENTARIO]: Todos los productos cuentan con existencias superiores a su punto de reorden. Estado: ÓPTIMO.');
    } else {
      onAddLog('error', `🚨 [ALERTA DE REORDEN ACTIVA]: Se detectaron ${lowStockItems.length} producto(s) en o por debajo de su punto de reorden:`);
      lowStockItems.forEach((p) => {
        const deficit = p.stock_minimo - p.stock;
        onAddLog(
          'error',
          `  ⚠️ • Producto: "${p.nombre}" [${p.codigo}] | Stock Actual: ${p.stock} pzas | Punto de Reorden: ${p.stock_minimo} pzas | Déficit: ${deficit} pzas.`
        );
      });
    }
  };

  // Predictive filtering for Ventas catalog in real time
  useEffect(() => {
    const rawTerm = searchTerm.trim();
    const term = normalizeStr(rawTerm);
    const tokens = term.split(/\s+/).filter(Boolean);

    let list = productos;

    // Apply quick category filter
    if (posCategoryFilter !== 'Todas') {
      if (posCategoryFilter === 'Bajo Stock') {
        list = list.filter((p) => p.stock <= p.stock_minimo);
      } else {
        list = list.filter((p) => p.categoria === posCategoryFilter);
      }
    }

    if (tokens.length === 0) {
      setFilteredProducts(list);
      setShowPredictiveDropdown(false);
      setHighlightedIndex(-1);
    } else {
      // Score-based predictive ranking
      const scored = list
        .map((p) => {
          const normNombre = normalizeStr(p.nombre);
          const normCodigo = normalizeStr(p.codigo);
          const normCat = normalizeStr(p.categoria);

          // Check token matches (all tokens must match somewhere)
          const matchesAllTokens = tokens.every(
            (t) => normNombre.includes(t) || normCodigo.includes(t) || normCat.includes(t)
          );

          if (!matchesAllTokens) return { product: p, score: -1 };

          let score = 0;
          // Exact code match = highest priority
          if (normCodigo === term) score += 1000;
          else if (normCodigo.startsWith(term)) score += 500;

          // Name prefix or exact match
          if (normNombre.startsWith(term)) score += 300;
          else if (normNombre.includes(term)) score += 100;

          // Word boundary match bonus
          const words = normNombre.split(/\s+/);
          if (words.some((w) => w.startsWith(term))) score += 150;

          return { product: p, score };
        })
        .filter((item) => item.score >= 0)
        .sort((a, b) => b.score - a.score)
        .map((item) => item.product);

      setFilteredProducts(scored);
      setShowPredictiveDropdown(scored.length > 0 && rawTerm.length >= 1);
      setHighlightedIndex(-1);
    }
  }, [searchTerm, posCategoryFilter, productos]);

  // Click-outside handler to dismiss predictive dropdown
  useEffect(() => {
    const handleClickOutsidePredictive = (event: MouseEvent) => {
      if (
        predictiveContainerRef.current &&
        !predictiveContainerRef.current.contains(event.target as Node)
      ) {
        setShowPredictiveDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutsidePredictive);
    return () => document.removeEventListener('mousedown', handleClickOutsidePredictive);
  }, []);

  // Close dropdown menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setActiveMenu(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // ---------------------------------------------------------------------------
  // HANDLERS: VENTAS MODULE
  // ---------------------------------------------------------------------------
  const handleQuickAccess = (productName: string) => {
    onAddLog('quick_access', `👉 [BOTÓN ACCESO RÁPIDO]: "${productName}" seleccionado por el cajero.`);
    setSearchTerm(productName);
    setShowPredictiveDropdown(false);
    const found = productos.find((p) => p.nombre.toLowerCase().includes(productName.toLowerCase()));
    if (found) {
      setSelectedProduct(found);
      setSelectedQty(1);
    }
  };

  const handleProductClick = (producto: Producto) => {
    setSelectedProduct(producto);
    setSelectedQty(1);
    onAddLog('info', `📌 [PRODUCTO SELECCIONADO]: Código: ${producto.codigo} | Descripción: ${producto.nombre} | Precio: $${producto.precio.toFixed(2)} | Stock: ${producto.stock}`);
  };

  const handleProductDoubleClick = (producto: Producto) => {
    setModalProduct(producto);
    setModalQty(1);
    setModalOpen(true);
    onAddLog('info', `💬 [VENTANA POPUP TKINTER]: Solicitando captura de cantidad para "${producto.nombre}"...`);
  };

  const handleAddToCart = (producto: Producto, cantidad: number) => {
    if (cantidad <= 0) return;

    if (cantidad > producto.stock) {
      onAddLog('error', `⚠️ [ADVERTENCIA STOCK]: La cantidad solicitada (${cantidad}) supera las existencias de "${producto.nombre}" (${producto.stock}).`);
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.producto.codigo === producto.codigo);
      if (existingIndex >= 0) {
        const updated = [...prev];
        const newQty = updated[existingIndex].cantidad + cantidad;
        updated[existingIndex] = {
          ...updated[existingIndex],
          cantidad: newQty,
          subtotal: newQty * producto.precio
        };
        return updated;
      }
      return [...prev, { producto, cantidad, subtotal: cantidad * producto.precio }];
    });

    const totalSub = cantidad * producto.precio;
    onAddLog('cart', `🛒 [CARRITO MOSTRADOR]: Agregado ${cantidad}x "${producto.nombre}" ($${producto.precio.toFixed(2)} c/u) = Subtotal: $${totalSub.toFixed(2)}`);
  };

  const handleConfirmModalQty = () => {
    if (modalProduct && modalQty > 0) {
      handleAddToCart(modalProduct, modalQty);
      setModalOpen(false);
    }
  };

  const handleUpdateCartItemQty = (codigo: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.producto.codigo === codigo) {
            const newQty = item.cantidad + delta;
            if (newQty <= 0) return null;
            return { ...item, cantidad: newQty, subtotal: newQty * item.producto.precio };
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const handleSetCartItemQty = (codigo: string, qty: number) => {
    if (isNaN(qty)) return;
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.producto.codigo === codigo) {
            if (qty <= 0) return null;
            if (qty > item.producto.stock) {
              onAddLog(
                'error',
                `⚠️ [ADVERTENCIA STOCK]: Cantidad ${qty} supera las existencias disponibles (${item.producto.stock}) para "${item.producto.nombre}".`
              );
            }
            return { ...item, cantidad: qty, subtotal: qty * item.producto.precio };
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
    onAddLog('cart', `✏️ [EDICIÓN DIRECTA EN CARRITO]: Cantidad de [${codigo}] ajustada a ${qty} pza(s).`);
  };

  const handleRemoveCartItem = (codigo: string) => {
    setCart((prev) => prev.filter((item) => item.producto.codigo !== codigo));
    onAddLog('cart', `🗑️ [CARRITO]: Producto [${codigo}] removido.`);
  };

  const handleClearCart = () => {
    setCart([]);
    onAddLog('cart', `🧹 [CARRITO]: Se ha vaciado la nota de venta.`);
  };

  const calculateTotal = () => cart.reduce((acc, item) => acc + item.subtotal, 0);
  const calculateTotalPiezas = () => cart.reduce((acc, item) => acc + item.cantidad, 0);

  const handleOpenPaymentModal = () => {
    if (cart.length === 0) return;
    const total = calculateTotal();
    setSelectedPaymentMethod('Efectivo');
    setAmountPaidInput(total.toFixed(2));
    setBillpocketStatus('pending');
    setBillpocketAuthCode('');
    setPaymentModalOpen(true);
    onAddLog('info', `💵 [PROCESO COBRO]: Abriendo selector de Forma de Pago para la nota por $${total.toFixed(2)} MXN.`);
  };

  const handleSimulateBillpocketScan = () => {
    const authCode = `BP-${Math.floor(100000 + Math.random() * 900000)}`;
    setBillpocketAuthCode(authCode);
    setBillpocketStatus('approved');
    onAddLog('info', `💳 [BILLPOCKET QR LECTURA]: ¡Código QR de Billpocket leído por la terminal! Transacción Aprobada. Autorización: ${authCode}`);
  };

  const handleConfirmPaymentAndSale = async () => {
    if (cart.length === 0 || isProcessingPayment) return;

    setIsProcessingPayment(true);

    const totalVenta = calculateTotal();
    const totalPiezas = calculateTotalPiezas();
    const newFolio = `F-${1001 + salesHistory.length}`;
    const now = new Date();
    const fechaStr = now.toLocaleDateString('es-MX');
    const horaStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    let montoRecibidoNum = parseFloat(amountPaidInput) || totalVenta;
    if (selectedPaymentMethod !== 'Efectivo') {
      montoRecibidoNum = totalVenta;
    }
    const cambioCalc = selectedPaymentMethod === 'Efectivo' ? Math.max(0, montoRecibidoNum - totalVenta) : 0;

    // 1. Generación de UUID único para la transacción
    const transactionId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'tx-' + Math.random().toString(36).substring(2, 11) + '-' + Date.now();

    // 2. Mapeo del Carrito al Contrato SAP (arreglo de 'Lines')
    const warehouseCode = activeSucursal?.codigo || activeSucursal?.id || 'VER-GDL-01';
    const bplIdNum = parseInt((warehouseCode.match(/\d+/) || ['10'])[0], 10) || 10;
    const todayIso = now.toISOString().split('T')[0];

    const linesSap = cart.map((item) => ({
      ItemCode: item.producto.codigo,
      Quantity: item.cantidad,
      Price: item.producto.precio,
      TaxCode: (item.producto as any).taxCode || 'IVA_16',
      WarehouseCode: warehouseCode
    }));

    const sapPayload: IVentaPOS = {
      transactionId,
      CardCode: 'C-MOSTRADOR',
      BPL_IDAssignedToInvoice: bplIdNum,
      DocDate: todayIso,
      Lines: linesSap,
      Payments: [
        {
          PaymentMethod: selectedPaymentMethod,
          Amount: totalVenta
        }
      ]
    };

    // Helper para deducir stock de forma local en React state (simulando actualización de inventario)
    const deductLocalStock = () => {
      if (setProductos) {
        setProductos((prev) =>
          prev.map((p) => {
            const cartMatch = cart.find((c) => c.producto.codigo === p.codigo);
            if (cartMatch) {
              const updatedStock = Math.max(0, p.stock - cartMatch.cantidad);
              onAddLog('sql', `UPDATE productos SET stock = ${updatedStock} WHERE codigo = '${p.codigo}';`);
              if (updatedStock <= p.stock_minimo) {
                const deficit = p.stock_minimo - updatedStock;
                onAddLog(
                  'error',
                  `🚨 [NOTIFICACIÓN DE PUNTO DE REORDEN]: La venta ${newFolio} redujo el inventario de "${p.nombre}" (${p.codigo}) a ${updatedStock} pzas (Punto de reorden: ${p.stock_minimo} pzas). Déficit: ${deficit} pzas. ¡Generar orden de compra!`
                );
              }
              return { ...p, stock: updatedStock };
            }
            return p;
          })
        );
      }
    };

    // 3. Envío HTTP Asíncrono hacia POST /api/ventas (o http://localhost:3000/api/ventas)
    const endpoint =
      window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
        ? 'http://localhost:3000/api/ventas'
        : '/api/ventas';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': 'vermar-pos-secret-key-2026'
        },
        body: JSON.stringify(sapPayload)
      });

      if (response.status === 202 || response.ok) {
        await response.json().catch(() => ({}));

        deductLocalStock();

        const newRecord: VentaRecord = {
          id: Math.random().toString(36).substring(2, 9),
          folio: newFolio,
          fecha: fechaStr,
          hora: horaStr,
          items: [...cart],
          total: totalVenta,
          piezas: totalPiezas,
          formaPago: selectedPaymentMethod,
          montoRecibido: montoRecibidoNum,
          cambio: cambioCalc,
          isOffline: false,
          syncedOnline: true,
          syncedAt: horaStr
        };

        setSalesHistory((prev) => [newRecord, ...prev]);

        onAddLog(
          'sql',
          `POST /api/ventas { folio: '${newFolio}', total: ${totalVenta}, transactionId: '${transactionId}' } -> ${response.status} Accepted (Encolada en Middleware SAP)`
        );
        onAddLog(
          'success',
          `🌐 [202 ACCEPTED - COLA ASÍNCRONA]: Venta procesada de forma segura. Ticket en cola para SAP B1 Service Layer (TxID: ${transactionId}). Cajero liberado.`
        );

        // Notificación visual elegante de Tailwind y limpieza total del carrito para el siguiente cliente
        setPaymentSuccessToast(
          `Venta procesada de forma segura (Folio ${newFolio} • TxID: ${transactionId.slice(0, 8)}...)`
        );
        setTimeout(() => {
          setPaymentSuccessToast((current) =>
            current?.includes(newFolio) ? null : current
          );
        }, 6000);

        setCart([]);
        setSelectedProduct(null);
        setPaymentModalOpen(false);
        setIsProcessingPayment(false);
        return;
      } else {
        throw new Error(`Respuesta del servidor HTTP status ${response.status}`);
      }
    } catch (error) {
      // 4. Capturar errores de red de forma silenciosa -> Respaldo en tabla SQLite 'ventas_offline'
      console.warn('[Offline Fallback SQLite] Servidor o red no disponible. Aplicando respaldo local SQLite:', error);

      deductLocalStock();

      // Inserción en tabla 'ventas_offline' con estatus 'pendiente'
      guardarVentaOffline(sapPayload);

      const newRecord: VentaRecord = {
        id: Math.random().toString(36).substring(2, 9),
        folio: newFolio,
        fecha: fechaStr,
        hora: horaStr,
        items: [...cart],
        total: totalVenta,
        piezas: totalPiezas,
        formaPago: selectedPaymentMethod,
        montoRecibido: montoRecibidoNum,
        cambio: cambioCalc,
        isOffline: true,
        syncedOnline: false,
        syncedAt: undefined
      };

      setSalesHistory((prev) => [newRecord, ...prev]);
      setSelectedTicketDetail(newRecord);

      onAddLog(
        'sql',
        `INSERT INTO ventas (folio, fecha, total, piezas, forma_pago, transactionId) VALUES ('${newFolio}', '${fechaStr}', ${totalVenta}, ${totalPiezas}, '${selectedPaymentMethod}', '${transactionId}');`
      );
      onAddLog(
        'info',
        `🎉 [VENTA LOCAL COMPLETA (RESPALDO SQLITE)]: Nota ${newFolio} por $${totalVenta.toFixed(2)} MXN (${totalPiezas} piezas) - Guardado en SQLite local offline sin interrumpir al cajero.`
      );

      setCart([]);
      setSelectedProduct(null);
      setPaymentModalOpen(false);
      setIsProcessingPayment(false);
    }
  };

  // ---------------------------------------------------------------------------
  // GLOBAL KEYBOARD SHORTCUTS SYSTEM (ATAJOS DE TECLADO POS)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingInInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // 1. Ctrl + K or F1: Toggle Shortcuts Cheat Sheet Modal
      if ((e.ctrlKey && (e.key === 'k' || e.key === 'K')) || e.key === 'F1') {
        e.preventDefault();
        setShortcutsModalOpen((prev) => !prev);
        onAddLog('info', '⌨️ [ATAJO DE TECLADO]: "Ctrl + K / F1" -> Guía de atajos de teclado de mostrador.');
        return;
      }

      // 2. Escape: Close modals or clear search & selected product
      if (e.key === 'Escape') {
        if (shortcutsModalOpen) {
          setShortcutsModalOpen(false);
          e.preventDefault();
          return;
        }
        if (paymentModalOpen) {
          setPaymentModalOpen(false);
          e.preventDefault();
          return;
        }
        if (modalOpen) {
          setModalOpen(false);
          e.preventDefault();
          return;
        }
        if (selectedTicketDetail) {
          setSelectedTicketDetail(null);
          e.preventDefault();
          return;
        }
        if (searchTerm || selectedProduct) {
          setSearchTerm('');
          setSelectedProduct(null);
          e.preventDefault();
          onAddLog('info', '⌨️ [ATAJO DE TECLADO]: "Escape" -> Búsqueda y selección canceladas.');
        }
        return;
      }

      // 3. Ctrl + N or Alt + N: Nueva Venta (Limpiar nota y enfocar buscador)
      if ((e.ctrlKey && (e.key === 'n' || e.key === 'N')) || (e.altKey && (e.key === 'n' || e.key === 'N'))) {
        e.preventDefault();
        setActiveModule('ventas');
        setSearchTerm('');
        setSelectedProduct(null);
        if (cart.length > 0) {
          setCart([]);
          onAddLog('cart', '🧹 [ATAJO DE TECLADO]: "Ctrl + N" -> Carrito vaciado para nueva venta.');
        }
        setTimeout(() => {
          searchInputRef.current?.focus();
        }, 50);
        onAddLog('info', '⌨️ [ATAJO DE TECLADO]: "Ctrl + N" -> Nueva Venta iniciada. Buscador de catálogo enfocado.');
        return;
      }

      // 4. Ctrl + F or F3: Enfoque inmediato en el buscador
      if ((e.ctrlKey && (e.key === 'f' || e.key === 'F')) || e.key === 'F3') {
        e.preventDefault();
        setActiveModule('ventas');
        setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 50);
        onAddLog('info', '⌨️ [ATAJO DE TECLADO]: "Ctrl + F / F3" -> Enfoque directo en el buscador de productos.');
        return;
      }

      // 5. F2 or Ctrl + Enter or Ctrl + P: Abrir Cobro / Confirmar Pago
      if (e.key === 'F2' || (e.ctrlKey && e.key === 'Enter') || (e.ctrlKey && (e.key === 'p' || e.key === 'P'))) {
        e.preventDefault();
        if (paymentModalOpen) {
          handleConfirmPaymentAndSale();
          onAddLog('info', '⌨️ [ATAJO DE TECLADO]: "F2 / Ctrl + Enter" -> Procesando y confirmando cobro de la venta.');
        } else if (cart.length > 0) {
          handleOpenPaymentModal();
          onAddLog('info', '⌨️ [ATAJO DE TECLADO]: "F2" -> Apertura de ventana de selección de forma de pago.');
        } else {
          onAddLog('error', '⚠️ [ATAJO COBRO]: El carrito está vacío. Agrega productos antes de presionar F2.');
        }
        return;
      }

      // 6. Alt + C: Vaciar Carrito
      if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        if (cart.length > 0) {
          setCart([]);
          onAddLog('cart', '⌨️ [ATAJO DE TECLADO]: "Alt + C" -> Nota de venta vaciada.');
        }
        return;
      }

      // 7. Alt + 1, Alt + 2, Alt + 3, Alt + 4: Cambio de Módulo
      if (e.altKey && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        const modMap: { [k: string]: 'ventas' | 'inventario' | 'reportes' | 'sincronizacion' } = {
          '1': 'ventas',
          '2': 'inventario',
          '3': 'reportes',
          '4': 'sincronizacion'
        };
        const targetMod = modMap[e.key];
        setActiveModule(targetMod);
        onAddLog('info', `⌨️ [ATAJO DE TECLADO]: "Alt + ${e.key}" -> Cambio a Módulo: ${targetMod.toUpperCase()}`);
        return;
      }

      // 8. Enter: Agregar producto seleccionado al carrito
      if (e.key === 'Enter' && !isTypingInInput && selectedProduct && !paymentModalOpen && !modalOpen && !shortcutsModalOpen) {
        e.preventDefault();
        handleAddToCart(selectedProduct, selectedQty);
        onAddLog('info', `⌨️ [ATAJO DE TECLADO]: "Enter" -> Agregado ${selectedQty}x "${selectedProduct.nombre}" al carrito.`);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    cart,
    paymentModalOpen,
    modalOpen,
    shortcutsModalOpen,
    selectedTicketDetail,
    searchTerm,
    selectedProduct,
    selectedQty,
    handleClearCart,
    handleOpenPaymentModal,
    handleConfirmPaymentAndSale,
    onAddLog
  ]);

  // ---------------------------------------------------------------------------
  // HANDLERS: INVENTARIO MODULE
  // ---------------------------------------------------------------------------
  const handleAddNewProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCodigo || !newNombre || !newPrecio || !newStock) return;

    const priceNum = parseFloat(newPrecio) || 0;
    const stockNum = parseInt(newStock, 10) || 0;
    const stockMinNum = parseInt(newStockMin, 10) || 5;

    if (priceNum <= 0) {
      alert('El precio debe ser mayor a 0');
      return;
    }

    // Check duplicate
    if (productos.some((p) => p.codigo.toLowerCase() === newCodigo.trim().toLowerCase())) {
      alert(`El código de producto "${newCodigo}" ya existe en el sistema.`);
      return;
    }

    const newProdObj: Producto = {
      codigo: newCodigo.trim().toUpperCase(),
      nombre: newNombre.trim(),
      categoria: newCategoria,
      precio: priceNum,
      stock: stockNum,
      stock_minimo: stockMinNum
    };

    if (setProductos) {
      setProductos((prev) => [...prev, newProdObj]);
    }

    onAddLog('sql', `INSERT INTO productos (codigo, nombre, categoria, precio, stock, stock_minimo) VALUES ('${newProdObj.codigo}', '${newProdObj.nombre}', '${newProdObj.categoria}', ${newProdObj.precio}, ${newProdObj.stock}, ${newProdObj.stock_minimo});`);
    onAddLog('info', `📦 [NUEVO PRODUCTO CREADO]: "${newProdObj.nombre}" (${newProdObj.codigo}) agregado al catálogo.`);

    // Reset form
    setNewCodigo('');
    setNewNombre('');
    setNewPrecio('');
    setNewStock('');
    setShowAddForm(false);
  };

  const handleAdjustStock = (codigo: string, delta: number) => {
    if (setProductos) {
      setProductos((prev) =>
        prev.map((p) => {
          if (p.codigo === codigo) {
            const newStock = Math.max(0, p.stock + delta);
            onAddLog('sql', `UPDATE productos SET stock = ${newStock} WHERE codigo = '${codigo}';`);
            if (newStock <= p.stock_minimo) {
              const deficit = p.stock_minimo - newStock;
              onAddLog(
                'error',
                `🚨 [ALERTA DE PUNTO DE REORDEN]: Ajuste manual de inventario dejó a "${p.nombre}" (${codigo}) en ${newStock} pzas (Punto de reorden: ${p.stock_minimo} pzas). Déficit: ${deficit} pzas.`
              );
            } else if (p.stock <= p.stock_minimo && newStock > p.stock_minimo) {
              onAddLog(
                'info',
                `✅ [REABASTECIMIENTO COMPLETADO]: El producto "${p.nombre}" (${codigo}) aumentó a ${newStock} pzas, superando su punto de reorden (${p.stock_minimo} pzas).`
              );
            }
            return { ...p, stock: newStock };
          }
          return p;
        })
      );
    }
  };

  // Filtered products for Inventory tab
  const getFilteredInventory = () => {
    return productos.filter((p) => {
      const matchesCat = invCategoryFilter === 'Todas' || p.categoria === invCategoryFilter;
      const matchesSearch =
        p.nombre.toLowerCase().includes(invSearchTerm.toLowerCase()) ||
        p.codigo.toLowerCase().includes(invSearchTerm.toLowerCase());
      const matchesLow = !onlyLowStock || p.stock <= p.stock_minimo;
      return matchesCat && matchesSearch && matchesLow;
    });
  };

  // ---------------------------------------------------------------------------
  // METRICS & COMPUTATIONS FOR REPORTES
  // ---------------------------------------------------------------------------
  const totalVentasMonto = salesHistory.reduce((acc, s) => acc + s.total, 0);
  const totalPiezasVendidas = salesHistory.reduce((acc, s) => acc + s.piezas, 0);
  const ticketPromedio = salesHistory.length > 0 ? totalVentasMonto / salesHistory.length : 0;

  const valorTotalInventario = productos.reduce((acc, p) => acc + p.precio * p.stock, 0);
  const totalUnidadesInventario = productos.reduce((acc, p) => acc + p.stock, 0);
  const productosStockBajoCount = productos.filter((p) => p.stock <= p.stock_minimo).length;

  // Category breakdown metrics
  const getCategoryRevenue = (catName: string) => {
    let catTotal = 0;
    salesHistory.forEach((sale) => {
      sale.items.forEach((item) => {
        if (item.producto.categoria === catName) {
          catTotal += item.subtotal;
        }
      });
    });
    return catTotal;
  };

  return (
    <div className="p-3 sm:p-6 bg-slate-100/70 dark:bg-slate-950 min-h-[calc(100vh-4rem)] flex flex-col items-center justify-start text-slate-900 dark:text-slate-100 font-sans transition-colors">
      
      {/* TOP DASHBOARD KPI METRICS & ONLINE/OFFLINE TOGGLE */}
      <div className="w-full max-w-7xl mb-5 space-y-4">
        
        {/* PENDING OFFLINE SALES NOTIFICATION BANNER */}
        {pendingOfflineSales.length > 0 && activeModule !== 'sincronizacion' && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 font-bold">
                <CloudOff className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold">
                  Tienes {pendingOfflineSales.length} venta(s) offline pendiente(s) por enviar a la Nube (${pendingOfflineTotal.toFixed(2)} MXN)
                </p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300/80">
                  Puedes enviarlas individualmente o en conjunto hacia el servidor Online.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveModule('sincronizacion');
                onAddLog('info', '📂 [MENÚ PRINCIPAL]: Acceso directo a Módulo de Sincronización Offline.');
              }}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 flex items-center space-x-1.5 shadow-2xs"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>Ir a Sincronización ({pendingOfflineSales.length})</span>
            </button>
          </div>
        )}

        {/* KPI CARDS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Card 1: Venta Total */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Ventas del Día</p>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">
                ${totalVentasMonto.toFixed(2)} <span className="text-xs text-slate-400 font-normal font-sans">MXN</span>
              </p>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 font-medium">{salesHistory.length} nota(s) cobrada(s)</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <BarChart3 className="w-5 h-5" />
            </div>
          </div>

          {/* Card 2: Items en Carrito */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Mostrador / Carrito</p>
              <p className="text-xl font-black text-blue-600 dark:text-blue-400 font-mono mt-0.5">
                ${calculateTotal().toFixed(2)} <span className="text-xs text-slate-400 font-normal font-sans">MXN</span>
              </p>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 font-medium">{calculateTotalPiezas()} pieza(s) agregada(s)</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <ShoppingCart className="w-5 h-5" />
            </div>
          </div>

          {/* Card 3: Inventario */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Catálogo & Stock</p>
              <p className="text-xl font-black text-slate-800 dark:text-white font-mono mt-0.5">
                {productos.length} <span className="text-xs text-slate-400 font-normal font-sans">Productos</span>
              </p>
              {productosStockBajoCount > 0 ? (
                <p className="text-[10px] text-amber-600 dark:text-amber-400 font-bold mt-0.5 flex items-center">
                  <AlertTriangle className="w-3 h-3 mr-1 shrink-0" />
                  {productosStockBajoCount} item(s) en alerta
                </p>
              ) : (
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5 font-medium">Stock óptimo en catálogo</p>
              )}
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
              <Package className="w-5 h-5" />
            </div>
          </div>

          {/* Card 4: Connection Switcher */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Modo de Red</p>
              {isOnline ? (
                <span className="bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full text-[10px] font-bold border border-purple-200 dark:border-purple-800 flex items-center">
                  <Cloud className="w-3 h-3 mr-1 text-purple-600 dark:text-purple-400 animate-pulse" /> ONLINE
                </span>
              ) : (
                <span className="bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-bold border border-emerald-200 dark:border-emerald-800 flex items-center">
                  <Database className="w-3 h-3 mr-1 text-emerald-600 dark:text-emerald-400" /> Base Local
                </span>
              )}
            </div>

            <div className="mt-2 flex items-center space-x-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  if (isOnline) {
                    setIsOnline(false);
                    onAddLog('info', '🔌 [CAMBIO DE MODO]: Conexión cambiada a OFFLINE. Transacciones almacenadas localmente en Base Local.');
                  }
                }}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1 cursor-pointer ${
                  !isOnline
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <WifiOff className="w-3 h-3" />
                <span>Offline</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isOnline) {
                    setIsOnline(true);
                    onAddLog('info', '🌐 [CAMBIO DE MODO]: Conexión cambiada a ONLINE. Sincronización en tiempo real con la Nube.');
                  }
                }}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1 cursor-pointer ${
                  isOnline
                    ? 'bg-purple-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Wifi className="w-3 h-3" />
                <span>Online</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN DASHBOARD CONTAINER */}
      <div className="w-full max-w-7xl bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-800 overflow-hidden relative flex flex-col min-h-[680px]">
        
        {/* DASHBOARD HEADER & TITLE BAR */}
        <div className="bg-slate-900 px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-black text-white text-xs shadow-xs">
              IV
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight uppercase text-white flex items-center gap-2 flex-wrap">
                Industrias Vermar — Terminal POS
                <span className="bg-blue-500/20 text-blue-300 font-medium text-[10px] px-2 py-0.5 rounded-full border border-blue-400/30">
                  v2.4
                </span>
              </h2>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {deferredPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-500 text-white shadow-sm cursor-pointer border border-blue-400/40 active:scale-95"
                title="Instalar Vermar POS como aplicación nativa de escritorio"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Instalar en Escritorio</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleManualCatalogSync}
              disabled={isSyncingCatalog}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm cursor-pointer ${
                isSyncingCatalog
                  ? 'bg-amber-500 text-slate-950 opacity-90 cursor-not-allowed ring-2 ring-amber-300'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95 ring-1 ring-emerald-400/50'
              }`}
              title="Sincronizar inventario y precios desde SAP Business One"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCatalog ? 'animate-spin' : ''}`} />
              <span>{isSyncingCatalog ? 'SINCRO EN PROCESO...' : 'Sincronizar Inventario'}</span>
            </button>

            <div className="text-right hidden sm:block">
              <p className="text-[11px] text-slate-300 font-medium flex items-center justify-end space-x-1">
                <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                <span>{isOnline ? '🌐 Conectado y Sincronizado' : '⚡ Modo Base Local'}</span>
              </p>
              <p className="text-[10px] text-slate-400 font-mono">SQLite3 DB: {activeSucursal?.dbLocal || 'industrias_vermar.db'}</p>
            </div>
          </div>
        </div>

        {/* SIDEBAR + MAIN CONTENT LAYOUT */}
        <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
          
          {/* PANEL A LA IZQUIERDA: MENÚS Y OPCIONES (LEFT SIDEBAR COLAPSABLE) */}
          <aside
            className={`bg-slate-950 border-r border-slate-800 text-slate-300 flex flex-col justify-between shrink-0 overflow-y-auto transition-all duration-300 ${
              isSidebarCollapsed
                ? 'w-full md:w-16 p-2.5 items-center'
                : 'w-full md:w-64 p-4'
            }`}
          >
            <div className={`space-y-5 ${isSidebarCollapsed ? 'w-full flex flex-col items-center' : 'w-full'}`}>
              {/* CABECERA DEL MENÚ LATERAL CON BOTÓN DE COLAPSAR/EXPANDIR */}
              <div className={`flex items-center pb-2.5 border-b border-slate-800/80 w-full ${isSidebarCollapsed ? 'justify-center' : 'justify-between'}`}>
                {!isSidebarCollapsed && (
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 px-1">
                    Menú Principal
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsSidebarCollapsed(!isSidebarCollapsed);
                    onAddLog(
                      'info',
                      !isSidebarCollapsed
                        ? '⬅️ [MENÚ PRINCIPAL]: Panel lateral colapsado para maximizar área de trabajo.'
                        : '➡️ [MENÚ PRINCIPAL]: Panel lateral expandido con descripciones completas.'
                    );
                  }}
                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-all cursor-pointer shadow-xs active:scale-95"
                  title={isSidebarCollapsed ? 'Expandir panel lateral [Alt+M]' : 'Colapsar panel lateral para más espacio'}
                >
                  {isSidebarCollapsed ? (
                    <PanelLeftOpen className="w-4 h-4 text-blue-400" />
                  ) : (
                    <PanelLeftClose className="w-4 h-4 text-slate-400 hover:text-white" />
                  )}
                </button>
              </div>

              {/* Sección 1: Módulos del Sistema */}
              <div className="w-full">
                {!isSidebarCollapsed && (
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2 px-1">
                    Módulos del Sistema
                  </p>
                )}
                <div className="space-y-1.5 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModule('ventas');
                      onAddLog('info', '📂 [MENÚ PRINCIPAL]: Cambio a Módulo de Ventas y Mostrador.');
                    }}
                    title="1. Ventas & Mostrador"
                    className={`w-full p-3 rounded-xl text-xs font-bold transition-all flex items-center border cursor-pointer relative ${
                      isSidebarCollapsed ? 'justify-center' : 'justify-between'
                    } ${
                      activeModule === 'ventas'
                        ? 'bg-blue-600 border-blue-500 text-white shadow-md'
                        : 'bg-slate-900/80 border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center space-x-2.5 truncate">
                      <ShoppingCart className="w-4 h-4 text-blue-400 shrink-0" />
                      {!isSidebarCollapsed && <span className="truncate">1. Ventas & Mostrador</span>}
                    </span>
                    {cart.length > 0 && (
                      isSidebarCollapsed ? (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full ring-2 ring-slate-950 animate-pulse" />
                      ) : (
                        <span className="bg-emerald-400 text-slate-950 font-mono text-[10px] px-2 py-0.5 rounded-full font-black ml-1 shrink-0">
                          {calculateTotalPiezas()} pzas
                        </span>
                      )
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveModule('inventario');
                      onAddLog('info', '📂 [MENÚ PRINCIPAL]: Cambio a Módulo de Control de Inventario.');
                    }}
                    title="2. Catálogo e Inventario"
                    className={`w-full p-3 rounded-xl text-xs font-bold transition-all flex items-center border cursor-pointer relative ${
                      isSidebarCollapsed ? 'justify-center' : 'justify-between'
                    } ${
                      activeModule === 'inventario'
                        ? 'bg-indigo-600 border-indigo-500 text-white shadow-md'
                        : 'bg-slate-900/80 border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center space-x-2.5 truncate">
                      <Package className="w-4 h-4 text-indigo-400 shrink-0" />
                      {!isSidebarCollapsed && <span className="truncate">2. Catálogo e Inventario</span>}
                    </span>
                    {productosStockBajoCount > 0 && (
                      isSidebarCollapsed ? (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-slate-950" />
                      ) : (
                        <span className="bg-red-500 text-white font-mono text-[10px] px-2 py-0.5 rounded-full font-black ml-1 shrink-0">
                          {productosStockBajoCount}!
                        </span>
                      )
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveModule('reportes');
                      onAddLog('info', '📂 [MENÚ PRINCIPAL]: Cambio a Módulo de Reportes y Estadísticas.');
                    }}
                    title="3. Reportes & Corte de Caja"
                    className={`w-full p-3 rounded-xl text-xs font-bold transition-all flex items-center border cursor-pointer ${
                      isSidebarCollapsed ? 'justify-center' : 'justify-between'
                    } ${
                      activeModule === 'reportes'
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                        : 'bg-slate-900/80 border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center space-x-2.5 truncate">
                      <BarChart3 className="w-4 h-4 text-emerald-400 shrink-0" />
                      {!isSidebarCollapsed && <span className="truncate">3. Reportes & Corte</span>}
                    </span>
                    {!isSidebarCollapsed && (
                      <span className="bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 font-mono text-[10px] px-2 py-0.5 rounded-full font-bold ml-1 shrink-0">
                        ${totalVentasMonto.toFixed(0)}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveModule('sincronizacion');
                      onAddLog('info', '📂 [MENÚ PRINCIPAL]: Cambio a Módulo de Sincronización Offline.');
                    }}
                    title="4. Sincronización Nube / Local"
                    className={`w-full p-3 rounded-xl text-xs font-bold transition-all flex items-center border cursor-pointer relative ${
                      isSidebarCollapsed ? 'justify-center' : 'justify-between'
                    } ${
                      activeModule === 'sincronizacion'
                        ? 'bg-amber-600 border-amber-500 text-white shadow-md'
                        : 'bg-slate-900/80 border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center space-x-2.5 truncate">
                      <CloudUpload className="w-4 h-4 text-amber-400 shrink-0" />
                      {!isSidebarCollapsed && <span className="truncate">4. Sincronización</span>}
                    </span>
                    {pendingOfflineSales.length > 0 && (
                      isSidebarCollapsed ? (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full ring-2 ring-slate-950 animate-pulse" />
                      ) : (
                        <span className="bg-amber-400 text-slate-950 font-mono text-[10px] px-2 py-0.5 rounded-full font-black ml-1 animate-pulse shrink-0">
                          {pendingOfflineSales.length}
                        </span>
                      )
                    )}
                  </button>
                </div>
              </div>

              {/* Sección 2: Opciones y Herramientas */}
              <div className="w-full">
                {!isSidebarCollapsed && (
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2 px-1">
                    Opciones y Herramientas
                  </p>
                )}
                <div className="space-y-1.5 w-full">
                  <button
                    type="button"
                    onClick={handleOpenCorteModal}
                    className={`w-full p-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 text-xs font-bold transition-all flex items-center cursor-pointer ${
                      isSidebarCollapsed ? 'justify-center' : 'space-x-2.5'
                    }`}
                    title="Realizar Arqueo y Corte de Caja en Turno"
                  >
                    <Banknote className="w-4 h-4 text-emerald-400 shrink-0" />
                    {!isSidebarCollapsed && <span className="truncate">Corte de Caja</span>}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenSucursalModal}
                    className={`w-full p-2.5 rounded-xl bg-blue-600/10 hover:bg-blue-600/20 text-blue-300 border border-blue-500/20 text-xs font-bold transition-all flex items-center cursor-pointer ${
                      isSidebarCollapsed ? 'justify-center' : 'space-x-2.5'
                    }`}
                    title={`Cambiar Sucursal o Firmar Operador: ${activeSucursal?.nombreCorto || 'CDMX'}`}
                  >
                    <Building2 className="w-4 h-4 text-blue-400 shrink-0" />
                    {!isSidebarCollapsed && <span className="truncate">Sucursal: {activeSucursal?.nombreCorto || 'CDMX'}</span>}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShortcutsModalOpen(true);
                      onAddLog('info', '⌨️ [MENÚ PRINCIPAL]: Abriendo guía interactiva de atajos de teclado.');
                    }}
                    className={`w-full p-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 text-xs font-bold transition-all flex items-center cursor-pointer ${
                      isSidebarCollapsed ? 'justify-center' : 'space-x-2.5'
                    }`}
                    title="Ver todos los atajos de teclado globales [Ctrl+K / F1]"
                  >
                    <Keyboard className="w-4 h-4 text-amber-400 shrink-0" />
                    {!isSidebarCollapsed && <span className="truncate">Atajos (Ctrl+K)</span>}
                  </button>
                </div>
              </div>
            </div>

            {/* Sección 3: Estado de Red y Conexión al final del Panel Izquierdo */}
            <div className={`mt-6 pt-4 border-t border-slate-800/80 w-full ${isSidebarCollapsed ? 'flex flex-col items-center' : ''}`}>
              {!isSidebarCollapsed ? (
                <>
                  <div className="flex items-center justify-between text-[11px] mb-2">
                    <span className="text-slate-400 font-medium">Modo de Conexión</span>
                    <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                  </div>
                  <div className="flex items-center space-x-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        if (isOnline) {
                          setIsOnline(false);
                          onAddLog('info', '🔌 [CAMBIO DE MODO]: Conexión cambiada a OFFLINE. Transacciones almacenadas localmente en Base Local.');
                        }
                      }}
                      className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1 cursor-pointer ${
                        !isOnline
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <WifiOff className="w-3 h-3" />
                      <span>Offline</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!isOnline) {
                          setIsOnline(true);
                          onAddLog('info', '🌐 [CAMBIO DE MODO]: Conexión cambiada a ONLINE. Sincronización en tiempo real con la Nube.');
                        }
                      }}
                      className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1 cursor-pointer ${
                        isOnline
                          ? 'bg-purple-600 text-white shadow-2xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Wifi className="w-3 h-3" />
                      <span>Online</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono mt-2 text-center truncate">
                    SQLite3 DB: {activeSucursal?.dbLocal || 'industrias_vermar.db'}
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsOnline(!isOnline);
                    onAddLog(
                      'info',
                      isOnline
                        ? '🔌 [CAMBIO DE MODO]: Conexión cambiada a OFFLINE.'
                        : '🌐 [CAMBIO DE MODO]: Conexión cambiada a ONLINE.'
                    );
                  }}
                  className={`p-2.5 rounded-xl border transition-all flex items-center justify-center cursor-pointer ${
                    isOnline
                      ? 'bg-purple-600/20 border-purple-500/40 text-purple-300 hover:bg-purple-600/30'
                      : 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30'
                  }`}
                  title={isOnline ? 'Conectado Online (clic para cambiar a Offline)' : 'Modo Offline (clic para cambiar a Online)'}
                >
                  {isOnline ? <Wifi className="w-4 h-4 text-emerald-400" /> : <WifiOff className="w-4 h-4 text-amber-400" />}
                </button>
              )}
            </div>
          </aside>

          {/* RIGHT CONTENT AREA (MÓDULO ACTIVO) */}
          <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50/70 dark:bg-slate-900">



        {/* =================================================================== */}
        {/* MODULE 1: VENTAS Y MOSTRADOR                                       */}
        {/* =================================================================== */}
        {activeModule === 'ventas' && (
          <div className="p-5 bg-slate-50/70 grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
            
            {/* COLUMNA IZQUIERDA: CATÁLOGO Y BÚSQUEDA PREDICTIVA (7 cols) */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-3 border-b border-slate-100 pb-2 flex justify-between items-center flex-wrap gap-2">
                <span className="flex items-center text-blue-700">
                  <Store className="w-4 h-4 mr-1.5 text-blue-600" />
                  Catálogo de Productos de Mostrador
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={handleManualCatalogSync}
                    disabled={isSyncingCatalog}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 shadow-2xs cursor-pointer ${
                      isSyncingCatalog
                        ? 'bg-amber-500 text-slate-950 opacity-90 cursor-not-allowed ring-2 ring-amber-300'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
                    }`}
                    title="Sincronizar inventario y precios desde SAP Business One"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCatalog ? 'animate-spin' : ''}`} />
                    <span>{isSyncingCatalog ? 'SINCRO EN PROCESO...' : 'Sincronizar Inventario'}</span>
                  </button>
                  <span className="text-[11px] text-slate-500 font-normal hidden sm:inline">
                    Doble clic en fila para capturar cantidad
                  </span>
                </div>
              </div>

              {/* Acceso Rápido & Filtros por Categoría */}
              <div className="mb-3 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickAccess('Parche Camión Frío R-22')}
                    className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200/80 rounded-lg text-xs font-medium shadow-2xs transition-all active:scale-95 flex items-center cursor-pointer"
                  >
                    🚚 Parche Camión R-22
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAccess('Parche Rápido Tipo Taco (Auto)')}
                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 rounded-lg text-xs font-medium shadow-2xs transition-all active:scale-95 flex items-center cursor-pointer"
                  >
                    🚗 Parche Rápido Taco
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAccess('Cemento Químico p/Parches 250ml')}
                    className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 rounded-lg text-xs font-medium shadow-2xs transition-all active:scale-95 flex items-center cursor-pointer"
                  >
                    🧪 Cemento Químico
                  </button>
                </div>

                {/* Category Chips for Predictive Filtering */}
                <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-xs">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Filtro:</span>
                  {['Todas', 'Parches', 'Cámaras', 'Químicos', 'Herramientas', 'Bajo Stock'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setPosCategoryFilter(cat);
                        onAddLog('info', `🔍 [FILTRO DE CATÁLOGO]: Categoria activa: "${cat}"`);
                      }}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer shrink-0 flex items-center space-x-1 ${
                        posCategoryFilter === cat
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {cat === 'Bajo Stock' && <AlertTriangle className="w-3 h-3 text-red-500 mr-0.5 inline" />}
                      <span>{cat}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Predictive Search Bar with Autocomplete Dropdown */}
              <div className="mb-3 relative" ref={predictiveContainerRef}>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchTerm}
                    onFocus={() => {
                      if (searchTerm.trim().length >= 1 && filteredProducts.length > 0) {
                        setShowPredictiveDropdown(true);
                      }
                    }}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyDown={(e) => {
                      if (showPredictiveDropdown && filteredProducts.length > 0) {
                        const maxItems = Math.min(filteredProducts.length, 6);
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setHighlightedIndex((prev) => (prev < maxItems - 1 ? prev + 1 : 0));
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : maxItems - 1));
                        } else if (e.key === 'Enter' && highlightedIndex >= 0 && highlightedIndex < maxItems) {
                          e.preventDefault();
                          const prod = filteredProducts[highlightedIndex];
                          setShowPredictiveDropdown(false);
                          setSearchTerm('');
                          handleProductDoubleClick(prod);
                          onAddLog('info', `🎯 [BÚSQUEDA PREDICTIVA]: Abierta captura de cantidad para "${prod.nombre}".`);
                        } else if (e.key === 'Escape') {
                          setShowPredictiveDropdown(false);
                        }
                      }
                    }}
                    placeholder="Escribe para búsqueda predictiva en tiempo real... [Ctrl+F]"
                    className="w-full pl-9 pr-24 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all shadow-2xs"
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center space-x-1.5">
                    {searchTerm ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTerm('');
                          setShowPredictiveDropdown(false);
                        }}
                        className="text-xs bg-slate-200 hover:bg-slate-300 text-slate-600 rounded-full w-5 h-5 flex items-center justify-center font-bold cursor-pointer"
                        title="Limpiar búsqueda"
                      >
                        ×
                      </button>
                    ) : (
                      <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-bold bg-slate-200/80 text-slate-500 rounded border border-slate-300">
                        Ctrl+F
                      </kbd>
                    )}
                  </div>
                </div>

                {/* Predictive Autocomplete Dropdown Popover */}
                {showPredictiveDropdown && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl z-40 overflow-hidden animate-in fade-in zoom-in-98 duration-100 text-slate-900">
                    <div className="bg-slate-900 px-3 py-2 flex items-center justify-between text-white text-[11px] font-bold">
                      <span className="flex items-center space-x-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                        <span>SUGERENCIAS PREDICTIVAS EN TIEMPO REAL</span>
                      </span>
                      <span className="bg-blue-600 px-2 py-0.5 rounded text-[10px] font-mono">
                        {filteredProducts.length} coincidencias
                      </span>
                    </div>

                    <div className="max-h-[280px] overflow-y-auto divide-y divide-slate-100">
                      {filteredProducts.slice(0, 6).map((p, idx) => {
                        const isHighlighted = highlightedIndex === idx;
                        const isLowStock = p.stock <= p.stock_minimo;

                        return (
                          <div
                            key={p.codigo}
                            onClick={() => {
                              setShowPredictiveDropdown(false);
                              setSearchTerm('');
                              handleProductDoubleClick(p);
                            }}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            className={`p-2.5 cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                              isHighlighted
                                ? 'bg-blue-50/90 border-l-4 border-l-blue-600'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center space-x-2">
                                <span className="font-mono font-bold text-xs bg-slate-100 text-blue-700 px-1.5 py-0.5 rounded border border-slate-200">
                                  {renderHighlightedText(p.codigo, searchTerm)}
                                </span>
                                <span className="font-bold text-xs text-slate-900 truncate">
                                  {renderHighlightedText(p.nombre, searchTerm)}
                                </span>
                                <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">
                                  {p.categoria}
                                </span>
                              </div>
                              <div className="flex items-center space-x-3 mt-1 text-[11px] text-slate-500">
                                <span className="font-mono font-bold text-emerald-700">
                                  ${p.precio.toFixed(2)} c/u
                                </span>
                                <span>•</span>
                                <span className={`font-mono font-bold ${isLowStock ? 'text-red-600' : 'text-slate-600'}`}>
                                  Stock: {p.stock} {isLowStock && '(Bajo Stock)'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center space-x-1 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShowPredictiveDropdown(false);
                                  setSearchTerm('');
                                  handleProductDoubleClick(p);
                                }}
                                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center space-x-1 cursor-pointer"
                                title="Capturar cantidad personalizada"
                              >
                                <span>Capturar Qty</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddToCart(p, 1);
                                  setShowPredictiveDropdown(false);
                                  setSearchTerm('');
                                }}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center space-x-0.5 cursor-pointer"
                                title="Agregar 1 unidad rápido"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>1</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500 flex items-center justify-between border-t border-slate-100">
                      <span>💡 Navega con <kbd className="font-mono bg-white px-1 border rounded">↑</kbd> <kbd className="font-mono bg-white px-1 border rounded">↓</kbd> y presiona <kbd className="font-mono bg-white px-1 border rounded">Enter</kbd> para capturar</span>
                      <span className="font-mono text-slate-400">Esc para cerrar</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Selected Product Card & Fast Quantity Picker */}
              {selectedProduct && (
                <div className="mb-3 bg-blue-50/80 border border-blue-200/90 rounded-xl p-3 shadow-xs animate-in fade-in duration-200">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <span className="bg-blue-600 text-white font-mono text-[11px] px-2 py-0.5 rounded font-bold">
                          {selectedProduct.codigo}
                        </span>
                        <span className="text-sm font-bold text-slate-900 truncate max-w-[240px]">
                          {selectedProduct.nombre}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        Precio: <strong className="text-emerald-700 font-mono">${selectedProduct.precio.toFixed(2)}</strong> | Stock disp: <strong className={selectedProduct.stock <= selectedProduct.stock_minimo ? 'text-red-600 font-bold' : 'text-slate-800'}>{selectedProduct.stock} pzas</strong>
                      </div>
                    </div>

                    {/* Quantity Selector */}
                    <div className="flex items-center space-x-2 bg-white p-1.5 rounded-xl border border-blue-200">
                      <button
                        type="button"
                        onClick={() => setSelectedQty(Math.max(1, selectedQty - 1))}
                        className="w-7 h-7 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-sm flex items-center justify-center cursor-pointer active:scale-95"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={selectedProduct.stock}
                        value={selectedQty}
                        onChange={(e) => setSelectedQty(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-12 text-center font-mono font-bold text-sm text-emerald-700 bg-slate-50 border border-slate-200 rounded py-0.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedQty(selectedQty + 1)}
                        className="w-7 h-7 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-sm flex items-center justify-center cursor-pointer active:scale-95"
                      >
                        +
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAddToCart(selectedProduct, selectedQty)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-xs transition-all active:scale-95 flex items-center cursor-pointer ml-1"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Agregar (${(selectedProduct.precio * selectedQty).toFixed(2)})
                      </button>
                    </div>
                  </div>

                  {/* Preset Pills */}
                  <div className="flex items-center space-x-1.5 mt-2.5 pt-2 border-t border-blue-200/60 text-xs">
                    <span className="text-slate-500 text-[11px] font-medium">Preset:</span>
                    {[1, 5, 10, 12, 24, 50].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => {
                          setSelectedQty(num);
                          handleAddToCart(selectedProduct, num);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-600 hover:text-white text-blue-700 border border-blue-200 rounded font-mono text-[11px] font-bold cursor-pointer transition-colors shadow-2xs"
                      >
                        +{num}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Product Treeview Table with Real-time Predictive Highlights */}
              <div className="flex-1 border border-slate-200 rounded-xl overflow-hidden flex flex-col bg-white shadow-2xs">
                {/* Real-time Status Bar */}
                <div className="flex items-center justify-between px-3 py-1.5 bg-slate-100 text-slate-600 text-[11px] font-medium border-b border-slate-200">
                  <span className="flex items-center space-x-1.5 truncate">
                    <Search className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Filtro: <strong className="text-slate-800">{posCategoryFilter}</strong></span>
                    {searchTerm && (
                      <span className="truncate"> • Búsqueda: "<strong className="text-blue-700">{searchTerm}</strong>"</span>
                    )}
                  </span>
                  <span className="font-mono text-slate-500 font-bold shrink-0 ml-2">
                    {filteredProducts.length} / {productos.length}
                  </span>
                </div>

                <div className="overflow-x-auto overflow-y-auto max-h-[260px] flex-1">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 text-slate-700 sticky top-0 font-bold z-10 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2 border-r border-slate-200 text-center w-16">Código</th>
                        <th className="px-3 py-2 border-r border-slate-200">Descripción / Producto</th>
                        <th className="px-3 py-2 border-r border-slate-200 text-center w-24">Categoría</th>
                        <th className="px-3 py-2 border-r border-slate-200 text-right w-24">Precio ($)</th>
                        <th className="px-3 py-2 border-r border-slate-200 text-center w-16">Stock</th>
                        <th className="px-2 py-2 text-center w-20">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProducts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-10 text-slate-400 italic">
                            No se encontraron productos que coincidan con la búsqueda.
                          </td>
                        </tr>
                      ) : (
                        filteredProducts.map((p) => {
                          const isStockLow = p.stock <= p.stock_minimo;
                          const isSelected = selectedProduct?.codigo === p.codigo;

                          return (
                            <tr
                              key={p.codigo}
                              onDoubleClick={() => handleProductDoubleClick(p)}
                              onClick={() => handleProductClick(p)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-blue-50 font-medium'
                                  : isStockLow
                                  ? 'bg-red-50/80 text-red-900 hover:bg-red-100/80'
                                  : 'hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <td className="px-3 py-2 font-mono font-bold text-center border-r border-slate-100 text-blue-600">
                                {renderHighlightedText(p.codigo, searchTerm)}
                              </td>
                              <td className="px-3 py-2 font-medium border-r border-slate-100">
                                <div className="flex items-center justify-between">
                                  <span>{renderHighlightedText(p.nombre, searchTerm)}</span>
                                  {isStockLow && !isSelected && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">
                                      <AlertTriangle className="w-2.5 h-2.5 mr-0.5 text-red-600" />
                                      Bajo
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-center border-r border-slate-100 text-slate-500">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  p.categoria === 'Parches'
                                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                    : p.categoria === 'Cámaras'
                                    ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}>
                                  {p.categoria}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-bold border-r border-slate-100 text-emerald-700">
                                ${p.precio.toFixed(2)}
                              </td>
                              <td className={`px-3 py-2 text-center font-bold font-mono border-r border-slate-100 ${isStockLow ? 'text-red-600' : 'text-slate-800'}`}>
                                {p.stock}
                              </td>
                              <td className="px-2 py-1 text-center">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleProductDoubleClick(p);
                                  }}
                                  className="px-2 py-1 text-[10px] bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-700 border border-blue-200 rounded font-semibold transition-all cursor-pointer"
                                >
                                  Capturar
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-200 flex justify-between items-center font-mono">
                  <span>💡 Clic para seleccionar | Doble clic para capturar cantidad</span>
                  <span>Total: {filteredProducts.length} productos</span>
                </div>
              </div>
            </div>

            {/* COLUMNA DERECHA: CARRITO DE VENTAS (5 cols) */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col shadow-xs justify-between">
              <div className="flex flex-col h-full">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2 mb-3 flex items-center justify-between">
                  <span className="flex items-center text-emerald-700">
                    <ShoppingCart className="w-4 h-4 mr-1.5 text-emerald-600" />
                    Carrito de Ventas
                  </span>
                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold px-2 py-0.5 rounded-full">
                      {calculateTotalPiezas()} pzas
                    </span>
                    {cart.length > 0 && (
                      <button
                        onClick={handleClearCart}
                        className="text-[11px] text-red-600 hover:text-red-700 font-medium hover:underline cursor-pointer flex items-center space-x-1"
                        title="Vaciar nota de venta [Alt+C]"
                      >
                        <span>Vaciar</span>
                        <kbd className="px-1 py-0.2 bg-red-50 text-red-700 text-[9px] font-mono rounded border border-red-200">Alt+C</kbd>
                      </button>
                    )}
                  </div>
                </div>

                {cart.length === 0 ? (
                  <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-8 text-center text-slate-400 my-auto">
                    <ShoppingCart className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                    <p className="text-sm font-bold text-slate-700">Carrito de ventas vacío</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Seleccione productos del catálogo para agregar a la nota de venta.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1 flex-1">
                    {cart.map((item) => (
                      <div
                        key={item.producto.codigo}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs flex flex-col justify-between hover:border-slate-300 transition-colors"
                      >
                        <div className="flex justify-between items-start mb-1">
                          <div>
                            <span className="font-mono text-[10px] font-bold text-blue-600 mr-1.5">
                              [{item.producto.codigo}]
                            </span>
                            <span className="font-bold text-slate-900">{item.producto.nombre}</span>
                          </div>
                          <button
                            onClick={() => handleRemoveCartItem(item.producto.codigo)}
                            className="text-slate-400 hover:text-red-600 p-0.5 transition-colors cursor-pointer"
                            title="Eliminar ítem"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-slate-200/80">
                          <div className="text-[11px] text-slate-500">
                            Precio U.: <span className="font-mono text-slate-800">${item.producto.precio.toFixed(2)}</span>
                          </div>

                          <div className="flex items-center space-x-1.5 bg-white px-1.5 py-0.5 rounded-lg border border-slate-200 shadow-2xs">
                            <button
                              type="button"
                              onClick={() => handleUpdateCartItemQty(item.producto.codigo, -1)}
                              className="w-5 h-5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-bold text-xs flex items-center justify-center cursor-pointer transition-colors"
                              title="Restar 1"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={item.producto.stock}
                              value={item.cantidad}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                handleSetCartItemQty(item.producto.codigo, isNaN(val) ? 0 : val);
                              }}
                              onFocus={(e) => e.target.select()}
                              className="w-12 text-center font-mono font-bold text-xs text-emerald-700 bg-emerald-50/60 border border-slate-200 rounded py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                              title="Editar cantidad directamente"
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdateCartItemQty(item.producto.codigo, 1)}
                              className="w-5 h-5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-bold text-xs flex items-center justify-center cursor-pointer transition-colors"
                              title="Sumar 1"
                            >
                              +
                            </button>
                          </div>

                          <div className="font-mono font-bold text-sm text-emerald-700">
                            ${item.subtotal.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Checkout Summary Box */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="bg-gradient-to-r from-blue-900 via-slate-900 to-blue-900 text-white p-4 rounded-xl border border-blue-800 shadow-sm flex items-center justify-between mb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200 block">
                        TOTAL VENTA MOSTRADOR
                      </span>
                      <span className="text-xs text-slate-300">
                        {calculateTotalPiezas()} artículos seleccionados
                      </span>
                    </div>
                    <span className="text-2xl font-mono font-black text-emerald-400">
                      ${calculateTotal().toFixed(2)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenPaymentModal}
                    disabled={cart.length === 0 || isProcessingPayment}
                    className={`w-full py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center space-x-2 shadow-sm transition-all ${
                      cart.length > 0 && !isProcessingPayment
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-98 shadow-emerald-200'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isProcessingPayment ? 'PROCESANDO EN COLA SAP...' : 'COBRAR Y EMITIR TICKET'}</span>
                    <kbd className="px-1.5 py-0.5 bg-emerald-700 text-emerald-100 font-mono text-[10px] rounded border border-emerald-500 font-extrabold">
                      F2 / Ctrl+↵
                    </kbd>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* MODULE 2: CONTROL DE INVENTARIOS                                    */}
        {/* =================================================================== */}
        {activeModule === 'inventario' && (
          <div className="p-5 bg-slate-50/70 flex-1 flex flex-col space-y-4">
            
            {/* INVENTORY METRICS HEADER */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white border border-slate-200 p-3.5 rounded-2xl shadow-xs">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Total Productos
                </span>
                <span className="text-xl font-black font-mono text-blue-600 mt-1 block">
                  {productos.length} items
                </span>
              </div>
              <div className="bg-white border border-slate-200 p-3.5 rounded-2xl shadow-xs">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Unidades Totales
                </span>
                <span className="text-xl font-black font-mono text-emerald-600 mt-1 block">
                  {totalUnidadesInventario} pzas
                </span>
              </div>
              <div className="bg-white border border-slate-200 p-3.5 rounded-2xl shadow-xs">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Valoración de Almacén
                </span>
                <span className="text-xl font-black font-mono text-purple-600 mt-1 block">
                  ${valorTotalInventario.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className={`border p-3.5 rounded-2xl shadow-xs ${
                productosStockBajoCount > 0
                  ? 'bg-red-50 border-red-200'
                  : 'bg-white border-slate-200'
              }`}>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block flex items-center justify-between">
                  <span>Stock bajo / Crítico</span>
                  {productosStockBajoCount > 0 && <AlertCircle className="w-4 h-4 text-red-600" />}
                </span>
                <span className={`text-xl font-black font-mono mt-1 block ${
                  productosStockBajoCount > 0 ? 'text-red-600' : 'text-slate-800'
                }`}>
                  {productosStockBajoCount} productos
                </span>
              </div>
            </div>

            {/* INVENTORY CONTROLS BAR */}
            <div className="bg-white p-3.5 border border-slate-200 rounded-2xl shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filtrar por nombre o código..."
                    value={invSearchTerm}
                    onChange={(e) => setInvSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                  />
                </div>

                <select
                  value={invCategoryFilter}
                  onChange={(e) => setInvCategoryFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="Todas">Todas las Categorías</option>
                  <option value="Parches">Parches</option>
                  <option value="Cámaras">Cámaras</option>
                  <option value="Insumos">Insumos</option>
                </select>

                <button
                  type="button"
                  onClick={() => setOnlyLowStock(!onlyLowStock)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors flex items-center space-x-1.5 cursor-pointer ${
                    onlyLowStock
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Solo Stock Crítico</span>
                </button>

                <button
                  type="button"
                  onClick={runReorderPointScan}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900 text-amber-800 dark:text-amber-200 transition-colors flex items-center space-x-1.5 cursor-pointer"
                  title="Escanear inventario y notificar productos en punto de reorden a la Consola"
                >
                  <BellRing className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Evaluar Puntos de Reorden</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{showAddForm ? 'Ocultar Formulario' : '➕ Registrar Producto'}</span>
              </button>
            </div>

            {/* ADD PRODUCT FORM */}
            {showAddForm && (
              <form
                onSubmit={handleAddNewProduct}
                className="bg-white border border-indigo-200 p-4 rounded-2xl shadow-md animate-in fade-in duration-200"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-800 mb-3 pb-2 border-b border-slate-100 flex items-center justify-between">
                  <span>Registrar Nuevo Producto en Base de Datos SQLite</span>
                  <span className="text-[10px] text-slate-400 font-mono">INSERT INTO productos...</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Código</label>
                    <input
                      type="text"
                      placeholder="Ej. P003"
                      value={newCodigo}
                      onChange={(e) => setNewCodigo(e.target.value)}
                      required
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 uppercase"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nombre / Descripción</label>
                    <input
                      type="text"
                      placeholder="Ej. Parche Radial R-30"
                      value={newNombre}
                      onChange={(e) => setNewNombre(e.target.value)}
                      required
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Categoría</label>
                    <select
                      value={newCategoria}
                      onChange={(e) => setNewCategoria(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-medium cursor-pointer"
                    >
                      <option value="Parches">Parches</option>
                      <option value="Cámaras">Cámaras</option>
                      <option value="Insumos">Insumos</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Precio ($ MXN)</label>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="Ej. 85.00"
                      value={newPrecio}
                      onChange={(e) => setNewPrecio(e.target.value)}
                      required
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Stock Inicial</label>
                    <input
                      type="number"
                      placeholder="Ej. 30"
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      required
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900"
                    />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer flex items-center space-x-1"
                  >
                    <Check className="w-3.5 h-3.5 mr-1" />
                    <span>Guardar Producto</span>
                  </button>
                </div>
              </form>
            )}

            {/* INVENTORY TABLE */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex-1 shadow-xs flex flex-col">
              <div className="overflow-x-auto overflow-y-auto max-h-[340px] flex-1">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0 font-bold z-10 border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5 border-r border-slate-200 text-center w-20">Código</th>
                      <th className="px-3.5 py-2.5 border-r border-slate-200">Descripción del Producto</th>
                      <th className="px-3.5 py-2.5 border-r border-slate-200 text-center w-28">Categoría</th>
                      <th className="px-3.5 py-2.5 border-r border-slate-200 text-right w-24">Precio ($)</th>
                      <th className="px-3.5 py-2.5 border-r border-slate-200 text-center w-20">Existencia</th>
                      <th className="px-3.5 py-2.5 border-r border-slate-200 text-center w-28">Estado</th>
                      <th className="px-3.5 py-2.5 text-center w-40">Ajustar Existencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {getFilteredInventory().length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-10 text-slate-400 italic">
                          No se encontraron productos en el inventario.
                        </td>
                      </tr>
                    ) : (
                      getFilteredInventory().map((p) => {
                        const isLow = p.stock <= p.stock_minimo;
                        return (
                          <tr key={p.codigo} className={isLow ? 'bg-red-50/70 hover:bg-red-100/70' : 'hover:bg-slate-50'}>
                            <td className="px-3.5 py-2.5 font-mono font-bold text-center border-r border-slate-100 text-indigo-600">
                              {p.codigo}
                            </td>
                            <td className="px-3.5 py-2.5 border-r border-slate-100 text-slate-900 font-semibold">
                              {p.nombre}
                            </td>
                            <td className="px-3.5 py-2.5 text-center border-r border-slate-100 text-slate-500">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-slate-100 border border-slate-200 font-bold text-slate-700">
                                {p.categoria}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono font-bold border-r border-slate-100 text-emerald-700">
                              ${p.precio.toFixed(2)}
                            </td>
                            <td className={`px-3.5 py-2.5 text-center font-mono font-black text-sm border-r border-slate-100 ${
                              isLow ? 'text-red-600' : 'text-emerald-700'
                            }`}>
                              {p.stock}
                            </td>
                            <td className="px-3.5 py-2.5 text-center border-r border-slate-100">
                              {isLow ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">
                                  <AlertTriangle className="w-2.5 h-2.5 mr-1 text-red-600" />
                                  Bajo ({p.stock_minimo})
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <CheckCircle2 className="w-2.5 h-2.5 mr-1 text-emerald-600" />
                                  Óptimo
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              <div className="flex items-center justify-center space-x-1">
                                <button
                                  type="button"
                                  onClick={() => handleAdjustStock(p.codigo, -5)}
                                  className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono font-bold text-[10px] rounded border border-slate-200 cursor-pointer"
                                  title="Restar 5"
                                >
                                  -5
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustStock(p.codigo, 10)}
                                  className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-mono font-bold text-[10px] rounded border border-blue-200 cursor-pointer"
                                  title="Sumar 10"
                                >
                                  +10
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustStock(p.codigo, 50)}
                                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-mono font-bold text-[10px] rounded border border-emerald-200 cursor-pointer"
                                  title="Sumar 50"
                                >
                                  +50
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* MODULE 3: REPORTES, ESTADÍSTICAS Y CORTE DE CAJA                    */}
        {/* =================================================================== */}
        {activeModule === 'reportes' && (
          <div className="p-5 bg-slate-50/70 flex-1 flex flex-col space-y-5">
            
            {/* SUB-MODULE NAVIGATION STRIP */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 p-2 rounded-2xl shadow-2xs">
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setReportesSubTab('corte')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
                    reportesSubTab === 'corte'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Calculator className="w-4 h-4 text-emerald-400" />
                  <span>1. Arqueo y Cortes de Caja</span>
                  {corteHistorial.length > 0 && (
                    <span className="bg-emerald-500/20 text-emerald-700 font-mono text-[10px] px-2 py-0.5 rounded-full font-black ml-1">
                      {corteHistorial.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setReportesSubTab('ventas')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
                    reportesSubTab === 'ventas'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 text-blue-400" />
                  <span>2. Venta Diaria & Histórico Folios</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleOpenCorteModal}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center space-x-2 cursor-pointer active:scale-95"
              >
                <Coins className="w-4 h-4" />
                <span>+ Realizar Corte de Caja Ahora</span>
              </button>
            </div>

            {/* SUB-TAB 1: CORTE DE CAJA Y ARQUEO */}
            {reportesSubTab === 'corte' && (
              <div className="space-y-5">
                
                {/* LIVE SHIFT MONITOR BANNER */}
                <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-700 p-5 rounded-2xl text-white shadow-md">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-700/80">
                    <div>
                      <div className="flex items-center space-x-2">
                        <Coins className="w-5 h-5 text-emerald-400" />
                        <h3 className="text-base font-black text-white">
                          Monitor de Caja Activa & Arqueo en Tiempo Real
                        </h3>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 font-medium">
                        Cajero actual: <strong className="text-amber-300">{cajeroNombre}</strong> | Fondo inicial registrado: <strong className="text-emerald-400 font-mono">${fondoInicial.toFixed(2)} MXN</strong>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenCorteModal}
                      className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black rounded-xl shadow-md transition-all flex items-center justify-center space-x-2 cursor-pointer shrink-0"
                    >
                      <Receipt className="w-4 h-4 text-slate-950" />
                      <span>PROCESAR CORTE DE CAJA DE TURNO</span>
                    </button>
                  </div>

                  {/* SHIFT METRICS CARDS */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-4">
                    <div className="bg-slate-800/80 border border-slate-700 p-3.5 rounded-xl">
                      <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">Fondo Inicial</span>
                      <span className="text-lg font-black font-mono text-slate-200 mt-1 block">${fondoInicial.toFixed(2)}</span>
                    </div>

                    <div className="bg-slate-800/80 border border-slate-700 p-3.5 rounded-xl">
                      <span className="text-[11px] text-emerald-400 font-bold uppercase tracking-wider block">Ventas en Efectivo</span>
                      <span className="text-lg font-black font-mono text-emerald-400 mt-1 block">${shiftVentasEfectivo.toFixed(2)}</span>
                    </div>

                    <div className="bg-slate-800/80 border border-slate-700 p-3.5 rounded-xl">
                      <span className="text-[11px] text-blue-400 font-bold uppercase tracking-wider block">Ventas Tarjeta/Otros</span>
                      <span className="text-lg font-black font-mono text-blue-400 mt-1 block">${(shiftVentasTarjeta + shiftVentasTransferencia).toFixed(2)}</span>
                    </div>

                    <div className="bg-slate-800/80 border border-slate-700 p-3.5 rounded-xl">
                      <span className="text-[11px] text-amber-400 font-bold uppercase tracking-wider block">Total Ventas Turno</span>
                      <span className="text-lg font-black font-mono text-amber-300 mt-1 block">${shiftTotalVentas.toFixed(2)}</span>
                    </div>

                    <div className="bg-emerald-950/60 border border-emerald-500/40 p-3.5 rounded-xl col-span-2 sm:col-span-1">
                      <span className="text-[11px] text-emerald-300 font-black uppercase tracking-wider block">Efectivo Esperado</span>
                      <span className="text-xl font-black font-mono text-emerald-300 mt-1 block">${shiftEfectivoEsperado.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* CORTE DE CAJA HISTORIAL TABLE */}
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center">
                      <Receipt className="w-4 h-4 mr-2 text-indigo-600" />
                      Historial de Cortes de Caja Registrados (SQLite DB)
                    </h3>
                    <span className="text-xs font-mono text-slate-500">
                      Cortes efectuados: {corteHistorial.length}
                    </span>
                  </div>

                  <div className="overflow-x-auto overflow-y-auto max-h-[340px]">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 text-slate-700 sticky top-0 font-bold z-10 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center">Folio Corte</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center">Fecha / Hora</th>
                          <th className="px-3 py-2.5 border-r border-slate-200">Cajero</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-right">Vtas. Efectivo</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-right">Ef. Esperado</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-right">Ef. Contado</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-right">Diferencia</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center">Reajustes</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center">Estado</th>
                          <th className="px-3 py-2.5 text-center">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {corteHistorial.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="text-center py-8 text-slate-400 font-medium">
                              No hay cortes de caja registrados en esta sesión.
                            </td>
                          </tr>
                        ) : (
                          corteHistorial.map((c) => (
                            <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                              <td className="px-3 py-2.5 font-mono font-bold text-center border-r border-slate-100 text-blue-700">
                                {c.folioCorte}
                              </td>
                              <td className="px-3 py-2.5 text-center border-r border-slate-100 text-slate-600 font-mono">
                                {c.fecha} <span className="text-slate-400">{c.hora}</span>
                              </td>
                              <td className="px-3 py-2.5 border-r border-slate-100 text-slate-800 font-semibold truncate max-w-[140px]">
                                {c.cajero}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold border-r border-slate-100 text-slate-800">
                                ${c.ventasEfectivo.toFixed(2)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold border-r border-slate-100 text-slate-700">
                                ${c.efectivoEsperadoEnCaja.toFixed(2)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold border-r border-slate-100 text-emerald-700">
                                ${c.efectivoContado.toFixed(2)}
                              </td>
                              <td className={`px-3 py-2.5 text-right font-mono font-bold border-r border-slate-100 ${
                                c.diferencia === 0
                                  ? 'text-slate-600'
                                  : c.diferencia > 0
                                  ? 'text-blue-700'
                                  : 'text-red-600'
                              }`}>
                                {c.diferencia > 0 ? `+` : ''}${c.diferencia.toFixed(2)}
                              </td>
                              <td className="px-3 py-2.5 text-center border-r border-slate-100 font-mono">
                                {c.numeroAjustes && c.numeroAjustes > 0 ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                                    {c.numeroAjustes} {c.numeroAjustes === 1 ? 'ajuste' : 'ajustes'}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 text-[10px]">0</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-center border-r border-slate-100">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                  c.estado === 'Cuadrado'
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : c.estado === 'Sobrante'
                                    ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                    : 'bg-red-100 text-red-800 border border-red-300'
                                }`}>
                                  {c.estado}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCorteDetail(c);
                                    setCorteDetailModalOpen(true);
                                  }}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer transition-all"
                                >
                                  Ver Ticket
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* SUB-TAB 2: VENTAS E HISTÓRICO GENERAL */}
            {reportesSubTab === 'ventas' && (
              <div className="space-y-5">
                {/* EXECUTIVE METRICS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs">
                    <span className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                      <span>Ventas Totales ($)</span>
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                    </span>
                    <span className="text-2xl font-black font-mono text-emerald-700 mt-2 block">
                      ${totalVentasMonto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs">
                    <span className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                      <span>Piezas Vendidas</span>
                      <Package className="w-4 h-4 text-blue-600" />
                    </span>
                    <span className="text-2xl font-black font-mono text-blue-600 mt-2 block">
                      {totalPiezasVendidas} pzas
                    </span>
                  </div>

                  <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs">
                    <span className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                      <span>Ticket Promedio</span>
                      <TrendingUp className="w-4 h-4 text-purple-600" />
                    </span>
                    <span className="text-2xl font-black font-mono text-purple-600 mt-2 block">
                      ${ticketPromedio.toFixed(2)}
                    </span>
                  </div>

                  <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs">
                    <span className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                      <span>Folios Emitidos</span>
                      <FileText className="w-4 h-4 text-amber-600" />
                    </span>
                    <span className="text-2xl font-black font-mono text-amber-600 mt-2 block">
                      {salesHistory.length} notas
                    </span>
                  </div>
                </div>

                {/* CATEGORY BREAKDOWN BARS */}
                <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-3 flex items-center">
                    <PieChart className="w-4 h-4 mr-2 text-indigo-600" />
                    Desglose de Ingresos por Categoría de Producto
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {['Parches', 'Cámaras', 'Insumos'].map((cat) => {
                      const rev = getCategoryRevenue(cat);
                      const pct = totalVentasMonto > 0 ? (rev / totalVentasMonto) * 100 : 0;
                      return (
                        <div key={cat} className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <div className="flex justify-between items-center text-xs mb-1.5">
                            <span className="font-bold text-slate-800">{cat}</span>
                            <span className="font-mono font-bold text-emerald-700">${rev.toFixed(2)}</span>
                          </div>
                          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                cat === 'Parches'
                                  ? 'bg-blue-600'
                                  : cat === 'Cámaras'
                                  ? 'bg-purple-600'
                                  : 'bg-amber-500'
                              }`}
                              style={{ width: `${Math.max(5, pct)}%` }}
                            ></div>
                          </div>
                          <span className="text-[10px] text-slate-500 mt-1 block text-right font-mono">
                            {pct.toFixed(1)}% del total
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* SALES HISTORY TABLE */}
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex-1 shadow-xs flex flex-col">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center">
                      <FileText className="w-4 h-4 mr-2 text-blue-600" />
                      Histórico de Folios y Venta Diaria (SQLite DB)
                    </h3>
                    <span className="text-xs font-mono text-slate-500">
                      Total Folios: {salesHistory.length}
                    </span>
                  </div>

                  <div className="overflow-x-auto overflow-y-auto max-h-[280px] flex-1">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 text-slate-700 sticky top-0 font-bold z-10 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center w-20">Folio</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center w-24">Fecha</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center w-20">Hora</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center w-20">Piezas</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-center w-28">Forma Pago</th>
                          <th className="px-3 py-2.5 border-r border-slate-200 text-right w-24">Total ($)</th>
                          <th className="px-3 py-2.5 text-center w-24">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {salesHistory.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-3 py-2.5 font-mono font-bold text-center border-r border-slate-100 text-blue-600">
                              {s.folio}
                            </td>
                            <td className="px-3 py-2.5 text-center border-r border-slate-100 text-slate-700 font-mono">
                              {s.fecha}
                            </td>
                            <td className="px-3 py-2.5 text-center border-r border-slate-100 text-slate-500 font-mono">
                              {s.hora}
                            </td>
                            <td className="px-3 py-2.5 text-center border-r border-slate-100 text-slate-800 font-mono">
                              {s.piezas} pzas
                            </td>
                            <td className="px-3 py-2.5 text-center border-r border-slate-100">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                {s.formaPago || 'Efectivo'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold border-r border-slate-100 text-emerald-700 text-sm">
                              ${s.total.toFixed(2)}
                            </td>
                            <td className="px-4 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => setSelectedTicketDetail(s)}
                                className="px-2.5 py-1 bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold cursor-pointer transition-all"
                              >
                                Ver Ticket
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

          </div>
        )}

        {/* =================================================================== */}
        {/* MODULE 4: SINCRONIZACIÓN OFFLINE                                    */}
        {/* =================================================================== */}
        {activeModule === 'sincronizacion' && (
          <div className="p-5 bg-slate-50/70 dark:bg-slate-950/70 flex-1 flex flex-col space-y-5">
            
            {/* SUCCESS NOTIFICATION TOAST/BANNER */}
            {syncSuccessMessage && (
              <div className="bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 p-4 rounded-2xl flex items-center justify-between shadow-xs">
                <div className="flex items-center space-x-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold">{syncSuccessMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSyncSuccessMessage(null)}
                  className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* HEADER BANNER & STATS */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-xs">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center space-x-2">
                    <CloudUpload className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Gestor de Ventas Offline y Sincronización Nube
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Consulta las ventas capturadas localmente durante el modo Offline y envíalas al servidor Online de forma individual o masiva.
                  </p>
                </div>

                {/* CONNECTION STATUS PILL */}
                <div className="flex items-center space-x-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Modo de Red:</span>
                  {isOnline ? (
                    <span className="bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 text-xs font-extrabold px-2.5 py-0.5 rounded-full flex items-center border border-purple-200 dark:border-purple-800">
                      <Wifi className="w-3 h-3 mr-1 animate-pulse" /> ONLINE
                    </span>
                  ) : (
                    <span className="bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-xs font-extrabold px-2.5 py-0.5 rounded-full flex items-center border border-amber-200 dark:border-amber-800">
                      <WifiOff className="w-3 h-3 mr-1" /> OFFLINE (Base Local)
                    </span>
                  )}
                </div>
              </div>

              {/* METRIC CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                {/* Card 1: Pendientes */}
                <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60 p-4 rounded-xl">
                  <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                    Pendientes de Enviar
                  </p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-2xl font-black font-mono text-amber-700 dark:text-amber-300">
                      {pendingOfflineSales.length} <span className="text-xs font-normal font-sans">notas</span>
                    </span>
                    <span className="text-sm font-mono font-bold text-amber-800 dark:text-amber-200">
                      ${pendingOfflineTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Card 2: Sincronizadas */}
                <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 p-4 rounded-xl">
                  <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                    Sincronizadas a Nube
                  </p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-300">
                      {syncedOfflineSales.length} <span className="text-xs font-normal font-sans">notas</span>
                    </span>
                    <span className="text-sm font-mono font-bold text-emerald-800 dark:text-emerald-200">
                      ${syncedOfflineSales.reduce((acc, s) => acc + s.total, 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Card 3: Seleccionadas */}
                <div className="bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 p-4 rounded-xl">
                  <p className="text-[11px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
                    Selección Actual
                  </p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-2xl font-black font-mono text-blue-700 dark:text-blue-300">
                      {selectedOfflineIds.length} <span className="text-xs font-normal font-sans">seleccionadas</span>
                    </span>
                    <span className="text-sm font-mono font-bold text-blue-800 dark:text-blue-200">
                      ${salesHistory
                        .filter(s => selectedOfflineIds.includes(s.id))
                        .reduce((acc, s) => acc + s.total, 0)
                        .toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* TOOLBAR & SYNC ACTIONS */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-xs">
              
              {/* FILTER TABS */}
              <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setSyncFilter('pending')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    syncFilter === 'pending'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Solo Pendientes ({pendingOfflineSales.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSyncFilter('synced')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    syncFilter === 'synced'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Solo Sincronizadas ({syncedOfflineSales.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSyncFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    syncFilter === 'all'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Todas las Offline ({offlineSales.length})
                </button>
              </div>

              {/* ACTION BUTTONS */}
              <div className="flex items-center space-x-2">
                {/* Sync Selected */}
                <button
                  type="button"
                  disabled={selectedOfflineIds.length === 0 || isSyncing}
                  onClick={() => handleSyncSales(selectedOfflineIds)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
                    selectedOfflineIds.length > 0 && !isSyncing
                      ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Sincronizar Seleccionadas ({selectedOfflineIds.length})</span>
                </button>

                {/* Sync ALL Pending */}
                <button
                  type="button"
                  disabled={pendingOfflineSales.length === 0 || isSyncing}
                  onClick={() => handleSyncSales(pendingOfflineSales.map(s => s.id))}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center space-x-2 cursor-pointer ${
                    pendingOfflineSales.length > 0 && !isSyncing
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs animate-pulse'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {isSyncing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Sincronizando...</span>
                    </>
                  ) : (
                    <>
                      <CloudUpload className="w-4 h-4" />
                      <span>Sincronizar TODAS a Online ({pendingOfflineSales.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* OFFLINE SALES TABLE */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs flex-1 flex flex-col">
              <div className="overflow-x-auto overflow-y-auto max-h-[380px] flex-1">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 sticky top-0 font-bold z-10 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-3 text-center w-12 border-r border-slate-200 dark:border-slate-700">
                        <input
                          type="checkbox"
                          checked={
                            getDisplayedOfflineSales().length > 0 &&
                            getDisplayedOfflineSales().every(s => selectedOfflineIds.includes(s.id))
                          }
                          onChange={() => handleSelectAllOffline(getDisplayedOfflineSales())}
                          className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          title="Seleccionar / Desmarcar Visibles"
                        />
                      </th>
                      <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-700 text-center w-24">Folio</th>
                      <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-700 text-center w-28">Fecha & Hora</th>
                      <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-700 text-left">Detalle de Productos</th>
                      <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-700 text-center w-28">Forma Pago</th>
                      <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-700 text-right w-24">Total ($)</th>
                      <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-700 text-center w-32">Estado Nube</th>
                      <th className="px-3 py-2.5 text-center w-28">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                    {getDisplayedOfflineSales().length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-12 text-slate-400 dark:text-slate-500 italic">
                          <div className="flex flex-col items-center justify-center space-y-2">
                            <CheckCircle2 className="w-8 h-8 text-emerald-500/60" />
                            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                              No hay ventas offline que coincidan con el filtro seleccionado.
                            </p>
                            <p className="text-xs text-slate-400">
                              Crea una nueva venta en la pestaña "Ventas & Mostrador" en modo Offline para verla reflejada aquí.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      getDisplayedOfflineSales().map((s) => {
                        const isSelected = selectedOfflineIds.includes(s.id);
                        const isSynced = s.syncedOnline;

                        return (
                          <tr
                            key={s.id}
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/70'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <td className="p-3 text-center border-r border-slate-100 dark:border-slate-800">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectOffline(s.id)}
                                className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer"
                              />
                            </td>
                            <td className="px-3 py-2.5 font-mono font-bold text-center border-r border-slate-100 dark:border-slate-800 text-amber-600 dark:text-amber-400">
                              {s.folio}
                            </td>
                            <td className="px-3 py-2.5 text-center border-r border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                              <div>{s.fecha}</div>
                              <div className="text-[10px] text-slate-400">{s.hora}</div>
                            </td>
                            <td className="px-3 py-2.5 border-r border-slate-100 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                              <div className="space-y-0.5">
                                {s.items.map((item, idx) => (
                                  <div key={idx} className="text-[11px] flex justify-between">
                                    <span className="truncate max-w-[220px]">
                                      {item.cantidad}x {item.producto.nombre}
                                    </span>
                                    <span className="font-mono text-slate-500 text-[10px] ml-2">
                                      ${item.subtotal.toFixed(2)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-center border-r border-slate-100 dark:border-slate-800">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                {s.formaPago || 'Efectivo'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-black border-r border-slate-100 dark:border-slate-800 text-emerald-700 dark:text-emerald-400 text-sm">
                              ${s.total.toFixed(2)}
                            </td>
                            <td className="px-3 py-2.5 text-center border-r border-slate-100 dark:border-slate-800">
                              {isSynced ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600 dark:text-emerald-400" />
                                  Sincronizado {s.syncedAt ? `(${s.syncedAt})` : ''}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 animate-pulse">
                                  <AlertTriangle className="w-3 h-3 mr-1 text-amber-600 dark:text-amber-400" />
                                  Pendiente Nube
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {!isSynced ? (
                                <button
                                  type="button"
                                  onClick={() => handleSyncSales([s.id])}
                                  className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg text-xs cursor-pointer transition-colors shadow-2xs flex items-center justify-center space-x-1 mx-auto"
                                >
                                  <CloudUpload className="w-3 h-3" />
                                  <span>Enviar</span>
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400 font-medium italic">Al día</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL 0: PAYMENT METHOD POPUP (FORMA DE PAGO)                       */}
      {/* =================================================================== */}
      {paymentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 text-slate-900 max-h-[90vh] flex flex-col my-auto">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center px-5 pt-4 pb-3 border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded-full bg-emerald-600"></div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Seleccionar Forma de Pago
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="text-slate-400 hover:text-slate-800 text-lg font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Scrollable Modal Content Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* Total Summary Header */}
              <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 flex justify-between items-center shadow-inner">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Total a Cobrar
                  </span>
                  <span className="text-xs text-slate-300 font-medium">
                    {calculateTotalPiezas()} artículos en la nota
                  </span>
                </div>
                <span className="text-2xl font-mono font-black text-emerald-400">
                  ${calculateTotal().toFixed(2)} <span className="text-xs text-slate-400">MXN</span>
                </span>
              </div>

              {/* Payment Method Options Grid */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Seleccione la forma de pago utilizada:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'Efectivo', label: 'Efectivo', icon: Banknote },
                    { id: 'Tarjeta Débito', label: 'Tarjeta Débito', icon: CreditCard },
                    { id: 'Tarjeta Crédito', label: 'Tarjeta Crédito', icon: CreditCard },
                    { id: 'Transferencia', label: 'Transferencia', icon: ArrowRightLeft },
                    { id: 'Cheque', label: 'Cheque', icon: FileCheck },
                  ].map((item) => {
                    const isSelected = selectedPaymentMethod === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedPaymentMethod(item.id as any);
                          if (item.id === 'Efectivo') {
                            setAmountPaidInput(calculateTotal().toFixed(2));
                          }
                        }}
                        className={`p-3 rounded-xl border text-left flex items-center space-x-2.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/90 border-blue-600 ring-2 ring-blue-500/30 text-blue-900 font-bold shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                        } ${item.id === 'Cheque' ? 'col-span-2' : ''}`}
                      >
                        <div className={`p-1.5 rounded-lg ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <span className="text-xs block font-bold">{item.label}</span>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cash Paid / Change Calculator if Efectivo */}
              {selectedPaymentMethod === 'Efectivo' && (
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl space-y-3 animate-in fade-in duration-150">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Monto Entregado por el Cliente ($ MXN):
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                      <input
                        type="number"
                        step="0.5"
                        min={calculateTotal()}
                        value={amountPaidInput}
                        onChange={(e) => setAmountPaidInput(e.target.value)}
                        className="w-full pl-7 pr-3 py-2 bg-white border border-slate-300 rounded-lg font-mono font-bold text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200 font-mono">
                    <span className="font-medium text-slate-600">Cambio a Entregar:</span>
                    <span className={`font-black text-sm ${
                      (parseFloat(amountPaidInput) || 0) < calculateTotal()
                        ? 'text-red-600'
                        : 'text-emerald-600'
                    }`}>
                      ${Math.max(0, (parseFloat(amountPaidInput) || 0) - calculateTotal()).toFixed(2)} MXN
                    </span>
                  </div>

                  {/* Preset Fast Bills */}
                  <div className="flex items-center space-x-1.5 pt-1">
                    <span className="text-[10px] text-slate-400 font-medium">Billetes:</span>
                    {[20, 50, 100, 200, 500, 1000].map((bill) => (
                      <button
                        key={bill}
                        type="button"
                        onClick={() => setAmountPaidInput(bill.toString())}
                        className="px-2 py-0.5 bg-white border border-slate-200 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-mono font-bold cursor-pointer transition-colors"
                      >
                        ${bill}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Billpocket QR Section for Card Payments (Tarjeta Débito / Crédito) */}
              {(selectedPaymentMethod === 'Tarjeta Débito' || selectedPaymentMethod === 'Tarjeta Crédito') && (
                <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 animate-in fade-in duration-150 flex flex-col items-center text-center">
                  <div className="flex items-center justify-between w-full mb-3 pb-2 border-b border-slate-800">
                    <div className="flex items-center space-x-2">
                      <div className="bg-blue-600 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider">
                        Billpocket
                      </div>
                      <span className="text-xs font-bold text-slate-200">Terminal de Cobro QR</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      Ref: F-{1001 + salesHistory.length}
                    </span>
                  </div>

                  {/* QR Code Container */}
                  <div className="bg-white p-3 rounded-xl shadow-md border-2 border-blue-500 mb-3 relative group">
                    <QRCodeSVG
                      value={`https://cobro.billpocket.com/pay?amount=${calculateTotal().toFixed(2)}&folio=F-${1001 + salesHistory.length}&merchant=IndustriasVermar&method=${encodeURIComponent(selectedPaymentMethod)}`}
                      size={140}
                      level="H"
                      includeMargin={false}
                    />
                    {billpocketStatus === 'approved' && (
                      <div className="absolute inset-0 bg-emerald-900/90 backdrop-blur-xs rounded-xl flex flex-col items-center justify-center p-2 text-white animate-in zoom-in duration-200">
                        <CheckCircle2 className="w-10 h-10 text-emerald-400 mb-1 animate-bounce" />
                        <span className="text-xs font-black text-emerald-200 uppercase">¡Cobro Aprobado!</span>
                        <span className="text-[10px] font-mono text-emerald-300 font-bold">{billpocketAuthCode}</span>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-300 font-medium mb-2">
                    Escanear código QR desde la terminal o cámara <strong className="text-blue-400">Billpocket</strong> para autorizar <strong className="text-emerald-400">${calculateTotal().toFixed(2)} MXN</strong> ({selectedPaymentMethod}).
                  </p>

                  {billpocketStatus === 'pending' ? (
                    <button
                      type="button"
                      onClick={handleSimulateBillpocketScan}
                      className="w-full py-2 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs rounded-lg shadow-sm transition-all flex items-center justify-center space-x-2 cursor-pointer active:scale-95"
                    >
                      <Smartphone className="w-4 h-4 text-blue-200" />
                      <span>Simular Lectura Terminal Billpocket</span>
                    </button>
                  ) : (
                    <div className="w-full bg-emerald-950/80 border border-emerald-500/50 p-2 rounded-lg text-emerald-300 text-xs font-mono flex items-center justify-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Autorización Billpocket: {billpocketAuthCode}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Fixed Actions Footer */}
            <div className="flex justify-end space-x-2 p-4 px-5 border-t border-slate-100 bg-slate-50/80 shrink-0">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmPaymentAndSale}
                disabled={
                  isProcessingPayment ||
                  (selectedPaymentMethod === 'Efectivo' && (parseFloat(amountPaidInput) || 0) < calculateTotal())
                }
                className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-xs cursor-pointer flex items-center space-x-1.5 transition-all ${
                  isProcessingPayment ||
                  (selectedPaymentMethod === 'Efectivo' && (parseFloat(amountPaidInput) || 0) < calculateTotal())
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isProcessingPayment ? 'Procesando en SAP...' : 'Confirmar Pago y Emitir Ticket'}</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 1: QUANTITY CAPTURE POPUP (Tkinter simpledialog Emulation)   */}
      {/* =================================================================== */}
      {modalOpen && modalProduct && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl p-5 animate-in zoom-in-95 duration-150 text-slate-900">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded-full bg-blue-600"></div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Capturar Cantidad para Venta
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-800 text-lg font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 mb-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-mono text-xs font-bold text-blue-600 block">
                    [{modalProduct.codigo}]
                  </span>
                  <span className="text-sm font-bold text-slate-900 block mt-0.5">
                    {modalProduct.nombre}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  ${modalProduct.precio.toFixed(2)} c/u
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Existencias disponibles: <strong className="text-slate-900 font-mono">{modalProduct.stock} unidades</strong>
              </p>
            </div>

            <div className="mb-5">
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                Ingrese la cantidad solicitada por el cliente:
              </label>
              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setModalQty(Math.max(1, modalQty - 1))}
                  className="w-10 h-10 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-lg flex items-center justify-center cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  autoFocus
                  min={1}
                  max={modalProduct.stock}
                  value={modalQty}
                  onChange={(e) => setModalQty(Math.max(1, parseInt(e.target.value) || 1))}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleConfirmModalQty();
                    }
                  }}
                  className="flex-1 text-center font-mono font-black text-xl text-emerald-700 bg-slate-50 border border-slate-200 rounded-xl py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setModalQty(modalQty + 1)}
                  className="w-10 h-10 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-lg flex items-center justify-center cursor-pointer"
                >
                  +
                </button>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex items-center space-x-1.5 mt-3 pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-400 text-[11px] font-medium">Presets:</span>
                {[1, 2, 5, 10, 12, 20, 50].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setModalQty(num)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold cursor-pointer transition-all ${
                      modalQty === num
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              {/* Subtotal calculation */}
              <div className="mt-2 text-right text-xs text-slate-500">
                Subtotal calculado:{' '}
                <strong className="text-emerald-700 font-mono text-sm ml-1">
                  ${(modalProduct.precio * modalQty).toFixed(2)} MXN
                </strong>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmModalQty}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer flex items-center space-x-1"
              >
                <Plus className="w-4 h-4 mr-1" />
                <span>Agregar al Carrito</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: TICKET DETAIL MODAL                                        */}
      {/* =================================================================== */}
      {selectedTicketDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 w-full max-w-sm rounded-2xl shadow-2xl p-5 animate-in zoom-in-95 duration-150 text-slate-900">
            
            {/* THERMAL TICKET DESIGN (LIGHT PAPER STYLE) */}
            <div className="bg-amber-50/90 border border-amber-200 p-5 rounded-xl shadow-2xs font-mono text-xs">
              <div className="text-center border-b border-dashed border-amber-300 pb-3 mb-3">
                <h4 className="font-black text-sm text-slate-900 uppercase tracking-wider">INDUSTRIAS VERMAR</h4>
                <p className="text-[10px] text-slate-600 mt-0.5">Distribuidora de Parches y Cámaras</p>
                <p className="text-[10px] text-slate-500">RFC: IVE-980412-HM8</p>
                <p className="text-[10px] text-emerald-800 font-bold mt-0.5">
                  Sucursal: {activeSucursal?.nombreCorto || 'Matriz CDMX'} ({activeSucursal?.codigo || 'CDMX-01'})
                </p>
                <p className="text-[9px] text-slate-500 font-mono">
                  Base SQLite: {activeSucursal?.dbLocal || 'industrias_vermar.db'}
                </p>
                <div className="mt-2 text-[11px] font-bold text-blue-700">
                  NOTA DE VENTA: {selectedTicketDetail.folio}
                </div>
                <div className="text-[10px] text-slate-500">
                  {selectedTicketDetail.fecha} - {selectedTicketDetail.hora}
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-1.5 border-b border-dashed border-amber-300 pb-3 mb-3">
                <div className="grid grid-cols-12 font-bold text-[10px] text-slate-500 uppercase border-b border-amber-200/80 pb-1 mb-1">
                  <span className="col-span-2 text-center">Cant</span>
                  <span className="col-span-7">Concepto</span>
                  <span className="col-span-3 text-right">Importe</span>
                </div>
                {selectedTicketDetail.items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 text-[11px] text-slate-800">
                    <span className="col-span-2 text-center font-bold text-blue-700">{item.cantidad}x</span>
                    <span className="col-span-7 truncate pr-1 text-slate-800">{item.producto.nombre}</span>
                    <span className="col-span-3 text-right font-bold text-emerald-800">${item.subtotal.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Totals & Payment Method */}
              <div className="space-y-1 text-right text-xs mb-3">
                <div className="flex justify-between text-slate-600">
                  <span>Piezas totales:</span>
                  <span className="font-bold text-slate-900">{selectedTicketDetail.piezas} pzas</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Forma de Pago:</span>
                  <span className="font-bold text-blue-800 uppercase">{selectedTicketDetail.formaPago || 'Efectivo'}</span>
                </div>
                {selectedTicketDetail.formaPago === 'Efectivo' && selectedTicketDetail.montoRecibido ? (
                  <>
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>Efectivo Recibido:</span>
                      <span className="font-mono text-slate-800">${selectedTicketDetail.montoRecibido.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>Cambio Entregado:</span>
                      <span className="font-mono text-emerald-800 font-bold">${(selectedTicketDetail.cambio || 0).toFixed(2)}</span>
                    </div>
                  </>
                ) : null}
                <div className="flex justify-between text-base font-black text-slate-900 pt-1 border-t border-amber-300">
                  <span>TOTAL COBRADO:</span>
                  <span className="text-emerald-700">${selectedTicketDetail.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="text-center text-[10px] text-slate-500 pt-2 border-t border-dashed border-amber-300">
                ¡Gracias por su preferencia!
                <br />
                Guardado en SQLite 'industrias_vermar.db'
              </div>
            </div>

            {/* Modal Buttons */}
            <div className="mt-4 flex space-x-2">
              <button
                type="button"
                onClick={() => setSelectedTicketDetail(null)}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl cursor-pointer"
              >
                Cerrar Ticket
              </button>
              <button
                type="button"
                onClick={() => {
                  alert(`Imprimiendo nota ${selectedTicketDetail.folio} en impresora térmica de tickets (Simulación POS)...`);
                }}
                className="py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer flex items-center space-x-1 shadow-xs"
              >
                <Printer className="w-3.5 h-3.5 mr-1" />
                <span>Imprimir</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: KEYBOARD SHORTCUTS CHEAT SHEET                             */}
      {/* =================================================================== */}
      {shortcutsModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl shadow-2xl p-6 animate-in zoom-in-95 duration-150 text-slate-900 flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <Keyboard className="w-4 h-4 text-amber-700" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                    Atajos de Teclado del POS Mostrador
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Teclas de acceso rápido para atención veloz al cliente
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Shortcuts Content Grid */}
            <div className="py-4 space-y-4 overflow-y-auto text-xs flex-1 pr-1">
              
              {/* Category 1: Ventas y Cobro */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <h4 className="font-extrabold text-blue-800 uppercase tracking-wider text-[11px] mb-2 flex items-center">
                  <ShoppingCart className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
                  Operación de Ventas & Mostrador
                </h4>
                <div className="space-y-2">
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">Nueva Venta (limpiar nota y enfocar buscador)</span>
                    <kbd className="px-2 py-0.5 bg-slate-800 text-slate-100 font-mono text-[11px] font-bold rounded shadow-2xs">Ctrl + N</kbd>
                  </div>
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">Enfocar Buscador de Productos</span>
                    <kbd className="px-2 py-0.5 bg-slate-800 text-slate-100 font-mono text-[11px] font-bold rounded shadow-2xs">Ctrl + F / F3</kbd>
                  </div>
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">Abrir Ventana de Cobro / Procesar Pago</span>
                    <kbd className="px-2 py-0.5 bg-emerald-700 text-white font-mono text-[11px] font-extrabold rounded shadow-2xs">F2 / Ctrl + Enter</kbd>
                  </div>
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">Agregar Producto Seleccionado al Carrito</span>
                    <kbd className="px-2 py-0.5 bg-slate-800 text-slate-100 font-mono text-[11px] font-bold rounded shadow-2xs">Enter</kbd>
                  </div>
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">Vaciar Carrito de Venta Actual</span>
                    <kbd className="px-2 py-0.5 bg-red-100 text-red-800 border border-red-200 font-mono text-[11px] font-bold rounded shadow-2xs">Alt + C</kbd>
                  </div>
                </div>
              </div>

              {/* Category 2: Navegación de Módulos */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <h4 className="font-extrabold text-indigo-800 uppercase tracking-wider text-[11px] mb-2 flex items-center">
                  <Package className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                  Cambio Rápido entre Módulos
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">1. Ventas</span>
                    <kbd className="px-2 py-0.5 bg-slate-800 text-slate-100 font-mono text-[10px] font-bold rounded">Alt + 1</kbd>
                  </div>
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">2. Inventario</span>
                    <kbd className="px-2 py-0.5 bg-slate-800 text-slate-100 font-mono text-[10px] font-bold rounded">Alt + 2</kbd>
                  </div>
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">3. Reportes</span>
                    <kbd className="px-2 py-0.5 bg-slate-800 text-slate-100 font-mono text-[10px] font-bold rounded">Alt + 3</kbd>
                  </div>
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">4. Sincronización</span>
                    <kbd className="px-2 py-0.5 bg-slate-800 text-slate-100 font-mono text-[10px] font-bold rounded">Alt + 4</kbd>
                  </div>
                </div>
              </div>

              {/* Category 3: Control General */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] mb-2 flex items-center">
                  <Zap className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                  Controles Globales & Cancelación
                </h4>
                <div className="space-y-2">
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">Cerrar Ventanas Emergentes / Cancelar Selección</span>
                    <kbd className="px-2 py-0.5 bg-slate-200 text-slate-800 font-mono text-[11px] font-bold rounded">Escape</kbd>
                  </div>
                  <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-slate-700 font-medium">Ver / Ocultar Guía de Atajos de Teclado</span>
                    <kbd className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 font-mono text-[11px] font-bold rounded">Ctrl + K / F1</kbd>
                  </div>
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShortcutsModalOpen(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-2xs"
              >
                Entendido (Esc)
              </button>
            </div>

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 4: CORTE DE CAJA & ARQUEO DE TURNO                            */}
      {/* =================================================================== */}
      {corteModalOpen && (
        <div className={`fixed inset-0 z-50 overflow-y-auto transition-all ${
          corteFullScreen
            ? 'bg-white p-4 sm:p-6 md:p-8 flex flex-col'
            : 'bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4'
        }`}>
          <div className={`bg-white border border-slate-200 transition-all duration-200 shadow-2xl text-slate-900 flex flex-col ${
            corteFullScreen
              ? 'w-full h-full max-w-7xl mx-auto rounded-2xl p-6 flex-1'
              : 'w-full max-w-2xl rounded-2xl p-6 animate-in zoom-in-95 duration-150 my-auto max-h-[92vh]'
          }`}>
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Coins className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 uppercase tracking-wide flex items-center gap-2">
                    <span>Arqueo y Corte de Caja (Cierre de Turno)</span>
                    {corteFullScreen && (
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Pantalla Completa
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Cuadra el dinero físico acumulado en cajón contra el registro del sistema POS
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => setCorteFullScreen(!corteFullScreen)}
                  className="text-slate-500 hover:text-slate-800 p-2 rounded-xl hover:bg-slate-100 cursor-pointer transition-all border border-slate-200 hover:border-slate-300 bg-slate-50"
                  title={corteFullScreen ? 'Restaurar tamaño normal' : 'Expandir a pantalla completa'}
                >
                  {corteFullScreen ? (
                    <Minimize2 className="w-5 h-5 text-slate-700" />
                  ) : (
                    <Maximize2 className="w-5 h-5 text-slate-700" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCorteModalOpen(false);
                    setCorteFullScreen(false);
                  }}
                  className="text-slate-400 hover:text-slate-700 text-lg font-bold p-2 rounded-xl hover:bg-slate-100 cursor-pointer transition-all border border-transparent hover:border-slate-200"
                  title="Cerrar ventana"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body Grid */}
            <div className="py-4 space-y-4 overflow-y-auto flex-1 pr-1 text-xs">
              
              {/* Step Navigation Bar */}
              <div className="flex items-center justify-between bg-slate-100 p-1.5 rounded-xl border border-slate-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    if (corteStep === 2) {
                      handleReturnToStep1();
                    } else {
                      setCorteStep(1);
                    }
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                    corteStep === 1
                      ? 'bg-slate-900 text-white shadow-xs font-black'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center text-[11px] font-black">1</span>
                  <span>Paso 1: Captura por Tipo de Pago</span>
                </button>

                <div className="text-slate-300 font-normal px-2">➔</div>

                <button
                  type="button"
                  onClick={handleTryGoToStep2}
                  className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center space-x-2 transition-all ${
                    corteStep === 2
                      ? 'bg-slate-900 text-white shadow-xs font-black cursor-pointer'
                      : areImportesCapturados
                      ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200 cursor-pointer'
                      : 'text-slate-400 bg-slate-100 cursor-not-allowed opacity-70'
                  }`}
                  title={!areImportesCapturados ? 'Debe capturar los importes de Efectivo, Tarjeta y Transferencia en el Paso 1 para habilitar este paso' : ''}
                >
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black ${
                    corteStep === 2 ? 'bg-emerald-500 text-slate-950' : areImportesCapturados ? 'bg-emerald-500 text-slate-950' : 'bg-slate-300 text-slate-600'
                  }`}>2</span>
                  <span>Paso 2: Conciliación y Diferencias</span>
                  {!areImportesCapturados && <span className="text-[10px] text-amber-600 font-bold ml-1">🔒 (Bloqueado)</span>}
                </button>
              </div>

              {/* PASO 1: CAPTURA DE CANTIDADES POR TIPO DE PAGO */}
              {corteStep === 1 && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  {/* General Datos */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Cajero / Operador de Turno:</label>
                      <input
                        type="text"
                        value={cajeroNombre}
                        onChange={(e) => setCajeroNombre(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Fondo Inicial de Caja ($ MXN):</label>
                      <input
                        type="number"
                        value={fondoInicial}
                        onChange={(e) => setFondoInicial(parseFloat(e.target.value) || 0)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div className={`p-3 rounded-xl text-xs flex items-center justify-between border transition-all ${
                    areImportesCapturados
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-amber-50/90 border-amber-300 text-amber-950'
                  }`}>
                    <div className="flex items-start space-x-2">
                      <Coins className={`w-4 h-4 shrink-0 mt-0.5 ${areImportesCapturados ? 'text-emerald-700' : 'text-amber-600'}`} />
                      <div>
                        <div className="flex items-center space-x-2">
                          <strong className="font-bold">
                            {areImportesCapturados ? '✅ Importes Capturados Correctamente' : '⚠️ Captura de Importes Requerida:'}
                          </strong>
                          {ajustesCount > 0 && (
                            <span className="bg-amber-200 text-amber-900 border border-amber-400 font-mono font-black text-[10px] px-2 py-0.5 rounded-md">
                              Re-ajuste #{ajustesCount}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px]">
                          {areImportesCapturados
                            ? 'Ha ingresado los importes. Ya puede hacer clic para ver la comparativa de diferencias en el Paso 2.'
                            : 'Ingrese las cantidades físicas o bauchers de Efectivo, Tarjeta y Transferencia para habilitar la conciliación del Paso 2.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Captura de Tipos de Pago */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    
                    {/* 1. EFECTIVO */}
                    <div className="bg-white border-2 border-emerald-500 p-3.5 rounded-xl space-y-2 shadow-xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-emerald-100">
                        <span className="font-extrabold text-emerald-900 text-xs flex items-center gap-1.5 uppercase">
                          💵 1. Efectivo Contado
                        </span>
                        <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">Cajón</span>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1 uppercase">Monto Total Efectivo ($ MXN):</label>
                        <input
                          type="number"
                          step="0.5"
                          placeholder="0.00"
                          value={arqueoMontoInput}
                          onChange={(e) => setArqueoMontoInput(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 focus:border-emerald-500 rounded-lg px-3 py-2 text-base font-mono font-black text-emerald-900 focus:outline-hidden"
                        />
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Incluye billetes y monedas del conteo físico.
                      </p>
                    </div>

                    {/* 2. TARJETA */}
                    <div className="bg-white border-2 border-indigo-500 p-3.5 rounded-xl space-y-2 shadow-xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-indigo-100">
                        <span className="font-extrabold text-indigo-900 text-xs flex items-center gap-1.5 uppercase">
                          💳 2. Tarjeta / Bauchers
                        </span>
                        <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-100 px-1.5 py-0.5 rounded">TPV</span>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1 uppercase">Total Bauchers Contados ($ MXN):</label>
                        <input
                          type="number"
                          step="0.5"
                          placeholder="0.00"
                          value={tarjetaContadoInput}
                          onChange={(e) => setTarjetaContadoInput(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 focus:border-indigo-500 rounded-lg px-3 py-2 text-base font-mono font-black text-indigo-900 focus:outline-hidden"
                        />
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Suma de bauchers físicos impresos por la terminal TPV.
                      </p>
                    </div>

                    {/* 3. TRANSFERENCIA */}
                    <div className="bg-white border-2 border-blue-500 p-3.5 rounded-xl space-y-2 shadow-xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-blue-100">
                        <span className="font-extrabold text-blue-900 text-xs flex items-center gap-1.5 uppercase">
                          🏦 3. Transferencias / Cheques
                        </span>
                        <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">Banco</span>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1 uppercase">Total Comprobantes ($ MXN):</label>
                        <input
                          type="number"
                          step="0.5"
                          placeholder="0.00"
                          value={transferenciaContadoInput}
                          onChange={(e) => setTransferenciaContadoInput(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 focus:border-blue-500 rounded-lg px-3 py-2 text-base font-mono font-black text-blue-900 focus:outline-hidden"
                        />
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Suma de fichas o capturas de transferencias recibidas.
                      </p>
                    </div>

                  </div>

                  {/* Desglosador Opcional de Billetes para Efectivo */}
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] flex items-center">
                        <Receipt className="w-3.5 h-3.5 mr-1 text-slate-600" />
                        Calculadora de Billetes y Monedas (Opcional)
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          const totalDenom = calculateDenominationsTotal();
                          setArqueoMontoInput(totalDenom.toFixed(2));
                        }}
                        className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-lg text-[10px] font-bold cursor-pointer"
                      >
                        Usar Suma del Desglose (${calculateDenominationsTotal().toFixed(2)})
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px]">
                      {[
                        { key: 'b1000', label: '$1,000', val: 1000 },
                        { key: 'b500', label: '$500', val: 500 },
                        { key: 'b200', label: '$200', val: 200 },
                        { key: 'b100', label: '$100', val: 100 },
                        { key: 'b50', label: '$50', val: 50 },
                        { key: 'b20', label: '$20', val: 20 },
                      ].map((b) => (
                        <div key={b.key} className="bg-white p-2 rounded-lg border border-slate-200">
                          <span className="font-bold text-slate-700 block text-center mb-1">{b.label}</span>
                          <input
                            type="number"
                            min="0"
                            value={billCounts[b.key] || ''}
                            onChange={(e) => {
                              const v = parseInt(e.target.value) || 0;
                              const updated = { ...billCounts, [b.key]: v };
                              setBillCounts(updated);
                              const sum =
                                (updated.b1000 || 0) * 1000 +
                                (updated.b500 || 0) * 500 +
                                (updated.b200 || 0) * 200 +
                                (updated.b100 || 0) * 100 +
                                (updated.b50 || 0) * 50 +
                                (updated.b20 || 0) * 20 +
                                (updated.monedas || 0);
                              setArqueoMontoInput(sum.toFixed(2));
                            }}
                            placeholder="0"
                            className="w-full text-center bg-slate-50 border border-slate-200 rounded font-mono font-bold text-slate-900 py-0.5"
                          />
                        </div>
                      ))}

                      <div className="bg-white p-2 rounded-lg border border-slate-200 col-span-2 sm:col-span-1">
                        <span className="font-bold text-slate-700 block text-center mb-1">Monedas ($)</span>
                        <input
                          type="number"
                          min="0"
                          value={billCounts.monedas || ''}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value) || 0;
                            const updated = { ...billCounts, monedas: v };
                            setBillCounts(updated);
                            const sum =
                              (updated.b1000 || 0) * 1000 +
                              (updated.b500 || 0) * 500 +
                              (updated.b200 || 0) * 200 +
                              (updated.b100 || 0) * 100 +
                              (updated.b50 || 0) * 50 +
                              (updated.b20 || 0) * 20 +
                              v;
                            setArqueoMontoInput(sum.toFixed(2));
                          }}
                          placeholder="0.00"
                          className="w-full text-center bg-slate-50 border border-slate-200 rounded font-mono font-bold text-slate-900 py-0.5"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PASO 2: CONCILIACIÓN Y MATRIZ DE DIFERENCIAS POR TIPO DE PAGO */}
              {corteStep === 2 && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="bg-slate-900 text-white p-3.5 rounded-xl flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400">
                        CONCILIACIÓN Y MATRIZ DE DIFERENCIAS POR TIPO DE PAGO
                      </h4>
                      <p className="text-[11px] text-slate-300">
                        Comparativa en tiempo real de lo registrado en sistema vs lo capturado físicamente.
                      </p>
                    </div>
                    <Calculator className="w-5 h-5 text-emerald-400 shrink-0" />
                  </div>

                  {/* Table Comparison Grid */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 uppercase font-black text-[10px] border-b border-slate-200">
                          <th className="p-3">Forma / Método de Pago</th>
                          <th className="p-3 text-right">Registrado en Sistema</th>
                          <th className="p-3 text-right">Capturado / Contado</th>
                          <th className="p-3 text-right">Diferencia</th>
                          <th className="p-3 text-center">Estado Conciliación</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono">
                        {/* Row 1: EFECTIVO */}
                        <tr className="hover:bg-slate-50/80">
                          <td className="p-3 font-sans font-extrabold text-slate-900">
                            <span className="inline-block mr-1">💵</span> Efectivo en Caja
                            <span className="block text-[10px] text-slate-500 font-normal">Fondo Inicial (${fondoInicial.toFixed(2)}) + Ventas (${shiftVentasEfectivo.toFixed(2)})</span>
                          </td>
                          <td className="p-3 text-right font-bold text-slate-800">${shiftEfectivoEsperado.toFixed(2)}</td>
                          <td className="p-3 text-right font-bold text-emerald-800">${effectiveArqueoContado.toFixed(2)}</td>
                          <td className={`p-3 text-right font-black ${
                            Math.abs(shiftDiferenciaEfectivo) <= 0.01
                              ? 'text-slate-800'
                              : shiftDiferenciaEfectivo > 0
                              ? 'text-blue-700'
                              : 'text-red-600'
                          }`}>
                            {shiftDiferenciaEfectivo > 0 ? '+' : ''}${shiftDiferenciaEfectivo.toFixed(2)}
                          </td>
                          <td className="p-3 text-center font-sans">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              Math.abs(shiftDiferenciaEfectivo) <= 0.01
                                ? 'bg-emerald-100 text-emerald-800'
                                : shiftDiferenciaEfectivo > 0
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {Math.abs(shiftDiferenciaEfectivo) <= 0.01 ? 'Cuadrado' : shiftDiferenciaEfectivo > 0 ? 'Sobrante' : 'Faltante'}
                            </span>
                          </td>
                        </tr>

                        {/* Row 2: TARJETA */}
                        <tr className="hover:bg-slate-50/80">
                          <td className="p-3 font-sans font-extrabold text-slate-900">
                            <span className="inline-block mr-1">💳</span> Tarjeta / Bauchers TPV
                          </td>
                          <td className="p-3 text-right font-bold text-slate-800">${shiftVentasTarjeta.toFixed(2)}</td>
                          <td className="p-3 text-right font-bold text-indigo-800">${effectiveTarjetaContado.toFixed(2)}</td>
                          <td className={`p-3 text-right font-black ${
                            Math.abs(shiftDiferenciaTarjeta) <= 0.01
                              ? 'text-slate-800'
                              : shiftDiferenciaTarjeta > 0
                              ? 'text-blue-700'
                              : 'text-red-600'
                          }`}>
                            {shiftDiferenciaTarjeta > 0 ? '+' : ''}${shiftDiferenciaTarjeta.toFixed(2)}
                          </td>
                          <td className="p-3 text-center font-sans">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              Math.abs(shiftDiferenciaTarjeta) <= 0.01
                                ? 'bg-emerald-100 text-emerald-800'
                                : shiftDiferenciaTarjeta > 0
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {Math.abs(shiftDiferenciaTarjeta) <= 0.01 ? 'Cuadrado' : shiftDiferenciaTarjeta > 0 ? 'Sobrante' : 'Faltante'}
                            </span>
                          </td>
                        </tr>

                        {/* Row 3: TRANSFERENCIA */}
                        <tr className="hover:bg-slate-50/80">
                          <td className="p-3 font-sans font-extrabold text-slate-900">
                            <span className="inline-block mr-1">🏦</span> Transferencia / Depósito
                          </td>
                          <td className="p-3 text-right font-bold text-slate-800">${shiftVentasTransferencia.toFixed(2)}</td>
                          <td className="p-3 text-right font-bold text-blue-800">${effectiveTransferenciaContado.toFixed(2)}</td>
                          <td className={`p-3 text-right font-black ${
                            Math.abs(shiftDiferenciaTransferencia) <= 0.01
                              ? 'text-slate-800'
                              : shiftDiferenciaTransferencia > 0
                              ? 'text-blue-700'
                              : 'text-red-600'
                          }`}>
                            {shiftDiferenciaTransferencia > 0 ? '+' : ''}${shiftDiferenciaTransferencia.toFixed(2)}
                          </td>
                          <td className="p-3 text-center font-sans">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              Math.abs(shiftDiferenciaTransferencia) <= 0.01
                                ? 'bg-emerald-100 text-emerald-800'
                                : shiftDiferenciaTransferencia > 0
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {Math.abs(shiftDiferenciaTransferencia) <= 0.01 ? 'Cuadrado' : shiftDiferenciaTransferencia > 0 ? 'Sobrante' : 'Faltante'}
                            </span>
                          </td>
                        </tr>

                        {/* Row 4: TOTAL GLOBAL */}
                        <tr className="bg-slate-900 text-white font-bold">
                          <td className="p-3 font-sans text-xs uppercase font-black text-amber-400">
                            TOTALES CONSOLIDADOS DEL TURNO
                          </td>
                          <td className="p-3 text-right text-emerald-300 font-black">${totalSistemaEsperadoGlobal.toFixed(2)}</td>
                          <td className="p-3 text-right text-emerald-300 font-black">${totalCapturadoGlobal.toFixed(2)}</td>
                          <td className={`p-3 text-right font-black text-sm ${
                            Math.abs(shiftDiferenciaGlobal) <= 0.01
                              ? 'text-emerald-300'
                              : shiftDiferenciaGlobal > 0
                              ? 'text-blue-300'
                              : 'text-red-300'
                          }`}>
                            {shiftDiferenciaGlobal > 0 ? '+' : ''}${shiftDiferenciaGlobal.toFixed(2)}
                          </td>
                          <td className="p-3 text-center font-sans">
                            <span className={`inline-block px-3 py-1 rounded-md text-[10px] font-black uppercase ${
                              Math.abs(shiftDiferenciaGlobal) <= 0.01
                                ? 'bg-emerald-500 text-slate-950'
                                : shiftDiferenciaGlobal > 0
                                ? 'bg-blue-500 text-white'
                                : 'bg-red-500 text-white'
                            }`}>
                              {Math.abs(shiftDiferenciaGlobal) <= 0.01 ? '✅ CUADRADO' : shiftDiferenciaGlobal > 0 ? '🔵 SOBRANTE GENERAL' : '🔴 FALTANTE GENERAL'}
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Observaciones */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Observaciones o Justificación de Cierre:
                    </label>
                    <textarea
                      rows={2}
                      value={corteObservaciones}
                      onChange={(e) => setCorteObservaciones(e.target.value)}
                      placeholder="Ej. Baucher de $200 duplicado en la terminal TPV. Billetes de $500 verificados..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
              <div>
                {corteStep === 2 && (
                  <button
                    type="button"
                    onClick={handleReturnToStep1}
                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl cursor-pointer transition-all"
                  >
                    ← Modificar Captura (Paso 1)
                  </button>
                )}
              </div>

              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setCorteModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>

                {corteStep === 1 ? (
                  <button
                    type="button"
                    onClick={handleTryGoToStep2}
                    className={`px-5 py-2 text-xs font-black rounded-xl shadow-md cursor-pointer flex items-center space-x-1.5 transition-all active:scale-95 ${
                      areImportesCapturados
                        ? 'bg-slate-900 hover:bg-slate-800 text-white'
                        : 'bg-slate-200 text-slate-500 cursor-not-allowed opacity-80'
                    }`}
                  >
                    <span>PROCESAR Y VER CONCILIACIÓN POR TIPO DE PAGO</span>
                    <span className={areImportesCapturados ? 'text-emerald-400' : 'text-slate-400'}>➔</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConfirmCorteDeCaja}
                    className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow-md cursor-pointer flex items-center space-x-1.5 transition-all active:scale-95"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>FINALIZAR Y REGISTRAR CORTE DE CAJA</span>
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 5: DETAIL / REPORTE IMPRESO Y PDF DE CORTE DE CAJA            */}
      {/* =================================================================== */}
      {corteDetailModalOpen && selectedCorteDetail && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white border border-slate-200 w-full max-w-2xl rounded-2xl shadow-2xl p-5 sm:p-6 animate-in zoom-in-95 duration-150 text-slate-900 flex flex-col my-auto max-h-[92vh]">
            
            {/* Modal Header Actions */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <FileText className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 uppercase tracking-wide">
                    Reporte de Corte de Caja
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Folio: <strong className="text-emerald-700 font-mono">{selectedCorteDetail.folioCorte}</strong> - {selectedCorteDetail.fecha}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  disabled={isGeneratingPdf}
                  onClick={() => handleDownloadCortePDF(selectedCorteDetail)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center space-x-1 shadow-xs disabled:opacity-50"
                  title="Descargar documento PDF oficial A4"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isGeneratingPdf ? 'Generando...' : 'Descargar PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePrintCortePDF(selectedCorteDetail)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center space-x-1 shadow-xs"
                  title="Imprimir documento oficial"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Imprimir</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCorteDetailModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer ml-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* PRINTABLE PDF CONTAINER (Rendered inside scroll area) */}
            <div className="py-4 overflow-y-auto flex-1 pr-1">
              
              <div
                ref={corteReportRef}
                className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200 shadow-sm text-slate-900 font-sans max-w-xl mx-auto space-y-5"
              >
                {/* 1. DOCUMENT HEADER & BRANDING */}
                <div className="border-b-2 border-emerald-600 pb-4 flex justify-between items-start">
                  <div>
                    <h2 className="text-lg font-black text-slate-900 uppercase tracking-wide">
                      INDUSTRIAS VERMAR, S.A. DE C.V.
                    </h2>
                    <p className="text-xs text-slate-600 font-medium mt-0.5">
                      Distribución e Industrias de Parches y Cámaras Vulcanizadas
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      RFC: IVE-980412-HM8 | Tel: (55) 8920-1122
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block bg-emerald-100 text-emerald-900 border border-emerald-300 px-3 py-1 rounded-lg text-xs font-mono font-black">
                      {selectedCorteDetail.folioCorte}
                    </span>
                    <p className="text-[10px] text-slate-500 mt-1 font-mono font-bold">
                      {selectedCorteDetail.fecha} - {selectedCorteDetail.hora}
                    </p>
                  </div>
                </div>

                {/* 2. TITLE BAR */}
                <div className="bg-slate-900 text-white p-3 rounded-lg text-center">
                  <h3 className="text-xs font-black uppercase tracking-widest text-emerald-400">
                    REPORTE OFICIAL DE ARQUEO Y CORTE DE CAJA (CIERRE DE TURNO)
                  </h3>
                </div>

                {/* 3. OPERATOR & AUDIT SUMMARY GRID */}
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Cajero / Operador:</span>
                    <strong className="text-slate-900 text-xs">{selectedCorteDetail.cajero}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Total Folios Atendidos:</span>
                    <strong className="text-blue-700 text-xs">{selectedCorteDetail.totalFoliosAtendidos} ventas registradas</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Fondo Inicial Caja:</span>
                    <strong className="text-slate-800 font-mono text-xs">${selectedCorteDetail.fondoInicial.toFixed(2)} MXN</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Resultado Arqueo:</span>
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                      selectedCorteDetail.estado === 'Cuadrado'
                        ? 'bg-emerald-100 text-emerald-800'
                        : selectedCorteDetail.estado === 'Sobrante'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {selectedCorteDetail.estado}
                    </span>
                  </div>
                  <div className="col-span-2 pt-1.5 border-t border-slate-200 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">Reajustes Realizados en Captura:</span>
                    <strong className={`font-mono text-xs px-2 py-0.5 rounded border ${
                      (selectedCorteDetail.numeroAjustes ?? 0) > 0
                        ? 'bg-amber-100 text-amber-900 border-amber-300 font-black'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}>
                      {(selectedCorteDetail.numeroAjustes ?? 0)} {(selectedCorteDetail.numeroAjustes ?? 0) === 1 ? 'ajuste' : 'ajustes'}
                    </strong>
                  </div>
                </div>

                {/* 4. FINANCIAL BREAKDOWN TABLE */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 border-b border-slate-200 pb-1">
                    Desglose Financiero de Ventas
                  </h4>
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
                        <th className="p-2 border border-slate-200">Concepto / Canal</th>
                        <th className="p-2 border border-slate-200 text-right">Monto ($ MXN)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      <tr>
                        <td className="p-2 border border-slate-200 font-sans font-medium text-slate-800">(+) Ventas en Efectivo</td>
                        <td className="p-2 border border-slate-200 text-right font-bold text-slate-900">${selectedCorteDetail.ventasEfectivo.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td className="p-2 border border-slate-200 font-sans text-slate-600">(+) Ventas en Tarjeta (Débito/Crédito)</td>
                        <td className="p-2 border border-slate-200 text-right text-slate-700">${selectedCorteDetail.ventasTarjeta.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td className="p-2 border border-slate-200 font-sans text-slate-600">(+) Ventas por Transferencia / Cheque</td>
                        <td className="p-2 border border-slate-200 text-right text-slate-700">${selectedCorteDetail.ventasTransferencia.toFixed(2)}</td>
                      </tr>
                      <tr className="bg-slate-50 font-bold">
                        <td className="p-2 border border-slate-200 font-sans text-slate-900">TOTAL VENTAS REGISTRADAS EN TURNO</td>
                        <td className="p-2 border border-slate-200 text-right text-emerald-700 font-black text-sm">${selectedCorteDetail.totalVentas.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 5. ARQUEO DE CAJA Y CONCILIACIÓN AUDIT TABLE */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 border-b border-slate-200 pb-1">
                    Auditoría de Conciliación por Forma de Pago
                  </h4>
                  <table className="w-full text-xs text-left border-collapse border border-slate-200">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
                        <th className="p-2 border border-slate-200">Forma de Pago</th>
                        <th className="p-2 border border-slate-200 text-right">Sistema</th>
                        <th className="p-2 border border-slate-200 text-right">Capturado</th>
                        <th className="p-2 border border-slate-200 text-right">Diferencia</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                      <tr>
                        <td className="p-2 border border-slate-200 font-sans font-semibold text-slate-800">💵 Efectivo (esperado en caja)</td>
                        <td className="p-2 border border-slate-200 text-right font-bold text-slate-800">${selectedCorteDetail.efectivoEsperadoEnCaja.toFixed(2)}</td>
                        <td className="p-2 border border-slate-200 text-right font-bold text-emerald-800">${selectedCorteDetail.efectivoContado.toFixed(2)}</td>
                        <td className={`p-2 border border-slate-200 text-right font-black ${
                          selectedCorteDetail.diferencia === 0
                            ? 'text-slate-800'
                            : selectedCorteDetail.diferencia > 0
                            ? 'text-blue-700'
                            : 'text-red-600'
                        }`}>
                          {selectedCorteDetail.diferencia > 0 ? '+' : ''}${selectedCorteDetail.diferencia.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 border border-slate-200 font-sans font-semibold text-slate-800">💳 Tarjeta / Bauchers</td>
                        <td className="p-2 border border-slate-200 text-right font-bold text-slate-800">${selectedCorteDetail.ventasTarjeta.toFixed(2)}</td>
                        <td className="p-2 border border-slate-200 text-right font-bold text-indigo-800">${(selectedCorteDetail.tarjetaContado ?? selectedCorteDetail.ventasTarjeta).toFixed(2)}</td>
                        <td className={`p-2 border border-slate-200 text-right font-black ${
                          (selectedCorteDetail.tarjetaDiferencia ?? 0) === 0
                            ? 'text-slate-800'
                            : (selectedCorteDetail.tarjetaDiferencia ?? 0) > 0
                            ? 'text-blue-700'
                            : 'text-red-600'
                        }`}>
                          {(selectedCorteDetail.tarjetaDiferencia ?? 0) > 0 ? '+' : ''}${(selectedCorteDetail.tarjetaDiferencia ?? 0).toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 border border-slate-200 font-sans font-semibold text-slate-800">🏦 Transferencia / Depósito</td>
                        <td className="p-2 border border-slate-200 text-right font-bold text-slate-800">${selectedCorteDetail.ventasTransferencia.toFixed(2)}</td>
                        <td className="p-2 border border-slate-200 text-right font-bold text-blue-800">${(selectedCorteDetail.transferenciaContado ?? selectedCorteDetail.ventasTransferencia).toFixed(2)}</td>
                        <td className={`p-2 border border-slate-200 text-right font-black ${
                          (selectedCorteDetail.transferenciaDiferencia ?? 0) === 0
                            ? 'text-slate-800'
                            : (selectedCorteDetail.transferenciaDiferencia ?? 0) > 0
                            ? 'text-blue-700'
                            : 'text-red-600'
                        }`}>
                          {(selectedCorteDetail.transferenciaDiferencia ?? 0) > 0 ? '+' : ''}${(selectedCorteDetail.transferenciaDiferencia ?? 0).toFixed(2)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 6. AUDITORÍA DE REAJUSTES Y CORRECCIONES EN CAPTURA */}
                <div className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
                  (selectedCorteDetail.numeroAjustes ?? 0) > 0
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}>
                  <div className="flex items-center space-x-2">
                    <span className="text-base font-bold">{(selectedCorteDetail.numeroAjustes ?? 0) > 0 ? '⚠️' : '✅'}</span>
                    <div>
                      <span className="font-bold block uppercase text-[10px] tracking-wide">Auditoría de Reajustes en Captura:</span>
                      <span className="text-[11px]">
                        {(selectedCorteDetail.numeroAjustes ?? 0) > 0
                          ? `El cajero/operador regresó al Paso 1 para corregir o reajustar importes en ${selectedCorteDetail.numeroAjustes} ${(selectedCorteDetail.numeroAjustes ?? 0) === 1 ? 'ocasión' : 'ocasiones'} antes de confirmar el cierre.`
                          : 'Cierre registrado directamente en la primera captura de valores (sin reajustes).'}
                      </span>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-black border shrink-0 ${
                    (selectedCorteDetail.numeroAjustes ?? 0) > 0
                      ? 'bg-amber-200 text-amber-950 border-amber-400'
                      : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  }`}>
                    {(selectedCorteDetail.numeroAjustes ?? 0)} {(selectedCorteDetail.numeroAjustes ?? 0) === 1 ? 'Ajuste' : 'Ajustes'}
                  </span>
                </div>

                {/* 7. OBSERVACIONES */}
                {selectedCorteDetail.observaciones && (
                  <div className="text-xs text-slate-700 bg-amber-50/70 p-3 rounded-xl border border-amber-200">
                    <span className="font-bold text-slate-900 uppercase text-[10px] block mb-0.5">Observaciones de Cierre:</span>
                    <p className="italic">{selectedCorteDetail.observaciones}</p>
                  </div>
                )}

                {/* 7. SIGNATURE LINES FOR AUDIT & CONFORMIDAD */}
                <div className="pt-8 border-t border-slate-200 grid grid-cols-2 gap-8 text-center text-xs">
                  <div>
                    <div className="border-b border-slate-400 mb-1 w-3/4 mx-auto"></div>
                    <span className="font-bold text-slate-800 block">{selectedCorteDetail.cajero}</span>
                    <span className="text-[10px] text-slate-500">Firma Cajero Operador</span>
                  </div>
                  <div>
                    <div className="border-b border-slate-400 mb-1 w-3/4 mx-auto"></div>
                    <span className="font-bold text-slate-800 block">Gerencia / Auditoría</span>
                    <span className="text-[10px] text-slate-500">Firma de Conformidad</span>
                  </div>
                </div>

                <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-dashed border-slate-200">
                  Documento auditado y registrado en BD 'industrias_vermar.db' - Sistema POS VERMAR v2.5
                </div>

              </div>

            </div>

            {/* Modal Footer Actions */}
            <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => setCorteDetailModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => handlePrintCortePDF(selectedCorteDetail)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl cursor-pointer flex items-center space-x-1.5 shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir Reporte</span>
              </button>
              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={() => handleDownloadCortePDF(selectedCorteDetail)}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl cursor-pointer flex items-center space-x-1.5 shadow-md active:scale-95 disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" />
                <span>Descargar Reporte PDF</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TOAST DE NOTIFICACIÓN ELEGANTE - FASE 3 COLA SAP (202 ACCEPTED)       */}
      {/* =================================================================== */}
      {paymentSuccessToast && (
        <div className="fixed top-5 right-5 z-50 animate-in fade-in slide-in-from-top-5 duration-300">
          <div className="bg-emerald-900/95 backdrop-blur-md text-white px-5 py-3.5 rounded-2xl shadow-2xl border-2 border-emerald-400 flex items-center space-x-3 max-w-md">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/30 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="font-extrabold text-sm tracking-wide text-white">
                Venta procesada de forma segura
              </p>
              <p className="text-xs text-emerald-200 mt-0.5 font-medium">
                {paymentSuccessToast}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPaymentSuccessToast(null)}
              className="text-emerald-300 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              title="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* NOTIFICACIÓN TOAST FLOTANTE PARA SINCRONIZACIÓN DE INVENTARIO */}
      {catalogSyncToast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div
            className={`px-5 py-3.5 rounded-2xl shadow-2xl flex items-center space-x-3.5 border text-sm font-extrabold max-w-md ${
              catalogSyncToast.type === 'success'
                ? 'bg-emerald-600 dark:bg-emerald-700 text-white border-emerald-400 ring-4 ring-emerald-500/20'
                : 'bg-amber-400 text-slate-950 border-amber-300 ring-4 ring-amber-400/20'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                catalogSyncToast.type === 'success'
                  ? 'bg-emerald-800/60 text-white'
                  : 'bg-amber-500 text-slate-950'
              }`}
            >
              {catalogSyncToast.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-white" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-slate-950" />
              )}
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider font-extrabold opacity-80">
                {catalogSyncToast.type === 'success' ? 'Sincronización SAP' : 'Sincronización Offline'}
              </p>
              <p className="text-xs sm:text-sm font-black leading-tight mt-0.5">
                {catalogSyncToast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCatalogSyncToast(null)}
              className="ml-auto p-1.5 hover:bg-black/10 rounded-lg text-current cursor-pointer transition-colors"
              title="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
