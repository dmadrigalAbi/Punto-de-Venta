import React, { useState } from 'react';
import { PYTHON_CODE_MAIN } from '../pythonCode';
import { Copy, Check, Download, FileCode, Play, Terminal, Database } from 'lucide-react';

export const PythonCodeViewer: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(PYTHON_CODE_MAIN);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    const blob = new Blob([PYTHON_CODE_MAIN], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'main.py';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Intro Header & Action Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <FileCode className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Código Fuente Oficial: main.py</h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Código completo en Python con Tkinter y SQLite estructurado en Clases POO, listo para ejecutar en Windows.
          </p>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto">
          <button
            onClick={handleCopy}
            className="flex-1 md:flex-none flex items-center justify-center space-x-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-sm font-semibold border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-300 font-bold">¡Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span>Copiar Código</span>
              </>
            )}
          </button>

          <button
            onClick={handleDownload}
            className="flex-1 md:flex-none flex items-center justify-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Descargar main.py</span>
          </button>
        </div>
      </div>

      {/* Architecture Highlights Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center space-x-2 font-bold text-blue-700 dark:text-blue-400 mb-1">
            <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>1. SQLite Backend</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Crea la base de datos <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-blue-800 dark:text-blue-300 font-mono">industrias_vermar.db</code>, inserta el catálogo inicial de prueba e implementa la consulta <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-blue-800 dark:text-blue-300 font-mono">LIKE</code>.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center space-x-2 font-bold text-emerald-700 dark:text-emerald-400 mb-1">
            <Terminal className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>2. Evento &lt;KeyRelease&gt;</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Vincula el teclado a la entrada de texto para realizar consultas predictivas automáticas en tiempo real sin requerir lector de código de barras.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center space-x-2 font-bold text-amber-700 dark:text-amber-400 mb-1">
            <Play className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>3. Ejecución Local</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Ejecución 100% offline. Para correrlo en tu máquina: <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-amber-800 dark:text-amber-300 font-mono">python main.py</code> en cualquier consola de Windows.
          </p>
        </div>
      </div>

      {/* Code Editor Container */}
      <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
        <div className="bg-slate-950 px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-amber-500"></div>
            <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
            <span className="ml-2 text-slate-200 font-bold">main.py</span>
          </div>
          <span className="text-slate-400">Python 3.8+ / Tkinter 8.6</span>
        </div>

        <div className="p-4 overflow-x-auto max-h-[600px] text-slate-200 font-mono text-xs leading-relaxed">
          <pre>
            <code>{PYTHON_CODE_MAIN}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
