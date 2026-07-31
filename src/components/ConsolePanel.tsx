import React from 'react';
import { ConsoleLog } from '../types';
import { Terminal, Trash2, Code, Zap, ShoppingCart, AlertCircle } from 'lucide-react';

interface ConsolePanelProps {
  logs: ConsoleLog[];
  onClearLogs: () => void;
}

export const ConsolePanel: React.FC<ConsolePanelProps> = ({ logs, onClearLogs }) => {
  const getBadgeStyle = (type: ConsoleLog['type']) => {
    switch (type) {
      case 'sql':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'quick_access':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'cart':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'error':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getLogIcon = (type: ConsoleLog['type']) => {
    switch (type) {
      case 'sql':
        return <Code className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
      case 'quick_access':
        return <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
      case 'cart':
        return <ShoppingCart className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
      case 'error':
        return <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />;
      default:
        return <Terminal className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-4">
      {/* Console Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl p-4 flex items-center justify-between shadow-xs transition-colors">
        <div className="flex items-center space-x-2">
          <Terminal className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="font-bold text-lg text-slate-900 dark:text-white">Consola de Salida Python (stdout & SQL Logs)</h2>
        </div>

        <button
          onClick={onClearLogs}
          className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span>Limpiar Consola</span>
        </button>
      </div>

      {/* Terminal View Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden font-mono text-xs shadow-xl min-h-[400px] flex flex-col">
        <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 text-slate-400 flex justify-between items-center text-[11px]">
          <span>Salida en vivo del script Python 'main.py'</span>
          <span className="bg-slate-800 px-2 py-0.5 rounded text-slate-300 font-bold">{logs.length} mensaje(s)</span>
        </div>

        <div className="p-4 overflow-y-auto max-h-[500px] space-y-2 flex-1">
          {logs.length === 0 ? (
            <div className="text-slate-500 italic py-10 text-center">
              No hay eventos en la consola. Interactúe con el buscador o los botones de acceso rápido en el POS.
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="flex items-start space-x-2.5 p-2 rounded hover:bg-slate-800/60 transition-colors border-b border-slate-800/40"
              >
                <span className="text-slate-500 text-[10px] select-none pt-0.5 shrink-0">
                  [{log.timestamp}]
                </span>
                {getLogIcon(log.type)}
                <span
                  className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold border uppercase shrink-0 ${getBadgeStyle(
                    log.type
                  )}`}
                >
                  {log.type}
                </span>
                <span className="text-slate-200 break-all leading-relaxed flex-1">
                  {log.message}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
