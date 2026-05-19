import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { DashboardLayout } from '../components/Layout/DashboardLayout';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Legend,
} from 'recharts';
import {
  Zap,
  Clock,
  Activity,
  Play,
  RotateCcw,
  CheckCircle,
  XCircle,
  Loader2,
  FlaskConical,
  ChevronDown,
  ChevronUp,
  Timer,
  Cpu,
  BarChart3,
} from 'lucide-react';
import { api } from '../lib/api';

interface BenchmarkModel {
  id: string;
  name: string;
  provider: string;
  model: string;
}

interface BenchmarkPrompt {
  id: string;
  category: string;
  prompt: string;
}

interface SingleResult {
  modelId: string;
  modelName: string;
  provider: string;
  responseTimeMs: number;
  responseTimeSec: number;
  tokensUsed: number;
  promptTokens: number;
  completionTokens: number;
  tokensPerSecond: number;
  contentLength: number;
  content: string;
  error: string | null;
  success: boolean;
  promptId?: string;
  promptCategory?: string;
  prompt?: string;
}

interface FullBenchmarkResult {
  benchmarkId: string;
  startTime: string;
  endTime: string;
  modelsCount: number;
  promptsCount: number;
  modelSummaries: {
    modelId: string;
    modelName: string;
    provider: string;
    successRate: string;
    successCount: number;
    totalPrompts: number;
    avgResponseTimeMs: number;
    avgTokensPerSecond: number;
    totalTokensUsed: number;
    avgCompletionTokens: number;
  }[];
  detailedResults: {
    promptId: string;
    category: string;
    prompt: string;
    results: SingleResult[];
  }[];
}

const MODEL_COLORS: Record<string, string> = {
  'gpt-3.5-turbo': '#10b981',
  'gpt-4o-mini': '#3b82f6',
  'gemini-2.0-flash': '#f59e0b',
  'gemini-2.0-flash-lite': '#ef4444',
  'qwen3-8b': '#8b5cf6',
  'llama-3.1-8b-instant': '#f97316',
  'compound-mini': '#06b6d4',
  'allam-2-7b': '#ec4899',
};

const PROVIDER_BADGES: Record<string, { bg: string; text: string }> = {
  openai: { bg: 'bg-green-100', text: 'text-green-700' },
  gemini: { bg: 'bg-yellow-100', text: 'text-yellow-700' },
  'self-hosted': { bg: 'bg-purple-100', text: 'text-purple-700' },
  groq: { bg: 'bg-orange-100', text: 'text-orange-700' },
};

export const BenchmarkPage: React.FC = () => {
  const [models, setModels] = useState<BenchmarkModel[]>([]);
  const [prompts, setPrompts] = useState<BenchmarkPrompt[]>([]);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [customPrompt, setCustomPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [benchmarkType, setBenchmarkType] = useState<'quick' | 'full'>('quick');
  const [quickResult, setQuickResult] = useState<any>(null);
  const [fullResult, setFullResult] = useState<FullBenchmarkResult | null>(null);
  const [expandedPrompts, setExpandedPrompts] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'run' | 'results'>('run');
  const [pastResults, setPastResults] = useState<FullBenchmarkResult[]>([]);

  useEffect(() => {
    loadModelsAndPrompts();
  }, []);

  const loadModelsAndPrompts = async () => {
    try {
      const [modelsRes, promptsRes] = await Promise.all([
        api.getBenchmarkModels(),
        api.getBenchmarkPrompts(),
      ]);
      const modelsData = await modelsRes.json();
      const promptsData = await promptsRes.json();

      if (modelsData.success) {
        setModels(modelsData.data);
        setSelectedModels(modelsData.data.map((m: BenchmarkModel) => m.id));
      }
      if (promptsData.success) {
        setPrompts(promptsData.data);
      }
    } catch (err) {
      console.error('Failed to load benchmark config:', err);
    }
  };

  const toggleModel = (modelId: string) => {
    setSelectedModels(prev =>
      prev.includes(modelId)
        ? prev.filter(id => id !== modelId)
        : [...prev, modelId]
    );
  };

  const runBenchmark = async () => {
    if (selectedModels.length === 0) return;
    setLoading(true);
    setQuickResult(null);
    setFullResult(null);

    try {
      if (benchmarkType === 'quick') {
        const prompt = customPrompt || 'Based on the following context, answer the customer question.\n\nContext: "We offer free shipping on orders above $50. Standard shipping takes 3-5 business days. Express shipping is available for $12."\n\nCustomer Question: "How long does delivery take and is there free shipping?"';
        const res = await api.runQuickBenchmark({ prompt, selectedModels });
        const data = await res.json();
        if (data.success) setQuickResult(data.data);
      } else {
        const res = await api.runFullBenchmark({ selectedModels });
        const data = await res.json();
        if (data.success) setFullResult(data.data);
      }
    } catch (err) {
      console.error('Benchmark failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadPastResults = async () => {
    try {
      const res = await api.getBenchmarkResults();
      const data = await res.json();
      if (data.success) setPastResults(data.data);
    } catch (err) {
      console.error('Failed to load past results:', err);
    }
  };

  const togglePromptExpand = (promptId: string) => {
    setExpandedPrompts(prev => ({ ...prev, [promptId]: !prev[promptId] }));
  };

  // Prepare chart data for quick benchmark
  const getQuickChartData = () => {
    if (!quickResult) return [];
    return quickResult.results.map((r: SingleResult) => ({
      name: r.modelName,
      responseTime: r.responseTimeMs,
      tokensPerSecond: r.tokensPerSecond,
      completionTokens: r.completionTokens,
      fill: MODEL_COLORS[r.modelId] || '#6b7280',
    }));
  };

  // Prepare chart data for full benchmark summary
  const getFullSummaryChartData = () => {
    if (!fullResult) return [];
    return fullResult.modelSummaries.map(s => ({
      name: s.modelName,
      avgResponseTime: s.avgResponseTimeMs,
      avgTokensPerSec: s.avgTokensPerSecond,
      totalTokens: s.totalTokensUsed,
      avgCompletionTokens: s.avgCompletionTokens,
      fill: MODEL_COLORS[s.modelId] || '#6b7280',
    }));
  };

  // Prepare radar chart data
  const getRadarData = () => {
    if (!fullResult) return [];
    const categories = fullResult.detailedResults.map(d => d.category);
    return categories.map(cat => {
      const entry: any = { category: cat };
      const promptData = fullResult.detailedResults.find(d => d.category === cat);
      if (promptData) {
        promptData.results.forEach(r => {
          if (r.success) {
            // Normalize: lower response time = higher score (invert)
            entry[r.modelName] = r.responseTimeMs > 0 ? Math.round(10000 / r.responseTimeMs * 100) / 100 : 0;
          } else {
            entry[r.modelName] = 0;
          }
        });
      }
      return entry;
    });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
        >
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <FlaskConical className="h-7 w-7 text-blue-600" />
              LLM Benchmark
            </h1>
            <p className="text-gray-500 mt-1">Compare performance and efficiency across different LLM models</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setActiveTab('run'); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'run' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Run Benchmark
            </button>
            <button
              onClick={() => { setActiveTab('results'); loadPastResults(); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'results' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Past Results
            </button>
          </div>
        </motion.div>

        {activeTab === 'run' && (
          <>
            {/* Configuration Panel */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"
            >
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Configuration</h2>

              {/* Benchmark Type */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">Benchmark Type</label>
                <div className="flex gap-3">
                  <button
                    onClick={() => setBenchmarkType('quick')}
                    className={`flex-1 p-3 rounded-lg border-2 transition-all text-left ${
                      benchmarkType === 'quick'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Zap className="h-4 w-4 text-blue-600" />
                      <span className="font-medium text-sm">Quick Benchmark</span>
                    </div>
                    <p className="text-xs text-gray-500">Single prompt, all selected models</p>
                  </button>
                  <button
                    onClick={() => setBenchmarkType('full')}
                    className={`flex-1 p-3 rounded-lg border-2 transition-all text-left ${
                      benchmarkType === 'full'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <BarChart3 className="h-4 w-4 text-blue-600" />
                      <span className="font-medium text-sm">Full Suite</span>
                    </div>
                    <p className="text-xs text-gray-500">5 task categories across all models</p>
                  </button>
                </div>
              </div>

              {/* Model Selection */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">Select Models</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {models.map(model => (
                    <button
                      key={model.id}
                      onClick={() => toggleModel(model.id)}
                      className={`flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${
                        selectedModels.includes(model.id)
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: MODEL_COLORS[model.id] || '#6b7280' }}
                      />
                      <div className="text-left">
                        <p className="text-sm font-medium text-gray-900">{model.name}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${PROVIDER_BADGES[model.provider]?.bg} ${PROVIDER_BADGES[model.provider]?.text}`}>
                          {model.provider}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Prompt (Quick mode) */}
              {benchmarkType === 'quick' && (
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Custom Prompt (optional)
                  </label>
                  <textarea
                    value={customPrompt}
                    onChange={e => setCustomPrompt(e.target.value)}
                    placeholder="Enter a custom prompt or leave empty for default..."
                    className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                    rows={3}
                  />
                </div>
              )}

              {/* Run Button */}
              <button
                onClick={runBenchmark}
                disabled={loading || selectedModels.length === 0}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Running Benchmark...
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5" />
                    Run {benchmarkType === 'quick' ? 'Quick' : 'Full'} Benchmark
                  </>
                )}
              </button>
            </motion.div>

            {/* Quick Benchmark Results */}
            {quickResult && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Prompt Used */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Prompt Used</h3>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap bg-gray-50 p-4 rounded-lg border border-gray-100">
                    {quickResult.prompt}
                  </p>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-50 rounded-lg">
                        <Timer className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Fastest Response</p>
                        <p className="text-lg font-bold text-gray-900">
                          {Math.min(...quickResult.results.filter((r: SingleResult) => r.success).map((r: SingleResult) => r.responseTimeMs))}ms
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-50 rounded-lg">
                        <Zap className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Highest Throughput</p>
                        <p className="text-lg font-bold text-gray-900">
                          {Math.max(...quickResult.results.filter((r: SingleResult) => r.success).map((r: SingleResult) => r.tokensPerSecond))} tok/s
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-purple-50 rounded-lg">
                        <Cpu className="h-5 w-5 text-purple-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Models Tested</p>
                        <p className="text-lg font-bold text-gray-900">{quickResult.results.length}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Response Time Chart */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Clock className="h-5 w-5 text-gray-500" />
                    Response Time (ms)
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={getQuickChartData()} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" />
                        <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
                        <Tooltip
                          formatter={(value: number) => [`${value} ms`, 'Response Time']}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
                        />
                        <Bar dataKey="responseTime" radius={[0, 4, 4, 0]}>
                          {getQuickChartData().map((entry: any, index: number) => (
                            <motion.rect key={index} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Tokens/Second Chart */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Activity className="h-5 w-5 text-gray-500" />
                    Tokens per Second (Throughput)
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={getQuickChartData()} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" />
                        <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
                        <Tooltip
                          formatter={(value: number) => [`${value} tok/s`, 'Throughput']}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
                        />
                        <Bar dataKey="tokensPerSecond" radius={[0, 4, 4, 0]}>
                          {getQuickChartData().map((entry: any, index: number) => (
                            <motion.rect key={index} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Detailed Results Table */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Detailed Results</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-3 px-4 font-medium text-gray-500">Model</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-500">Provider</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-500">Response Time</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-500">Tokens Used</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-500">Tok/s</th>
                          <th className="text-center py-3 px-4 font-medium text-gray-500">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {quickResult.results.map((r: SingleResult, i: number) => (
                          <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: MODEL_COLORS[r.modelId] || '#6b7280' }} />
                                <span className="font-medium text-gray-900">{r.modelName}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className={`text-xs px-2 py-1 rounded-full ${PROVIDER_BADGES[r.provider]?.bg} ${PROVIDER_BADGES[r.provider]?.text}`}>
                                {r.provider}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-gray-900">{r.responseTimeMs}ms</td>
                            <td className="py-3 px-4 text-right font-mono text-gray-900">{r.tokensUsed}</td>
                            <td className="py-3 px-4 text-right font-mono text-gray-900">{r.tokensPerSecond}</td>
                            <td className="py-3 px-4 text-center">
                              {r.success ? (
                                <CheckCircle className="h-5 w-5 text-green-500 inline" />
                              ) : (
                                <XCircle className="h-5 w-5 text-red-500 inline" />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Model Responses */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Model Responses</h3>
                  <div className="space-y-4">
                    {quickResult.results.filter((r: SingleResult) => r.success).map((r: SingleResult, i: number) => (
                      <div key={i} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: MODEL_COLORS[r.modelId] || '#6b7280' }} />
                          <span className="font-medium text-gray-900">{r.modelName}</span>
                          <span className="text-xs text-gray-400 ml-auto">{r.responseTimeMs}ms</span>
                        </div>
                        <p className="text-sm text-gray-700 whitespace-pre-wrap bg-gray-50 p-3 rounded-lg">{r.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Full Benchmark Results */}
            {fullResult && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Summary Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-50 rounded-lg">
                        <Cpu className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Models Tested</p>
                        <p className="text-lg font-bold text-gray-900">{fullResult.modelsCount}</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-50 rounded-lg">
                        <FlaskConical className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Test Prompts</p>
                        <p className="text-lg font-bold text-gray-900">{fullResult.promptsCount}</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-purple-50 rounded-lg">
                        <Timer className="h-5 w-5 text-purple-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Fastest Avg</p>
                        <p className="text-lg font-bold text-gray-900">
                          {Math.min(...fullResult.modelSummaries.filter(s => s.avgResponseTimeMs > 0).map(s => s.avgResponseTimeMs))}ms
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-yellow-50 rounded-lg">
                        <Zap className="h-5 w-5 text-yellow-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Best Throughput</p>
                        <p className="text-lg font-bold text-gray-900">
                          {Math.max(...fullResult.modelSummaries.map(s => s.avgTokensPerSecond))} tok/s
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Average Response Time Chart */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Clock className="h-5 w-5 text-gray-500" />
                    Average Response Time (ms)
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={getFullSummaryChartData()} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" />
                        <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} />
                        <Tooltip
                          formatter={(value: number) => [`${value} ms`, 'Avg Response Time']}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
                        />
                        <Bar dataKey="avgResponseTime" radius={[0, 4, 4, 0]}>
                          {getFullSummaryChartData().map((entry: any, index: number) => (
                            <motion.rect key={index} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Throughput Chart */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Activity className="h-5 w-5 text-gray-500" />
                    Average Tokens per Second (Throughput)
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={getFullSummaryChartData()} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" />
                        <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} />
                        <Tooltip
                          formatter={(value: number) => [`${value} tok/s`, 'Avg Throughput']}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
                        />
                        <Bar dataKey="avgTokensPerSec" radius={[0, 4, 4, 0]}>
                          {getFullSummaryChartData().map((entry: any, index: number) => (
                            <motion.rect key={index} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Radar Chart - Performance across categories */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-gray-500" />
                    Performance by Task Category (Speed Score)
                  </h3>
                  <div className="h-96">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={getRadarData()}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="category" tick={{ fontSize: 11 }} />
                        <PolarRadiusAxis tick={{ fontSize: 10 }} />
                        {fullResult.modelSummaries.map(s => (
                          <Radar
                            key={s.modelId}
                            name={s.modelName}
                            dataKey={s.modelName}
                            stroke={MODEL_COLORS[s.modelId] || '#6b7280'}
                            fill={MODEL_COLORS[s.modelId] || '#6b7280'}
                            fillOpacity={0.15}
                          />
                        ))}
                        <Legend />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Summary Table */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Model Summary</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-3 px-4 font-medium text-gray-500">Model</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-500">Provider</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-500">Success</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-500">Avg Response</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-500">Avg Tok/s</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-500">Total Tokens</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fullResult.modelSummaries.map((s, i) => (
                          <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: MODEL_COLORS[s.modelId] || '#6b7280' }} />
                                <span className="font-medium text-gray-900">{s.modelName}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className={`text-xs px-2 py-1 rounded-full ${PROVIDER_BADGES[s.provider]?.bg} ${PROVIDER_BADGES[s.provider]?.text}`}>
                                {s.provider}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-gray-900">{s.successRate}</td>
                            <td className="py-3 px-4 text-right font-mono text-gray-900">{s.avgResponseTimeMs}ms</td>
                            <td className="py-3 px-4 text-right font-mono text-gray-900">{s.avgTokensPerSecond}</td>
                            <td className="py-3 px-4 text-right font-mono text-gray-900">{s.totalTokensUsed}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Detailed Per-Prompt Results */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Per-Task Breakdown</h3>
                  <div className="space-y-3">
                    {fullResult.detailedResults.map((promptResult, i) => (
                      <div key={i} className="border border-gray-200 rounded-lg">
                        <button
                          onClick={() => togglePromptExpand(promptResult.promptId)}
                          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded-full">
                              {promptResult.category}
                            </span>
                            <span className="text-sm text-gray-600 whitespace-pre-wrap">
                              {promptResult.prompt}
                            </span>
                          </div>
                          {expandedPrompts[promptResult.promptId] ? (
                            <ChevronUp className="h-4 w-4 text-gray-400" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-gray-400" />
                          )}
                        </button>
                        {expandedPrompts[promptResult.promptId] && (
                          <div className="border-t border-gray-200 p-4">
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="border-b border-gray-100">
                                    <th className="text-left py-2 px-3 font-medium text-gray-500">Model</th>
                                    <th className="text-right py-2 px-3 font-medium text-gray-500">Time</th>
                                    <th className="text-right py-2 px-3 font-medium text-gray-500">Tokens</th>
                                    <th className="text-right py-2 px-3 font-medium text-gray-500">Tok/s</th>
                                    <th className="text-center py-2 px-3 font-medium text-gray-500">Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {promptResult.results.map((r, j) => (
                                    <tr key={j} className="border-b border-gray-50">
                                      <td className="py-2 px-3">
                                        <div className="flex items-center gap-2">
                                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: MODEL_COLORS[r.modelId] || '#6b7280' }} />
                                          <span className="text-gray-900">{r.modelName}</span>
                                        </div>
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono">{r.responseTimeMs}ms</td>
                                      <td className="py-2 px-3 text-right font-mono">{r.tokensUsed}</td>
                                      <td className="py-2 px-3 text-right font-mono">{r.tokensPerSecond}</td>
                                      <td className="py-2 px-3 text-center">
                                        {r.success ? (
                                          <CheckCircle className="h-4 w-4 text-green-500 inline" />
                                        ) : (
                                          <XCircle className="h-4 w-4 text-red-500 inline" />
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <div className="mt-4 space-y-3">
                              {promptResult.results.filter(r => r.success).map((r, k) => (
                                <div key={k} className="bg-gray-50 rounded-lg p-3">
                                  <div className="flex items-center gap-2 mb-1">
                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: MODEL_COLORS[r.modelId] || '#6b7280' }} />
                                    <span className="text-xs font-medium text-gray-700">{r.modelName}</span>
                                  </div>
                                  <p className="text-xs text-gray-600 whitespace-pre-wrap">{r.content}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </>
        )}

        {/* Past Results Tab */}
        {activeTab === 'results' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {pastResults.length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                <FlaskConical className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Benchmark Results Yet</h3>
                <p className="text-gray-500 mb-4">Run your first benchmark to see results here.</p>
                <button
                  onClick={() => setActiveTab('run')}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                >
                  Run Benchmark
                </button>
              </div>
            ) : (
              pastResults.map((result, i) => (
                <div key={i} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-semibold text-gray-900">Benchmark #{result.benchmarkId}</h3>
                      <p className="text-xs text-gray-500">
                        {new Date(result.startTime).toLocaleString()} - {result.modelsCount} models, {result.promptsCount} prompts
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-2 px-3 font-medium text-gray-500">Model</th>
                          <th className="text-right py-2 px-3 font-medium text-gray-500">Success</th>
                          <th className="text-right py-2 px-3 font-medium text-gray-500">Avg Response</th>
                          <th className="text-right py-2 px-3 font-medium text-gray-500">Avg Tok/s</th>
                          <th className="text-right py-2 px-3 font-medium text-gray-500">Total Tokens</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.modelSummaries.map((s, j) => (
                          <tr key={j} className="border-b border-gray-50">
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: MODEL_COLORS[s.modelId] || '#6b7280' }} />
                                <span className="text-gray-900">{s.modelName}</span>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right font-mono">{s.successRate}</td>
                            <td className="py-2 px-3 text-right font-mono">{s.avgResponseTimeMs}ms</td>
                            <td className="py-2 px-3 text-right font-mono">{s.avgTokensPerSecond}</td>
                            <td className="py-2 px-3 text-right font-mono">{s.totalTokensUsed}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </motion.div>
        )}
      </div>
    </DashboardLayout>
  );
};
