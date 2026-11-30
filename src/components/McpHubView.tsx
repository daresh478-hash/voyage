import { useEffect, useState } from 'react';
import { CheckCircle2, Play, Server, Terminal, XCircle } from 'lucide-react';
import type { McpExecutionLog } from '../types/travel';
import { api } from '../lib/api';

interface McpToolMeta {
  name: string;
  title: string;
  description: string;
  sampleArgs: Record<string, unknown>;
}

interface McpHubViewProps {
  onDataMutated: () => void;
}

export function McpHubView({ onDataMutated }: McpHubViewProps) {
  const [tools, setTools] = useState<McpToolMeta[]>([]);
  const [logs, setLogs] = useState<McpExecutionLog[]>([]);
  const [selectedTool, setSelectedTool] = useState<string>('search_transport');
  const [argsJson, setArgsJson] = useState<string>('{"origin":"Chennai","destination":"Bangalore"}');
  const [outputJson, setOutputJson] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [serverOnline, setServerOnline] = useState<boolean>(true);

  const loadData = async () => {
    try {
      const [toolRes, logRes, health] = await Promise.all([
        api.getMcpTools(),
        api.getMcpLogs(),
        api.getHealth(),
      ]);
      setTools(toolRes.tools);
      setLogs(logRes.logs);
      setServerOnline(health.status === 'ok');
    } catch {
      setServerOnline(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSelectTool = (tool: McpToolMeta) => {
    setSelectedTool(tool.name);
    setArgsJson(JSON.stringify(tool.sampleArgs, null, 2));
  };

  const runToolConsole = async (viaJsonRpc: boolean) => {
    setRunning(true);
    try {
      const parsedArgs = JSON.parse(argsJson || '{}') as Record<string, unknown>;
      if (viaJsonRpc) {
        const rpcRes = await api.callRawMcpJsonRpc('tools/call', {
          name: selectedTool,
          arguments: parsedArgs,
        });
        setOutputJson(JSON.stringify(rpcRes, null, 2));
        const logRes = await api.getMcpLogs();
        setLogs(logRes.logs);
      } else {
        const res = await api.executeMcpTool(selectedTool, parsedArgs, 'developer_console');
        setOutputJson(JSON.stringify(res.result, null, 2));
        setLogs(res.logs);
      }
      onDataMutated();
    } catch (err) {
      setOutputJson(
        JSON.stringify({ error: err instanceof Error ? err.message : 'Execution error' }, null, 2)
      );
      const logRes = await api.getMcpLogs().catch(() => null);
      if (logRes) setLogs(logRes.logs);
    } finally {
      setRunning(false);
    }
  };

  const successCount = logs.filter((l) => l.status === 'success').length;
  const failCount = logs.filter((l) => l.status === 'error').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            MCP Integration &amp; Developer Console
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Live Streamable HTTP Model Context Protocol endpoint (<code className="font-mono">/mcp</code>) sharing
            VOYAGEAI&apos;s backend business logic.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
            <Server className="w-4 h-4" />
            <span>{serverOnline ? 'Connected · /mcp' : 'Disconnected'}</span>
          </span>
          <span className="text-slate-600 dark:text-slate-300">Success: {successCount}</span>
          <span className="text-rose-600 dark:text-rose-400">Errors: {failCount}</span>
        </div>
      </div>

      {/* Tools Catalog + Interactive Tester */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Registered MCP Tools ({tools.length})
          </h2>
          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {tools.map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => handleSelectTool(t)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  selectedTool === t.name
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                }`}
              >
                <p className="font-mono text-xs font-bold text-sky-700 dark:text-sky-300">{t.name}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{t.description}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Terminal className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                <span>Interactive Tool Runner · {selectedTool}</span>
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void runToolConsole(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{running ? 'Running...' : 'Execute Tool'}</span>
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void runToolConsole(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <span>Call Raw POST /mcp</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">JSON Arguments</label>
              <textarea
                rows={5}
                value={argsJson}
                onChange={(e) => setArgsJson(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Structured JSON Response</label>
              <pre className="p-3.5 rounded-xl bg-slate-950 text-teal-300 font-mono text-xs max-h-60 overflow-auto whitespace-pre-wrap">
                {outputJson || '// Click Execute Tool or Call Raw POST /mcp to inspect live output'}
              </pre>
            </div>
          </div>

          {/* Connection Instructions */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              External AI Agent Connection (Streamable HTTP)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Any MCP-compatible AI client can initialize and invoke tools directly against{' '}
              <code className="font-mono text-sky-700 dark:text-sky-300">/mcp</code>:
            </p>
            <pre className="p-3 rounded-xl bg-slate-950 text-sky-200 font-mono text-[11px] overflow-x-auto">
{`curl -X POST ${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/mcp \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`}
            </pre>
          </div>
        </div>
      </div>

      {/* Persisted Execution Logs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Persisted MCP Execution Logs
          </h3>
          <button
            type="button"
            onClick={() => void loadData()}
            className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline"
          >
            Refresh Logs
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">Tool</th>
                <th className="py-2 pr-3">Caller</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3 text-right">Duration</th>
                <th className="py-2 pr-3">Request</th>
                <th className="py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No MCP executions recorded yet. Run any tool above to inspect live logs.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-sky-700 dark:text-sky-300">
                      {log.toolName}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{log.callerType}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          log.status === 'success'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {log.status === 'success' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        <span>{log.status}</span>
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">{log.executionTimeMs} ms</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                      {log.requestPayload}
                    </td>
                    <td className="py-2 font-mono tabular-nums text-[11px] text-slate-500">
                      {log.createdAt.slice(11, 19)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
