import OpenAI from 'openai';
import { GoogleGenAI } from "@google/genai";
import { logger } from '../utils/logger.js';

// Initialize AI clients
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// VLLM on runpod Qwen/Qwen3-4B-Instruct-2507 nonthinking fast
const selfHostedLLM = new OpenAI({
  apiKey: 'sk-7095a12c2rzm28',
  baseURL: 'https://7095a12c2rzm28-8000.proxy.runpod.net/v1'
});

// //Lightning AI server Qwen 8b thinking model, slow but accurate
// const selfHostedLLM = new OpenAI({
//   apiKey: 'c43c67e577056fbeaf5ab8cfe03262d1',
//   baseURL: 'https://5000-01kh4hk3ny5psz5zkwd5jvyz7b.cloudspaces.litng.ai/v1'
// });

const genAI = new GoogleGenAI({ apiKey: process.env.GOOGLE_AI_API_KEY });

// Groq Cloud (OpenAI-compatible)
const groqClient = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1'
});

// Default benchmark prompts tailored for RAG-based business chatbot use case
const DEFAULT_PROMPTS = [
  {
    id: 'rag_context_qa',
    category: 'RAG Context Q&A',
    prompt: `Based on the following company information, answer the customer's question accurately and concisely.

Company Context: "Our return policy allows customers to return any unused product within 30 days of purchase. Items must be in original packaging. Refunds are processed within 5-7 business days after we receive the returned item. Shipping costs for returns are covered by the customer unless the item was defective."

Customer Question: "I bought a product 2 weeks ago and want to return it. Will I get my shipping cost back?"`,
  },
  {
    id: 'no_context_handling',
    category: 'Hallucination Resistance',
    prompt: `You are a helpful AI assistant for a business. You should provide accurate responses based ONLY on the company's documentation provided below.

Company Context: "We offer three subscription plans: Basic ($9/month), Pro ($29/month), and Enterprise (custom pricing). All plans include email support."

Customer Question: "What is the phone number for your customer service team?"

If you don't have the information, politely say so.`,
  },
  {
    id: 'multilingual_response',
    category: 'Multilingual Support',
    prompt: `You are a customer support chatbot. Respond to the following message in Hindi. Keep the response professional and helpful.

Company Context: "Our store hours are Monday to Friday, 9 AM to 6 PM. We are closed on weekends and public holidays."

Customer Message: "आपकी दुकान कब खुलती है?"`,
  },
  {
    id: 'complex_doc_qa',
    category: 'Complex Document Q&A',
    prompt: `Based on the following product documentation, answer the customer's question in a clear and helpful manner.

Product Documentation: "The SmartHome Hub X200 supports up to 50 connected devices simultaneously. It is compatible with WiFi 6, Zigbee, and Z-Wave protocols. Setup requires downloading the SmartHome app (iOS 14+ or Android 11+). The device requires a 2.4GHz WiFi network for initial setup, but operates on both 2.4GHz and 5GHz bands afterward. Factory reset can be performed by holding the reset button for 10 seconds."

Customer Question: "I have an older Android 9 phone. Can I set up the SmartHome Hub with it? Also, how many devices can I connect?"`,
  },
  {
    id: 'professional_tone',
    category: 'Professional Tone & Empathy',
    prompt: `You are a customer support chatbot for an e-commerce business. Respond professionally with empathy to this frustrated customer.

Company Context: "Orders typically ship within 2-3 business days. Express shipping (1 day) is available for $15 extra. Tracking numbers are sent via email once the order ships."

Customer Message: "I ordered something 5 days ago and still haven't received any shipping confirmation. This is ridiculous! I needed this for my daughter's birthday tomorrow!"`,
  },
];

// Models to benchmark
const BENCHMARK_MODELS = [
  // {
  //   id: 'gpt-3.5-turbo',
  //   name: 'GPT-3.5 Turbo',
  //   provider: 'openai',
  //   model: 'gpt-3.5-turbo',
  // },
  // {
  //   id: 'gpt-4o-mini',
  //   name: 'GPT-4o Mini',
  //   provider: 'openai',
  //   model: 'gpt-4o-mini',
  // },
  // {
  //   id: 'gemini-2.0-flash',
  //   name: 'Gemini 2.0 Flash',
  //   provider: 'gemini',
  //   model: 'gemini-2.0-flash',
  // },
  // {
  //   id: 'gemini-2.0-flash-lite',
  //   name: 'Gemini 2.0 Flash Lite',
  //   provider: 'gemini',
  //   model: 'gemini-2.0-flash-lite',
  // },
  {
    id: 'qwen3-8b',
    name: 'Qwen3-8B (Self-Hosted)',
    provider: 'self-hosted',
    model: 'Qwen/Qwen3-4B-Instruct-2507',
  },
  {
    id: 'llama-3.1-8b-instant',
    name: 'Llama 3.1 8B Instant',
    provider: 'groq',
    model: 'llama-3.1-8b-instant',
  },
  {
    id: 'compound-mini',
    name: 'Groq Compound Mini',
    provider: 'groq',
    model: 'groq/compound-mini',
  },
  {
    id: 'allam-2-7b',
    name: 'Allam 2 7B',
    provider: 'groq',
    model: 'allam-2-7b',
  },
];

export class BenchmarkService {
  constructor() {
    this.results = [];
  }

  // Run a single model benchmark with a given prompt
  async benchmarkSingleModel(modelConfig, prompt) {
    const startTime = Date.now();
    let response = null;
    let error = null;
    let tokensUsed = 0;
    let promptTokens = 0;
    let completionTokens = 0;
    let content = '';

    try {
      if (modelConfig.provider === 'openai') {
        const result = await openai.chat.completions.create({
          model: modelConfig.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 500,
        });
        content = result.choices[0].message.content;
        tokensUsed = result.usage?.total_tokens || 0;
        promptTokens = result.usage?.prompt_tokens || 0;
        completionTokens = result.usage?.completion_tokens || 0;
      } else if (modelConfig.provider === 'gemini') {
        const result = await genAI.models.generateContent({
          model: modelConfig.model,
          contents: prompt,
        });
        content = result.text || '';
        // Gemini doesn't always return token counts, estimate
        promptTokens = Math.ceil(prompt.length / 4);
        completionTokens = Math.ceil(content.length / 4);
        tokensUsed = promptTokens + completionTokens;
      } else if (modelConfig.provider === 'self-hosted') {
        const result = await selfHostedLLM.chat.completions.create({
          model: modelConfig.model,
          messages: [{ role: 'user', content: prompt }],
        });
        content = result.choices[0].message.content;
        tokensUsed = result.usage?.total_tokens || 0;
        promptTokens = result.usage?.prompt_tokens || 0;
        completionTokens = result.usage?.completion_tokens || 0;
      } else if (modelConfig.provider === 'groq') {
        const result = await groqClient.chat.completions.create({
          model: modelConfig.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 500,
        });
        content = result.choices[0].message.content;
        tokensUsed = result.usage?.total_tokens || 0;
        promptTokens = result.usage?.prompt_tokens || 0;
        completionTokens = result.usage?.completion_tokens || 0;
      }
    } catch (err) {
      error = err.message;
      logger.error(`Benchmark error for ${modelConfig.name}: ${err.message}`, {
        status: err.status,
        code: err.code,
        type: err.type,
      });
    }

    const endTime = Date.now();
    const responseTimeMs = endTime - startTime;
    const responseTimeSec = responseTimeMs / 1000;
    const tokensPerSecond = completionTokens > 0 ? (completionTokens / responseTimeSec).toFixed(2) : 0;

    return {
      modelId: modelConfig.id,
      modelName: modelConfig.name,
      provider: modelConfig.provider,
      responseTimeMs,
      responseTimeSec: parseFloat(responseTimeSec.toFixed(3)),
      tokensUsed,
      promptTokens,
      completionTokens,
      tokensPerSecond: parseFloat(tokensPerSecond),
      contentLength: content.length,
      content: content.substring(0, 500), // Truncate for storage
      error,
      success: !error,
    };
  }

  // Run benchmark across all models for a single prompt
  async benchmarkAllModels(prompt, selectedModels = null) {
    const models = selectedModels
      ? BENCHMARK_MODELS.filter(m => selectedModels.includes(m.id))
      : BENCHMARK_MODELS;

    const results = [];
    for (const model of models) {
      logger.info(`Benchmarking ${model.name}...`);
      const result = await this.benchmarkSingleModel(model, prompt);
      results.push(result);
    }

    return results;
  }

  // Run full benchmark suite (all prompts x all models)
  async runFullBenchmark(selectedModels = null, customPrompts = null) {
    const prompts = customPrompts || DEFAULT_PROMPTS;
    const models = selectedModels
      ? BENCHMARK_MODELS.filter(m => selectedModels.includes(m.id))
      : BENCHMARK_MODELS;

    const benchmarkId = `bench_${Date.now()}`;
    const startTime = new Date().toISOString();
    const allResults = [];

    for (const promptConfig of prompts) {
      const promptResults = [];
      for (const model of models) {
        logger.info(`Benchmarking ${model.name} with "${promptConfig.category}"...`);
        const result = await this.benchmarkSingleModel(model, promptConfig.prompt);
        promptResults.push({
          ...result,
          promptId: promptConfig.id,
          promptCategory: promptConfig.category,
          prompt: promptConfig.prompt,
        });
      }
      allResults.push({
        promptId: promptConfig.id,
        category: promptConfig.category,
        prompt: promptConfig.prompt,
        results: promptResults,
      });
    }

    // Compute summary statistics per model
    const modelSummaries = models.map(model => {
      const modelResults = allResults
        .flatMap(p => p.results)
        .filter(r => r.modelId === model.id && r.success);

      const successCount = modelResults.length;
      const totalPrompts = prompts.length;
      const avgResponseTime = successCount > 0
        ? parseFloat((modelResults.reduce((s, r) => s + r.responseTimeMs, 0) / successCount).toFixed(0))
        : 0;
      const avgTokensPerSecond = successCount > 0
        ? parseFloat((modelResults.reduce((s, r) => s + r.tokensPerSecond, 0) / successCount).toFixed(2))
        : 0;
      const totalTokens = modelResults.reduce((s, r) => s + r.tokensUsed, 0);
      const avgCompletionTokens = successCount > 0
        ? parseFloat((modelResults.reduce((s, r) => s + r.completionTokens, 0) / successCount).toFixed(0))
        : 0;

      return {
        modelId: model.id,
        modelName: model.name,
        provider: model.provider,
        successRate: `${successCount}/${totalPrompts}`,
        successCount,
        totalPrompts,
        avgResponseTimeMs: avgResponseTime,
        avgTokensPerSecond,
        totalTokensUsed: totalTokens,
        avgCompletionTokens,
      };
    });

    const benchmark = {
      benchmarkId,
      startTime,
      endTime: new Date().toISOString(),
      modelsCount: models.length,
      promptsCount: prompts.length,
      modelSummaries,
      detailedResults: allResults,
    };

    // Store latest result in memory
    this.results.push(benchmark);
    // Keep only last 10 benchmarks
    if (this.results.length > 10) {
      this.results = this.results.slice(-10);
    }

    return benchmark;
  }

  // Get available models for benchmarking
  getAvailableModels() {
    return BENCHMARK_MODELS;
  }

  // Get default prompts
  getDefaultPrompts() {
    return DEFAULT_PROMPTS;
  }

  // Get stored benchmark results
  getStoredResults() {
    return this.results;
  }

  // Quick benchmark - single prompt, all models
  async quickBenchmark(prompt, selectedModels = null) {
    const models = selectedModels
      ? BENCHMARK_MODELS.filter(m => selectedModels.includes(m.id))
      : BENCHMARK_MODELS;

    const results = [];
    for (const model of models) {
      const result = await this.benchmarkSingleModel(model, prompt);
      results.push(result);
    }

    return {
      benchmarkId: `quick_${Date.now()}`,
      timestamp: new Date().toISOString(),
      prompt,
      results,
    };
  }
}

export const benchmarkService = new BenchmarkService();
