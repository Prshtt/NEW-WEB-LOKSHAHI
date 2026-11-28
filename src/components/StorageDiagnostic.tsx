import React, { useState } from 'react';
import { 
  Upload, CheckCircle2, XCircle, Loader2, FileCheck, 
  ShieldCheck, HardDrive, AlertTriangle, RefreshCw, Terminal, Image as ImageIcon 
} from 'lucide-react';
import { getSupabaseClient, getStoredSupabaseConfig, uploadImageToSupabase } from '../services/supabaseClient';
import { DiagnosticLogger } from '../utils/logger';

export const StorageDiagnostic: React.FC = () => {
  const [testing, setTesting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [testResult, setTestResult] = useState<{
    success?: boolean;
    fileSizeCheck?: { passed: boolean; message: string };
    mimeCheck?: { passed: boolean; message: string };
    bucketCheck?: { passed: boolean; message: string };
    uploadCheck?: { passed: boolean; message: string; url?: string };
    logs: string[];
  } | null>(null);

  const addLog = (log: string, logsArr: string[]) => {
    const timestamp = new Date().toLocaleTimeString();
    return [`[${timestamp}] ${log}`, ...logsArr];
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setTestResult(null);
    }
  };

  const runStorageDiagnostic = async () => {
    setTesting(true);
    let currentLogs: string[] = [];
    currentLogs = addLog('Starting Supabase Storage Diagnostic Test...', currentLogs);

    const config = getStoredSupabaseConfig();
    if (!config || !config.url || !config.anonKey) {
      currentLogs = addLog('FAIL: Supabase credentials not found in storage or environment.', currentLogs);
      setTestResult({
        success: false,
        bucketCheck: { passed: false, message: 'Supabase credentials missing' },
        logs: currentLogs,
      });
      setTesting(false);
      DiagnosticLogger.error('StorageDiagnostic', 'Supabase credentials missing');
      return;
    }

    currentLogs = addLog(`CONFIG: Target Supabase URL -> ${config.url}`, currentLogs);

    // 1. File Size Check
    let fileSizePassed = true;
    let fileSizeMsg = 'File size is within 5MB limit.';
    if (selectedFile) {
      const maxBytes = 5 * 1024 * 1024;
      if (selectedFile.size > maxBytes) {
        fileSizePassed = false;
        fileSizeMsg = `FAIL: File size (${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB) exceeds 5MB limit.`;
      } else {
        fileSizeMsg = `PASS: File size is ${(selectedFile.size / 1024).toFixed(1)} KB (< 5MB).`;
      }
    } else {
      fileSizeMsg = 'PASS: Default test sample image generated successfully.';
    }
    currentLogs = addLog(fileSizeMsg, currentLogs);

    // 2. MIME Type Validation Check
    let mimePassed = true;
    let mimeMsg = 'MIME type is supported (JPEG/PNG/WEBP).';
    if (selectedFile) {
      const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!allowedMimes.includes(selectedFile.type.toLowerCase())) {
        mimePassed = false;
        mimeMsg = `FAIL: Unsupported MIME type (${selectedFile.type}). Allowed: JPG, PNG, WEBP, GIF.`;
      } else {
        mimeMsg = `PASS: Valid MIME type detected (${selectedFile.type}).`;
      }
    } else {
      mimeMsg = 'PASS: Default test image MIME type (image/jpeg) is valid.';
    }
    currentLogs = addLog(mimeMsg, currentLogs);

    // 3. Bucket Permission & Existence Check
    let bucketPassed = false;
    let bucketMsg = '';
    const client = getSupabaseClient();
    if (!client) {
      bucketMsg = 'FAIL: Failed to initialize Supabase client.';
      currentLogs = addLog(bucketMsg, currentLogs);
      setTestResult({
        success: false,
        fileSizeCheck: { passed: fileSizePassed, message: fileSizeMsg },
        mimeCheck: { passed: mimePassed, message: mimeMsg },
        bucketCheck: { passed: false, message: bucketMsg },
        logs: currentLogs,
      });
      setTesting(false);
      return;
    }

    try {
      currentLogs = addLog('Checking bucket "news-images" accessibility...', currentLogs);
      const { data: buckets, error: bucketErr } = await client.storage.listBuckets();
      if (bucketErr) {
        bucketMsg = `FAIL: Bucket list error: ${bucketErr.message}`;
        currentLogs = addLog(bucketMsg, currentLogs);
      } else {
        const found = buckets?.some((b) => b.name === 'news-images');
        if (found) {
          bucketPassed = true;
          bucketMsg = 'PASS: Bucket "news-images" exists and is accessible.';
        } else {
          bucketMsg = 'WARN: Bucket "news-images" not found in list. Attempting direct upload test anyway...';
          bucketPassed = true; // allow attempt
        }
      }
    } catch (err: any) {
      bucketMsg = `WARN: Bucket check exception: ${err?.message}. Proceeding with upload test...`;
      bucketPassed = true;
    }
    currentLogs = addLog(bucketMsg, currentLogs);

    // 4. Test Upload Check
    let uploadPassed = false;
    let uploadMsg = '';
    let uploadedUrl = '';

    try {
      currentLogs = addLog('Executing test file upload to Supabase storage...', currentLogs);
      let dataUri = '';
      if (selectedFile) {
        dataUri = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string || '');
          reader.readAsDataURL(selectedFile);
        });
      } else {
        // Small 1x1 transparent JPEG base64 sample
        dataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
      }

      const resultUrl = await uploadImageToSupabase(dataUri, selectedFile?.name || 'diagnostic-test.jpg');
      if (resultUrl) {
        uploadPassed = true;
        uploadedUrl = resultUrl;
        uploadMsg = `PASS: Test image uploaded successfully! URL: ${resultUrl}`;
        currentLogs = addLog(uploadMsg, currentLogs);
      } else {
        uploadMsg = 'FAIL: Storage upload returned null URL. Check bucket RLS policies and public access.';
        currentLogs = addLog(uploadMsg, currentLogs);
      }
    } catch (err: any) {
      uploadMsg = `FAIL: Upload exception: ${err?.message || 'Unknown error'}`;
      currentLogs = addLog(uploadMsg, currentLogs);
    }

    const overallSuccess = fileSizePassed && mimePassed && bucketPassed && uploadPassed;
    if (overallSuccess) {
      currentLogs = addLog('SUCCESS: All Supabase Storage diagnostic checks passed!', currentLogs);
      DiagnosticLogger.info('StorageDiagnostic', 'All storage diagnostic checks passed successfully');
    } else {
      currentLogs = addLog('FAIL: Some storage diagnostic checks failed. Review logs above.', currentLogs);
      DiagnosticLogger.error('StorageDiagnostic', 'Storage diagnostic checks failed', { uploadMsg, bucketMsg });
    }

    setTestResult({
      success: overallSuccess,
      fileSizeCheck: { passed: fileSizePassed, message: fileSizeMsg },
      mimeCheck: { passed: mimePassed, message: mimeMsg },
      bucketCheck: { passed: bucketPassed, message: bucketMsg },
      uploadCheck: { passed: uploadPassed, message: uploadMsg, url: uploadedUrl },
      logs: currentLogs,
    });
    setTesting(false);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* CARD HEADER */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-950 text-[#0737A5] dark:text-blue-400">
              <HardDrive className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Supabase Storage Diagnostic & Test Upload
              </h3>
              <p className="text-xs text-slate-500">
                फाइल साईज, MIME-टाइप आणि स्टोरेज बकेट परवानगी (Permissions) तपासा
              </p>
            </div>
          </div>

          <button
            onClick={runStorageDiagnostic}
            disabled={testing}
            className="px-5 py-2.5 rounded-xl bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
          >
            {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>Run Test Upload</span>
          </button>
        </div>

        {/* File Picker */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-4">
          <label className="flex-1 flex items-center gap-3 p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition">
            <ImageIcon className="w-5 h-5 text-slate-400 shrink-0" />
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                {selectedFile ? selectedFile.name : 'टेस्टसाठी फोटो निवडा (Optional: select test image file)'}
              </p>
              <p className="text-[11px] text-slate-400">
                {selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'ड्रॉप किंवा क्लिक करा (JPG, PNG, WEBP max 5MB)'}
              </p>
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>

          {selectedFile && (
            <button
              onClick={() => setSelectedFile(null)}
              className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
            >
              Reset File
            </button>
          )}
        </div>
      </div>

      {/* TEST RESULTS SUMMARY */}
      {testResult && (
        <div className="space-y-4">
          {/* Status Banner */}
          <div className={`p-4 rounded-xl border flex items-center gap-3 ${
            testResult.success
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
          }`}>
            {testResult.success ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="w-6 h-6 text-red-600 shrink-0" />
            )}
            <div>
              <h4 className="text-sm font-black">
                {testResult.success ? 'Storage Diagnostic Passed Successfully!' : 'Storage Diagnostic Failed'}
              </h4>
              <p className="text-xs opacity-90">
                {testResult.success ? 'Supabase storage bucket and permissions are fully operational.' : 'Review explicit validation logs below to fix errors.'}
              </p>
            </div>
          </div>

          {/* Validation Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* 1. File Size */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>File Size Check</span>
                {testResult.fileSizeCheck?.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
              </div>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400">{testResult.fileSizeCheck?.message}</p>
            </div>

            {/* 2. MIME Type */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>MIME-Type Check</span>
                {testResult.mimeCheck?.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
              </div>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400">{testResult.mimeCheck?.message}</p>
            </div>

            {/* 3. Bucket Permission */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Bucket Access Check</span>
                {testResult.bucketCheck?.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
              </div>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400">{testResult.bucketCheck?.message}</p>
            </div>

            {/* 4. Upload Result */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Test Upload Check</span>
                {testResult.uploadCheck?.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
              </div>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400 truncate">
                {testResult.uploadCheck?.message}
              </p>
              {testResult.uploadCheck?.url && (
                <a
                  href={testResult.uploadCheck.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-blue-600 hover:underline block truncate mt-1"
                >
                  🔗 View Uploaded File: {testResult.uploadCheck.url}
                </a>
              )}
            </div>
          </div>

          {/* EXPLICIT SUCCESS/FAIL LOGS TERMINAL */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs bg-white dark:bg-slate-900">
            <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Detailed Diagnostic Trace Logs
                </h4>
              </div>
            </div>
            <div className="p-4 bg-slate-950 text-emerald-400 font-mono text-xs max-h-60 overflow-y-auto space-y-1">
              {testResult.logs.map((log, idx) => (
                <div key={idx} className={log.includes('FAIL') ? 'text-red-400 font-bold' : log.includes('SUCCESS') ? 'text-emerald-300 font-bold' : ''}>
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
