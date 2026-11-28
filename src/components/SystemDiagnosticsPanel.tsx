import React, { useState, useEffect } from 'react';
import { 
  Activity, Database, CheckCircle2, XCircle, RefreshCw, 
  Trash2, Copy, Check, Terminal, AlertTriangle, ShieldCheck, Clock, Cpu, Wifi, WifiOff, HardDrive
} from 'lucide-react';
import { DiagnosticLogger, LogEntry } from '../utils/logger';
import { getApiBaseUrl } from '../services/api';
import { testSupabaseConnection, getStoredSupabaseConfig } from '../services/supabaseClient';
import { StorageDiagnostic } from './StorageDiagnostic';

export const SystemDiagnosticsPanel: React.FC = () => {
  const [dbStatus, setDbStatus] = useState<{
    checking: boolean;
    ok: boolean;
    database?: string;
    latencyMs?: number;
    error?: string;
    timestamp?: string;
  }>({ checking: false, ok: false });

  const [supabasePing, setSupabasePing] = useState<{
    testing: boolean;
    connected?: boolean;
    message?: string;
    latencyMs?: number;
  }>({ testing: false });

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [filterLevel, setFilterLevel] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR'>('ALL');

  const runHealthCheck = async () => {
    setDbStatus((prev) => ({ ...prev, checking: true }));
    const startTime = performance.now();
    try {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/health`, { cache: 'no-store' });
      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        setDbStatus({
          checking: false,
          ok: true,
          database: data.database || 'Cloud SQL PostgreSQL / Fallback',
          latencyMs: latency,
          timestamp: new Date().toLocaleTimeString(),
        });
        DiagnosticLogger.info('Diagnostics', `Health check passed in ${latency}ms`, data);
      } else {
        throw new Error(`Server returned status ${res.status}`);
      }
    } catch (err: any) {
      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);
      setDbStatus({
        checking: false,
        ok: false,
        latencyMs: latency,
        error: err?.message || 'Database connection unreachable',
        timestamp: new Date().toLocaleTimeString(),
      });
      DiagnosticLogger.error('Diagnostics', `Health check failed: ${err?.message || 'Unknown error'}`);
    }
    refreshLogs();
  };

  const handleSupabasePing = async () => {
    setSupabasePing({ testing: true });
    const startTime = performance.now();
    try {
      const config = getStoredSupabaseConfig();
      if (!config || !config.url || !config.anonKey) {
        setSupabasePing({
          testing: false,
          connected: false,
          message: 'Supabase URL किंवा Anon Key कॉन्फिगर केलेले नाही (Not configured).',
        });
        DiagnosticLogger.warn('SupabasePing', 'Supabase credentials not configured');
        return;
      }

      const res = await testSupabaseConnection(config.url, config.anonKey);
      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);

      setSupabasePing({
        testing: false,
        connected: res.connected,
        message: res.message,
        latencyMs: latency,
      });
      if (res.connected) {
        DiagnosticLogger.info('SupabasePing', `Supabase ping successful in ${latency}ms`, res);
      } else {
        DiagnosticLogger.error('SupabasePing', `Supabase ping failed: ${res.message}`);
      }
    } catch (err: any) {
      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);
      setSupabasePing({
        testing: false,
        connected: false,
        message: err?.message || 'Connection ping failed',
        latencyMs: latency,
      });
      DiagnosticLogger.error('SupabasePing', `Supabase ping exception: ${err?.message}`);
    }
    refreshLogs();
  };

  const refreshLogs = () => {
    setLogs(DiagnosticLogger.getLogs());
  };

  useEffect(() => {
    runHealthCheck();
    handleSupabasePing();
    const interval = setInterval(refreshLogs, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleCopyLogs = () => {
    const text = logs
      .map((l) => `[${l.time}][${l.level}][${l.tag}] ${l.message} ${l.data ? JSON.stringify(l.data) : ''}`)
      .join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedLogs(true);
      setTimeout(() => setCopiedLogs(false), 2500);
    }
  };

  const filteredLogs = logs.filter((l) => {
    if (filterLevel === 'ALL') return true;
    return l.level === filterLevel;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* HEADER & CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-[#0737A5] text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-white/10 backdrop-blur-md">
            <Activity className="w-6 h-6 text-amber-400 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-black tracking-wide">System Diagnostics & DB Health</h3>
            <p className="text-xs text-slate-300">
              डेटाबेस कनेक्टिव्हिटी, लेटन्सी आणि ट्रान्झॅक्शन लॉग्सचे रिअल-टाइम परीक्षण
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              runHealthCheck();
              handleSupabasePing();
            }}
            disabled={dbStatus.checking || supabasePing.testing}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-xs font-bold transition flex items-center gap-2 cursor-pointer"
          >
            {dbStatus.checking ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span>Test Connection</span>
          </button>

          <button
            onClick={() => {
              DiagnosticLogger.clearLogs();
              refreshLogs();
            }}
            className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            title="Clear Logs"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* STATUS CARDS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Connection Status Card */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>DATABASE STATUS</span>
            <Database className="w-4 h-4 text-blue-500" />
          </div>
          <div className="flex items-center gap-2">
            {dbStatus.ok ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <XCircle className="w-5 h-5 text-red-500 shrink-0" />
            )}
            <span className="text-base font-black text-slate-900 dark:text-slate-100">
              {dbStatus.ok ? 'Connected & Online' : 'Degraded / Offline'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            {dbStatus.database ? `Engine: ${dbStatus.database}` : dbStatus.error || 'Checking connection...'}
          </p>
        </div>

        {/* Network Latency Card */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>ROUND-TRIP LATENCY</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-900 dark:text-slate-100">
              {dbStatus.latencyMs !== undefined ? `${dbStatus.latencyMs}` : '...'}
            </span>
            <span className="text-xs font-bold text-slate-400">ms</span>
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            {dbStatus.latencyMs !== undefined && dbStatus.latencyMs < 300 ? '⚡ Excellent speed' : '⚠️ Slow response'}
          </p>
        </div>

        {/* Transaction Logs Count Card */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>LOGGED TRANSACTIONS</span>
            <Terminal className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-900 dark:text-slate-100">{logs.length}</span>
            <span className="text-xs font-bold text-slate-400">events recorded</span>
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            {logs.filter((l) => l.level === 'ERROR').length} error(s) detected
          </p>
        </div>
      </div>

      {/* DEDICATED SUPABASE CLIENT CONNECTION TEST CARD WITH GREEN/RED STATUS INDICATOR */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${
              supabasePing.connected
                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300'
                : supabasePing.connected === false
                ? 'bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}>
              {supabasePing.connected ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Supabase Client Endpoint Ping Test
                {/* GREEN / RED STATUS INDICATOR */}
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                  supabasePing.connected
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                    : supabasePing.connected === false
                    ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-300 dark:border-red-700'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300'
                }`}>
                  <span className={`w-2 h-2 rounded-full animate-ping ${
                    supabasePing.connected ? 'bg-emerald-500' : supabasePing.connected === false ? 'bg-red-500' : 'bg-amber-500'
                  }`} />
                  {supabasePing.connected ? '● CONNECTED (ONLINE)' : supabasePing.connected === false ? '● DISCONNECTED / ERROR' : '○ PENDING'}
                </span>
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                क्लायंट साईडवरून थेट Supabase REST API ला पिंग करून कनेक्टिव्हिटी तपासा
              </p>
            </div>
          </div>

          <button
            onClick={handleSupabasePing}
            disabled={supabasePing.testing}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
          >
            {supabasePing.testing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
            <span>Connection Test (Ping)</span>
          </button>
        </div>

        {supabasePing.message && (
          <div className={`p-3.5 rounded-xl text-xs font-mono flex items-start gap-2.5 ${
            supabasePing.connected
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800'
          }`}>
            <span className="font-bold shrink-0">[{supabasePing.latencyMs ? `${supabasePing.latencyMs}ms` : 'PING'}]:</span>
            <span className="break-all">{supabasePing.message}</span>
          </div>
        )}
      </div>

      {/* STORAGE DIAGNOSTIC & TEST UPLOAD COMPONENT */}
      <StorageDiagnostic />

      {/* TRANSACTION & ERROR LOGS TABLE */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs bg-white dark:bg-slate-900">
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Live Transaction & Error Logs
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Buttons */}
            <div className="flex items-center bg-slate-200 dark:bg-slate-800 rounded-lg p-0.5 text-[11px] font-bold">
              {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setFilterLevel(lvl)}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    filterLevel === lvl
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <button
              onClick={handleCopyLogs}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition flex items-center gap-1.5 cursor-pointer"
            >
              {copiedLogs ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLogs ? 'Copied' : 'Copy Logs'}</span>
            </button>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Terminal className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-600 dark:text-slate-400">No transaction logs recorded yet</p>
            <p className="text-xs text-slate-400 mt-1">Publish an article or upload an image to view real-time traces here.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto font-mono text-xs">
            {filteredLogs.map((log) => {
              const isError = log.level === 'ERROR';
              const isWarn = log.level === 'WARN';
              return (
                <div
                  key={log.id}
                  className={`p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 transition ${
                    isError
                      ? 'bg-red-50/60 dark:bg-red-950/20'
                      : isWarn
                      ? 'bg-amber-50/40 dark:bg-amber-950/10'
                      : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${
                      isError
                        ? 'bg-red-500 text-white'
                        : isWarn
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                    }`}>
                      {log.level}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-700 dark:text-slate-300">[{log.tag}]</span>
                        <span className="text-slate-900 dark:text-slate-100 font-semibold">{log.message}</span>
                      </div>
                      {log.data !== undefined && (
                        <pre className="mt-1 p-2 rounded bg-slate-100 dark:bg-slate-950 text-[11px] text-slate-600 dark:text-slate-400 overflow-x-auto max-w-2xl">
                          {typeof log.data === 'string' ? log.data : JSON.stringify(log.data, null, 2)}
                        </pre>
                      )}
                    </div>
                  </div>

                  <span className="text-[10px] text-slate-400 shrink-0 self-start sm:self-center">
                    {new Date(log.time).toLocaleTimeString()}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
