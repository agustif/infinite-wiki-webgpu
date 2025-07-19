
import * as webllm from "@mlc-ai/web-llm";

// Initialize the WebLLM engine
let engine: webllm.MLCEngineInterface | null = null;
let isInitializing = false;
let initializationProgress = "";

// Start with the smallest model to avoid memory issues
let MODEL_ID = "Qwen2-0.5B-Instruct-q4f16_1-MLC";

// Function to change the model and reinitialize
export async function changeModel(newModelId: string): Promise<void> {
  console.log(`Switching from ${MODEL_ID} to ${newModelId}`);
  
  // Clean up existing engine
  if (engine) {
    try {
      if (typeof engine.unload === 'function') {
        await engine.unload();
      }
    } catch (error) {
      console.warn("Error unloading previous model:", error);
    }
    engine = null;
  }
  
  // Reset preload promise
  preloadPromise = null;
  
  // Update model ID
  MODEL_ID = newModelId;
  
  // Initialize new model
  await initializeEngine();
}

// Function to get current model ID
export function getCurrentModel(): string {
  return MODEL_ID;
}

// Model comparison for ASCII art (size vs quality):
// "Llama-3.2-1B-Instruct-q4f16_1-MLC" - ~800MB, excellent balance ⭐ CURRENT
// "gemma-2-2b-it-q4f16_1-MLC" - ~1.6GB, very creative but slower
// "Phi-3-mini-4k-instruct-q4f32_1-MLC" - ~2.2GB, best quality but slow
// "TinyLlama-1.1B-Chat-v0.4-q4f16_1-MLC" - ~700MB, fast but limited creativity
// "Qwen2-0.5B-Instruct-q4f16_1-MLC" - ~400MB, very fast but poor creativity

// Quantization levels explained:
// q4f16 = 4-bit weights, 16-bit activations (good balance)
// q4f32 = 4-bit weights, 32-bit activations (better quality, larger)
// q8f16 = 8-bit weights, 16-bit activations (much larger, best quality)

// Callbacks for loading state
const loadingCallbacks: Array<(isLoading: boolean, progress: string) => void> = [];

export function onLoadingStateChange(callback: (isLoading: boolean, progress: string) => void) {
  loadingCallbacks.push(callback);
  // Immediately call with current state
  callback(isInitializing, initializationProgress);
}

function notifyLoadingState(isLoading: boolean, progress: string) {
  isInitializing = isLoading;
  initializationProgress = progress;
  loadingCallbacks.forEach(callback => callback(isLoading, progress));
}

async function initializeEngine(): Promise<webllm.MLCEngineInterface> {
  if (engine) return engine;

  console.log("Initializing WebLLM engine...");
  notifyLoadingState(true, "Initializing WebLLM engine...");

  engine = await webllm.CreateMLCEngine(MODEL_ID, {
    initProgressCallback: (report: webllm.InitProgressReport) => {
      console.log(`Loading model: ${report.text}`);
      notifyLoadingState(true, report.text);
    },
    // Performance optimizations
    logLevel: "WARN", // Reduce logging overhead
  });

  console.log("WebLLM engine initialized successfully");
  notifyLoadingState(false, "");
  return engine;
}

// Preload the engine as soon as the module loads (background initialization)
let preloadPromise: Promise<webllm.MLCEngineInterface> | null = null;

export function preloadModel(): Promise<webllm.MLCEngineInterface> {
  if (!preloadPromise) {
    preloadPromise = initializeEngine();
  }
  return preloadPromise;
}

// Enhanced preloading with better caching
export async function downloadModelToCache(): Promise<void> {
  try {
    notifyLoadingState(true, "Pre-downloading model files to cache...");

    // Force download by creating and immediately destroying an engine
    const tempEngine = await webllm.CreateMLCEngine(MODEL_ID, {
      initProgressCallback: (report: webllm.InitProgressReport) => {
        console.log(`Pre-downloading: ${report.text}`);
        notifyLoadingState(true, `Pre-downloading: ${report.text}`);
      },
      logLevel: "WARN",
    });

    // Clean up the temporary engine
    if (tempEngine && typeof tempEngine.unload === 'function') {
      await tempEngine.unload();
    }

    notifyLoadingState(false, "Model cached successfully!");
    console.log("Model successfully pre-downloaded and cached");
  } catch (error) {
    console.error("Failed to pre-download model:", error);
    notifyLoadingState(false, "");
    throw error;
  }
}

// Start preloading immediately when the service is imported
// This happens in the background while the UI loads
setTimeout(() => {
  preloadModel().catch(error => {
    console.warn("Background model preload failed:", error);
    // If background preload fails, try the cache download approach
    downloadModelToCache().catch(cacheError => {
      console.warn("Cache download also failed:", cacheError);
    });
  });
}, 100); // Small delay to not block initial page render
// Removed unused configuration variables - keeping the implementation simple

export interface AsciiArtData {
  art: string;
  text?: string; // Text is now optional
}

/**
 * Streams a definition for a given topic using local WebLLM.
 * @param topic The word or term to define.
 * @returns An async generator that yields text chunks of the definition.
 */
export async function* streamDefinition(
  topic: string,
): AsyncGenerator<string, void, undefined> {
  const prompt = `Provide a concise, single-paragraph encyclopedia-style definition for the term: "${topic}". Be informative and neutral. Do not use markdown, titles, or any special formatting. Respond with only the text of the definition itself.`;

  try {
    const llmEngine = await initializeEngine();

    const messages: webllm.ChatCompletionMessageParam[] = [
      { role: "user", content: prompt }
    ];

    const asyncChunkGenerator = await llmEngine.chat.completions.create({
      messages,
      temperature: 0.7,
      stream: true,
    });

    for await (const chunk of asyncChunkGenerator) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        yield delta;
      }
    }
  } catch (error) {
    console.error('Error streaming from WebLLM:', error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unknown error occurred.';
    yield `Error: Could not generate content for "${topic}". ${errorMessage}`;
    throw new Error(errorMessage);
  }
}

/**
 * Generates a single random word or concept using local WebLLM.
 * @returns A promise that resolves to a single random word.
 */
export async function getRandomWord(): Promise<string> {
  const prompt = `Generate a single, random, interesting English word or a two-word concept. It can be a noun, verb, adjective, or a proper noun. Respond with only the word or concept itself, with no extra text, punctuation, or formatting.`;

  try {
    const llmEngine = await initializeEngine();

    const messages: webllm.ChatCompletionMessageParam[] = [
      { role: "user", content: prompt }
    ];

    const response = await llmEngine.chat.completions.create({
      messages,
      temperature: 0.8,
      max_tokens: 10,
    });

    return response.choices[0]?.message?.content?.trim() || "mystery";
  } catch (error) {
    console.error('Error getting random word from WebLLM:', error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unknown error occurred.';
    throw new Error(`Could not get random word: ${errorMessage}`);
  }
}

/**
 * Generates ASCII art and optionally text for a given topic using local WebLLM.
 * @param topic The topic to generate art for.
 * @returns A promise that resolves to an object with art and optional text.
 */
export async function generateAsciiArt(topic: string): Promise<AsciiArtData> {
  // Simplified prompt that works better with smaller models
  const prompt = `Create ASCII art for "${topic}". Use these characters: ┌┐└┘│─├┤┬┴┼○●▲▼◄►★☆■□▪▫

Make it 3-5 lines tall and visually represent the concept. 

Example for "tree":
    ★
   /|\\
  / | \\
    |
   ---

Now create ASCII art for "${topic}":`;

  const maxRetries = 3;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const llmEngine = await initializeEngine();

      const messages: webllm.ChatCompletionMessageParam[] = [
        { role: "user", content: prompt }
      ];

      const response = await llmEngine.chat.completions.create({
        messages,
        temperature: 0.8,
        max_tokens: 300,
      });

      let artContent = response.choices[0]?.message?.content?.trim() || "";

      console.log(`ASCII Art Attempt ${attempt}/${maxRetries} - Raw response:`, artContent);

      // Clean up the response - remove any explanatory text
      const lines = artContent.split('\n');
      const artLines = lines.filter(line => {
        const trimmed = line.trim();
        // Keep lines that contain ASCII art characters or are empty (for spacing)
        return trimmed === '' || /[┌┐└┘│─├┤┬┴┼○●▲▼◄►★☆■□▪▫\/\\|_\-\+\*\(\)\[\]{}]/.test(trimmed);
      });

      let finalArt = artLines.join('\n').trim();

      // If we got something that looks like art, use it
      if (finalArt.length > 0) {
        return {
          art: finalArt
        };
      } else {
        throw new Error('No valid ASCII art found in response');
      }

    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Unknown error occurred');
      console.warn(`ASCII Art attempt ${attempt}/${maxRetries} failed:`, lastError.message);

      if (attempt === maxRetries) {
        console.error('All ASCII art attempts failed, creating fallback');
        // Create a simple fallback ASCII art
        return createFallbackAsciiArt(topic);
      }
    }
  }

  // This should never be reached, but just in case
  return createFallbackAsciiArt(topic);
}

/**
 * Creates a simple fallback ASCII art when generation fails
 */
function createFallbackAsciiArt(topic: string): AsciiArtData {
  const displayTopic = topic.length > 12 ? topic.substring(0, 9) + '...' : topic;
  const padding = Math.max(2, Math.floor((16 - displayTopic.length) / 2));
  const paddedTopic = ' '.repeat(padding) + displayTopic + ' '.repeat(padding);

  const art = `┌${'─'.repeat(paddedTopic.length)}┐
│${paddedTopic}│
└${'─'.repeat(paddedTopic.length)}┘`;

  return { art };
}
