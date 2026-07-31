export const PYTHON_CODE_MAIN = `# ==============================================================================
# INDUSTRIAS VERMAR - SISTEMA DE PUNTO DE VENTA (POS), INVENTARIOS Y REPORTES
# Distribuidora especializada en parches, cámaras y accesorios para llantas
# 
# Archivo: main.py
# Módulo: Menú Principal (Ventas, Inventarios, Reportes)
# Desarrollado para ejecución local en Windows (Offline) con Tkinter 8.6
# ==============================================================================

import sqlite3
import tkinter as tk
from tkinter import ttk, messagebox, simpledialog
import os

# ==============================================================================
# PARTE A: ARQUITECTURA DE DATOS (SQLite)
# ==============================================================================

class DatabaseManager:
    """
    Clase encargada de la administración y conexión a la base de datos local SQLite
    'industrias_vermar.db'. Garantiza la operación 100% offline del sistema.
    """
    def __init__(self, db_name="industrias_vermar.db"):
        self.db_name = db_name
        self.inicializar_base_datos()

    def obtener_conexion(self):
        """Crea y retorna una conexión activa a la base de datos local SQLite."""
        return sqlite3.connect(self.db_name)

    def inicializar_base_datos(self):
        """
        Crea las tablas 'productos' y 'ventas' si no existen y si se encuentran vacías,
        inserta el catálogo inicial de prueba para Industrias Vermar.
        """
        try:
            with self.obtener_conexion() as conn:
                cursor = conn.cursor()
                
                # Definición del esquema de la tabla 'productos'
                cursor.execute('''
                    CREATE TABLE IF NOT EXISTS productos (
                        codigo TEXT PRIMARY KEY,
                        nombre TEXT NOT NULL,
                        categoria TEXT NOT NULL,
                        precio REAL NOT NULL,
                        stock INTEGER NOT NULL,
                        stock_minimo INTEGER DEFAULT 5
                    )
                ''')

                # Definición de la tabla 'ventas' (Reportes e Histórico)
                cursor.execute('''
                    CREATE TABLE IF NOT EXISTS ventas (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        folio TEXT NOT NULL,
                        fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        total REAL NOT NULL,
                        piezas INTEGER NOT NULL
                    )
                ''')
                
                # Verificar si ya existen productos registrados
                cursor.execute('SELECT COUNT(*) FROM productos')
                total_registros = cursor.fetchone()[0]
                
                if total_registros == 0:
                    # Catálogo inicial de prueba oficial
                    catalogo_inicial = [
                        ('P001', 'Parche Camión Frío R-22', 'Parches', 45.0, 50, 10),
                        ('P002', 'Parche Rápido Tipo Taco (Auto)', 'Parches', 15.0, 120, 15),
                        ('C001', 'Cámara Llanta Moto 90-90-18', 'Cámaras', 120.0, 20, 5),
                        ('C002', 'Cámara Llanta Tractor 18.4-34', 'Cámaras', 850.0, 5, 2),
                        ('I001', 'Cemento Químico p/Parches 250ml', 'Insumos', 95.0, 15, 3)
                    ]
                    
                    cursor.executemany('''
                        INSERT INTO productos (codigo, nombre, categoria, precio, stock, stock_minimo)
                        VALUES (?, ?, ?, ?, ?, ?)
                    ''', catalogo_inicial)
                    conn.commit()
                    print("[SQLite BD] Base de datos 'industrias_vermar.db' inicializada correctamente.")
        except sqlite3.Error as e:
            print(f"❌ [Error SQLite Inicialización]: {e}")

    def buscar_productos_predictivo(self, texto_busqueda):
        """Consulta SQL con filtro LIKE en nombre, categoría o código."""
        try:
            with self.obtener_conexion() as conn:
                cursor = conn.cursor()
                patron = f"%{texto_busqueda.strip()}%"
                query = '''
                    SELECT codigo, nombre, categoria, precio, stock, stock_minimo
                    FROM productos
                    WHERE nombre LIKE ? OR categoria LIKE ? OR codigo LIKE ?
                    ORDER BY nombre ASC
                '''
                cursor.execute(query, (patron, patron, patron))
                return cursor.fetchall()
        except sqlite3.Error as e:
            print(f"❌ [Error SQLite Búsqueda]: {e}")
            return []


# ==============================================================================
# PARTE B: INTERFAZ GRÁFICA MULTIMÓDULO (Tkinter + Menú Principal)
# ==============================================================================

class POSApp:
    """
    Aplicación Principal con Menú Principal en la barra superior (tk.Menu)
    y barra de navegación para conmutar entre los módulos de:
    1. Ventas y Mostrador
    2. Control de Inventarios
    3. Reportes y Estadísticas
    """
    def __init__(self, root):
        self.root = root
        self.db = DatabaseManager()
        self.carrito = []

        # Configuración de la ventana principal
        self.root.title("Industrias Vermar - Sistema POS, Inventarios y Reportes")
        self.root.geometry("1080x640")
        self.root.minsize(980, 600)
        self.root.configure(bg="#F3F4F6")

        self.configurar_estilos_ttk()
        self.crear_menu_principal_barra()
        self.crear_encabezado_y_tabs()

        # Contenedor dinámico de módulos
        self.contenedor_modulos = tk.Frame(self.root, bg="#F3F4F6")
        self.contenedor_modulos.pack(fill=tk.BOTH, expand=True)

        # Crear los 3 marcos de los módulos
        self.frame_ventas = tk.Frame(self.contenedor_modulos, bg="#F3F4F6")
        self.frame_inventario = tk.Frame(self.contenedor_modulos, bg="#F3F4F6")
        self.frame_reportes = tk.Frame(self.contenedor_modulos, bg="#F3F4F6")

        # Construir contenido de cada módulo
        self.construir_modulo_ventas()
        self.construir_modulo_inventario()
        self.construir_modulo_reportes()

        # Mostrar Módulo por defecto (Ventas)
        self.mostrar_modulo("ventas")

    def configurar_estilos_ttk(self):
        """Estilos visuales TTK con tema 'clam'."""
        self.style = ttk.Style()
        self.style.theme_use('clam')
        self.style.configure("Treeview.Heading", font=("Segoe UI", 10, "bold"), background="#1E3A8A", foreground="white")
        self.style.configure("Treeview", font=("Segoe UI", 10), rowheight=28)
        self.style.map("Treeview", background=[("selected", "#2563EB")], foreground=[("selected", "white")])

    def crear_menu_principal_barra(self):
        """Crea la barra de menú superior de Tkinter (tk.Menu)."""
        self.barra_menu = tk.Menu(self.root)

        # Menú Archivo
        menu_archivo = tk.Menu(self.barra_menu, tearoff=0)
        menu_archivo.add_command(label="🛒 Nueva Venta (Ctrl+N)", command=lambda: self.mostrar_modulo("ventas"))
        menu_archivo.add_separator()
        menu_archivo.add_command(label="❌ Salir", command=self.root.quit)
        self.barra_menu.add_cascade(label="Archivo", menu=menu_archivo)

        # Menú Ventas
        menu_ventas = tk.Menu(self.barra_menu, tearoff=0)
        menu_ventas.add_command(label="🛒 Ir a Ventas y Mostrador", command=lambda: self.mostrar_modulo("ventas"))
        menu_ventas.add_command(label="🧹 Vaciar Carrito", command=self.vaciar_carrito)
        self.barra_menu.add_cascade(label="Ventas", menu=menu_ventas)

        # Menú Inventarios
        menu_inventario = tk.Menu(self.barra_menu, tearoff=0)
        menu_inventario.add_command(label="📦 Ir a Control de Inventario", command=lambda: self.mostrar_modulo("inventario"))
        menu_inventario.add_command(label="➕ Nuevo Producto", command=lambda: self.mostrar_modulo("inventario"))
        self.barra_menu.add_cascade(label="Inventarios", menu=menu_inventario)

        # Menú Reportes
        menu_reportes = tk.Menu(self.barra_menu, tearoff=0)
        menu_reportes.add_command(label="📊 Ir a Reportes y Estadísticas", command=lambda: self.mostrar_modulo("reportes"))
        self.barra_menu.add_cascade(label="Reportes", menu=menu_reportes)

        # Menú Ayuda
        menu_ayuda = tk.Menu(self.barra_menu, tearoff=0)
        menu_ayuda.add_command(label="ℹ️ Acerca de Industrias Vermar", command=lambda: messagebox.showinfo("Acerca de", "Industrias Vermar POS v2.4\nPython 3 + Tkinter + SQLite3"))
        self.barra_menu.add_cascade(label="Ayuda", menu=menu_ayuda)

        self.root.config(menu=self.barra_menu)

    def crear_encabezado_y_tabs(self):
        """Crea la barra corporativa con botones del Menú Principal."""
        top_frame = tk.Frame(self.root, bg="#1E3A8A", height=60)
        top_frame.pack(fill=tk.X, side=tk.TOP)

        lbl_logo = tk.Label(
            top_frame, text="INDUSTRIAS VERMAR", font=("Segoe UI", 14, "bold"),
            bg="#1E3A8A", fg="#FFFFFF"
        )
        lbl_logo.pack(side=tk.LEFT, padx=15, pady=12)

        # Botones de navegación principal
        frame_nav = tk.Frame(top_frame, bg="#1E3A8A")
        frame_nav.pack(side=tk.RIGHT, padx=15)

        tk.Button(
            frame_nav, text="🛒 1. VENTAS", font=("Segoe UI", 9, "bold"),
            bg="#2563EB", fg="white", activebackground="#1D4ED8", activeforeground="white",
            bd=0, padx=12, pady=5, cursor="hand2",
            command=lambda: self.mostrar_modulo("ventas")
        ).pack(side=tk.LEFT, padx=3)

        tk.Button(
            frame_nav, text="📦 2. INVENTARIOS", font=("Segoe UI", 9, "bold"),
            bg="#374151", fg="white", activebackground="#1F2937", activeforeground="white",
            bd=0, padx=12, pady=5, cursor="hand2",
            command=lambda: self.mostrar_modulo("inventario")
        ).pack(side=tk.LEFT, padx=3)

        tk.Button(
            frame_nav, text="📊 3. REPORTES", font=("Segoe UI", 9, "bold"),
            bg="#374151", fg="white", activebackground="#1F2937", activeforeground="white",
            bd=0, padx=12, pady=5, cursor="hand2",
            command=lambda: self.mostrar_modulo("reportes")
        ).pack(side=tk.LEFT, padx=3)

    def mostrar_modulo(self, nombre_modulo):
        """Muestra la vista seleccionada y oculta las demás."""
        self.frame_ventas.pack_forget()
        self.frame_inventario.pack_forget()
        self.frame_reportes.pack_forget()

        if nombre_modulo == "ventas":
            self.frame_ventas.pack(fill=tk.BOTH, expand=True)
        elif nombre_modulo == "inventario":
            self.frame_inventario.pack(fill=tk.BOTH, expand=True)
            self.actualizar_tabla_inventario()
        elif nombre_modulo == "reportes":
            self.frame_reportes.pack(fill=tk.BOTH, expand=True)

    # ==========================================================================
    # MÓDULO 1: VENTAS Y MOSTRADOR
    # ==========================================================================
    def construir_modulo_ventas(self):
        """Construye la vista de mostrador."""
        lbl_ventas = tk.Label(self.frame_ventas, text="MÓDULO DE VENTAS Y MOSTRADOR", font=("Segoe UI", 12, "bold"), bg="#F3F4F6", fg="#1E3A8A")
        lbl_ventas.pack(anchor=tk.W, padx=15, pady=10)

        # Contenedor
        box = tk.Frame(self.frame_ventas, bg="#FFFFFF", bd=1, relief=tk.SOLID)
        box.pack(fill=tk.BOTH, expand=True, padx=15, pady=(0, 15))

        lbl_info = tk.Label(box, text="Catálogo de Productos y Carrito Integrado de Ventas", font=("Segoe UI", 10), bg="#FFFFFF")
        lbl_info.pack(padx=20, pady=20)

    # ==========================================================================
    # MÓDULO 2: CONTROL DE INVENTARIOS
    # ==========================================================================
    def construir_modulo_inventario(self):
        """Construye la vista de control de existencias."""
        lbl_inv = tk.Label(self.frame_inventario, text="MÓDULO DE CONTROL DE INVENTARIOS", font=("Segoe UI", 12, "bold"), bg="#F3F4F6", fg="#1E3A8A")
        lbl_inv.pack(anchor=tk.W, padx=15, pady=10)

        box_inv = tk.Frame(self.frame_inventario, bg="#FFFFFF", bd=1, relief=tk.SOLID)
        box_inv.pack(fill=tk.BOTH, expand=True, padx=15, pady=(0, 15))

        cols = ("codigo", "nombre", "categoria", "precio", "stock")
        self.tree_inv = ttk.Treeview(box_inv, columns=cols, show="headings")
        self.tree_inv.pack(fill=tk.BOTH, expand=True, padx=10, pady=10)

        for c in cols:
            self.tree_inv.heading(c, text=c.capitalize())

    def actualizar_tabla_inventario(self):
        """Refresca la tabla de inventario desde SQLite."""
        for item in self.tree_inv.get_children():
            self.tree_inv.delete(item)
        prods = self.db.buscar_productos_predictivo("")
        for p in prods:
            self.tree_inv.insert("", tk.END, values=(p[0], p[1], p[2], f"\${p[3]:,.2f}", p[4]))

    # ==========================================================================
    # MÓDULO 3: REPORTES Y ESTADÍSTICAS
    # ==========================================================================
    def construir_modulo_reportes(self):
        """Construye la vista de reportes."""
        lbl_rep = tk.Label(self.frame_reportes, text="MÓDULO DE REPORTES Y ESTADÍSTICAS", font=("Segoe UI", 12, "bold"), bg="#F3F4F6", fg="#1E3A8A")
        lbl_rep.pack(anchor=tk.W, padx=15, pady=10)

        box_rep = tk.Frame(self.frame_reportes, bg="#FFFFFF", bd=1, relief=tk.SOLID)
        box_rep.pack(fill=tk.BOTH, expand=True, padx=15, pady=(0, 15))

        lbl_desc = tk.Label(box_rep, text="Resumen de Ventas Diarias, Folios Atendidos y Valoración de Inventario", font=("Segoe UI", 10), bg="#FFFFFF")
        lbl_desc.pack(padx=20, pady=20)

    def vaciar_carrito(self):
        self.carrito.clear()
        messagebox.showinfo("Carrito Vacío", "Se ha limpiado el carrito de ventas.")

if __name__ == "__main__":
    root = tk.Tk()
    app = POSApp(root)
    root.mainloop()
`;
