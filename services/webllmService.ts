
import * as webllm from "@mlc-ai/web-llm";

// Initialize the WebLLM engine
let engine: webllm.MLCEngineInterface | null = null;
let isInitializing = false;
let initializationProgress = "";

// Use the smallest, fastest model for optimal performance
// Qwen2-0.5B is the smallest available model at ~400MB
const MODEL_ID = "Qwen2-0.5B-Instruct-q4f16_1-MLC";

// Model size comparison (smaller = faster loading):
// "Qwen2-0.5B-Instruct-q4f16_1-MLC" - ~400MB, extremely fast ⭐ CURRENT
// "TinyLlama-1.1B-Chat-v0.4-q4f16_1-MLC" - ~700MB, very fast
// "Phi-3-mini-4k-instruct-q4f16_1-MLC" - ~2.4GB, good balance but slower
// "Llama-3.2-3B-Instruct-q4f32_1-MLC" - ~3GB, high quality but very slow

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
    // Use faster memory allocation
    wasmUrl: undefined, // Let it use the default optimized WASM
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

// Start preloading immediately when the service is imported
// This happens in the background while the UI loads
setTimeout(() => {
  preloadModel().catch(error => {
    console.warn("Background model preload failed:", error);
  });
}, 100); // Small delay to not block initial page render
/**
 * Art-direction toggle for ASCII art generation.
 * `true`: Slower, higher-quality results (allows the model to "think").
 * `false`: Faster, potentially lower-quality results (skips thinking).
 */
const ENABLE_THINKING_FOR_ASCII_ART = false;

/**
 * Art-direction toggle for blocky ASCII text generation.
 * `true`: Generates both creative art and blocky text for the topic name.
 * `false`: Generates only the creative ASCII art.
 */
const ENABLE_ASCII_TEXT_GENERATION = false;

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
  const artPromptPart = `1. "art": meta ASCII visualization of the word "${topic}":
  - Palette: │─┌┐└┘├┤┬┴┼►◄▲▼○●◐◑░▒▓█▀▄■□▪▫★☆♦♠♣♥⟨⟩/\\_|
  - Shape mirrors concept - make the visual form embody the word's essence
  - Examples: 
    * "explosion" → radiating lines from center
    * "hierarchy" → pyramid structure
    * "flow" → curved directional lines
  - Return as single string with \\n for line breaks`;

  const keysDescription = `one key: "art"`;
  const promptBody = artPromptPart;

  const prompt = `For "${topic}", create a JSON object with ${keysDescription}.
${promptBody}

Return ONLY the raw JSON object, no additional text. The response must start with "{" and end with "}" and contain only the art property.`;

  const maxRetries = 2;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const llmEngine = await initializeEngine();
      
      const messages: webllm.ChatCompletionMessageParam[] = [
        { role: "user", content: prompt }
      ];

      const response = await llmEngine.chat.completions.create({
        messages,
        temperature: 0.7,
        max_tokens: 500,
      });

      let jsonStr = response.choices[0]?.message?.content?.trim() || "";
      
      // Debug logging
      console.log(`Attempt ${attempt}/${maxRetries} - Raw API response:`, jsonStr);
      
      // Remove any markdown code fences if present
      const fenceRegex = /^```(?:json)?\s*\n?(.*?)\n?\s*```$/s;
      const match = jsonStr.match(fenceRegex);
      if (match && match[1]) {
        jsonStr = match[1].trim();
      }

      // Ensure the string starts with { and ends with }
      if (!jsonStr.startsWith('{') || !jsonStr.endsWith('}')) {
        throw new Error('Response is not a valid JSON object');
      }

      const parsedData = JSON.parse(jsonStr) as AsciiArtData;
      
      // Validate the response structure
      if (typeof parsedData.art !== 'string' || parsedData.art.trim().length === 0) {
        throw new Error('Invalid or empty ASCII art in response');
      }
      
      // If we get here, the validation passed
      const result: AsciiArtData = {
        art: parsedData.art,
      };

      if (ENABLE_ASCII_TEXT_GENERATION && parsedData.text) {
        result.text = parsedData.text;
      }
      
      return result;

    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Unknown error occurred');
      console.warn(`Attempt ${attempt}/${maxRetries} failed:`, lastError.message);
      
      if (attempt === maxRetries) {
        console.error('All retry attempts failed for ASCII art generation');
        throw new Error(`Could not generate ASCII art after ${maxRetries} attempts: ${lastError.message}`);
      }
      // Continue to next attempt
    }
  }

  // This should never be reached, but just in case
  throw lastError || new Error('All retry attempts failed');
}
