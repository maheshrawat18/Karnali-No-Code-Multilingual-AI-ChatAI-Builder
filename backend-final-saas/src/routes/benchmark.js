import express from 'express';
import { benchmarkService } from '../services/benchmarkService.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// GET /api/benchmark/models - Get available models for benchmarking
router.get('/models', (req, res) => {
  try {
    const models = benchmarkService.getAvailableModels();
    res.json({ success: true, data: models });
  } catch (error) {
    logger.error('Error fetching benchmark models:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch models' });
  }
});

// GET /api/benchmark/prompts - Get default benchmark prompts
router.get('/prompts', (req, res) => {
  try {
    const prompts = benchmarkService.getDefaultPrompts();
    res.json({ success: true, data: prompts });
  } catch (error) {
    logger.error('Error fetching benchmark prompts:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch prompts' });
  }
});

// POST /api/benchmark/quick - Run a quick benchmark (single prompt, selected models)
router.post('/quick', async (req, res) => {
  try {
    const { prompt, selectedModels } = req.body;
    if (!prompt) {
      return res.status(400).json({ success: false, message: 'Prompt is required' });
    }

    logger.info('Starting quick benchmark...');
    const result = await benchmarkService.quickBenchmark(prompt, selectedModels);
    logger.info('Quick benchmark completed');

    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Quick benchmark failed:', error);
    res.status(500).json({ success: false, message: 'Benchmark failed: ' + error.message });
  }
});

// POST /api/benchmark/full - Run full benchmark suite (all prompts x selected models)
router.post('/full', async (req, res) => {
  try {
    const { selectedModels, customPrompts } = req.body;

    logger.info('Starting full benchmark suite...');
    const result = await benchmarkService.runFullBenchmark(selectedModels, customPrompts);
    logger.info('Full benchmark suite completed');

    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Full benchmark failed:', error);
    res.status(500).json({ success: false, message: 'Benchmark failed: ' + error.message });
  }
});

// GET /api/benchmark/results - Get stored benchmark results
router.get('/results', (req, res) => {
  try {
    const results = benchmarkService.getStoredResults();
    res.json({ success: true, data: results });
  } catch (error) {
    logger.error('Error fetching benchmark results:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch results' });
  }
});

export default router;
