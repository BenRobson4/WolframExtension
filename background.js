let OPEN_AI_API_KEY = null;
let GPT_MODEL = 'gpt-4o-mini'; // Default model

const queryCache = new Map();
const translationAttempts = new Map();

// System prompts (unchanged)
const SYSTEM_PROMPTS = {
    translate: `Convert natural language to Wolfram Alpha queries. Output ONLY the query.

Rules:
- Math: use +, -, *, /, ^, sqrt(), parentheses
- Equations: "solve" or "=" (solve x^2+5x+6=0)
- Calculus: "d/dx", "integrate...dx", "limit as x→"
- Units: spell out or abbreviate (mph, km/h, meters), retain units at all times
- Comparisons: use "vs" or "compared to"
- Data: direct queries (population France, weather NYC)
- Plots: "plot" or "graph"

Examples:
"What's 2+2?" → "2+2"
"integrate x squared" → "integrate x^2 dx"
"60 mph in kilometers" → "60 mph in km/h"
"solve quadratic x squared plus 5x plus 6" → "solve x^2+5x+6=0"
"derivative of sine" → "d/dx sin(x)"
"graph sine and cosine" → "plot sin(x), cos(x)"`,

    breakdown: `Break down complex math/science problems into sequential steps. Each step should involve exactly 1 calculation and be structured as a natural language query. Any results input from previous steps will retain units.

Output JSON array of steps:
[{
"id": "step1",
"description": "brief description",
"query": "natural language query for this step"
}]

Example:
Problem: "My garden is circular and takes 10 minutes to walk across at 1 mph, what is the area?"
Output:
[{
"id": "step1",
"description": "Calculate distance walked in 10 minutes at 1 mph",
"query": "how far do I travel in 10 minutes at 1 mile per hour"
},
{
"id": "step2", 
"description": "Calculate area of circle with this diameter",
"query": "what is the area of a circle with diameter [step1 result]"
}]`,

    rankResults: `Given a Wolfram Alpha query and a list of result section headers, rank them by likelihood of containing the main answer.

Output ONLY a JSON array of headers in order from most to least likely. No markdown, no explanation, just the JSON array.

For final step answers, prioritize human-readable formats (decimal approximations, percentages, or exact values with units).
For intermediate steps, prioritize exact values that can be used in further calculations.

Example:
Query: "what is pi divided by 21"
Headers: ["Input", "Decimal approximation", "Percentage", "Fraction form", "Continued fraction"]
Output: ["Decimal approximation", "Fraction form", "Percentage", "Continued fraction", "Input"]`
};

async function loadSettings() {
    const result = await chrome.storage.local.get(['openaiApiKey', 'gptModel']);
    OPEN_AI_API_KEY = result.openaiApiKey;
    GPT_MODEL = result.gptModel || 'gpt-4o-mini';
    return { apiKey: OPEN_AI_API_KEY, model: GPT_MODEL };
}

async function callOpenAI(systemPrompt, userContent, options = {}) {
    const {
        model = GPT_MODEL,
        temperature = 0,
        useCache = false,
        cacheKey = null
    } = options;

    if (!OPEN_AI_API_KEY) {
        await loadSettings();
        if (!OPEN_AI_API_KEY) {
            throw new Error('No API key found. Please set your OpenAI API key in the extension popup.');
        }
    }


    if (useCache && cacheKey && queryCache.has(cacheKey)) {
        console.log('Returning cached result for:', cacheKey);
        return queryCache.get(cacheKey);
    }

    console.log('Calling OpenAI with:', { systemPrompt: systemPrompt.substring(0, 100) + '...', userContent });

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${OPEN_AI_API_KEY}`
        },
        body: JSON.stringify({
            model,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userContent }
            ],
            temperature,
        })
    });

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error('Invalid API key. Please check your OpenAI API key in the extension popup.');
        }
        throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log('OpenAI response:', data);

    if (!data.choices || !data.choices[0]) {
        throw new Error('Invalid response from OpenAI');
    }

    const result = data.choices[0].message.content.trim();

    if (useCache && cacheKey) {
        queryCache.set(cacheKey, result);
        if (queryCache.size > 100) {
            const firstKey = queryCache.keys().next().value;
            queryCache.delete(firstKey);
        }
    }

    return result;
}

async function translateToWolfram(query, previousAttempts = []) {
    let userPrompt = query;
    
    if (previousAttempts.length > 0) {
        userPrompt += 'Previous attempts that did not work:';
        previousAttempts.forEach((attempt, index) => {
            userPrompt += `-${index + 1}. "${attempt}"`;
        });
        userPrompt += '\nPlease try a different approach.';
    }
    
    const useCache = previousAttempts.length === 0;
    const cacheKey = query;
    
    const result = await callOpenAI(
        SYSTEM_PROMPTS.translate,
        userPrompt,
        { useCache, cacheKey }
    );
    
    console.log('Translated query:', result);
    return result;
}

async function breakdownProblem(problem) {
    const result = await callOpenAI(
        SYSTEM_PROMPTS.breakdown,
        problem
    );
    
    try {
        return JSON.parse(result);
    } catch (e) {
        console.error('Failed to parse breakdown:', result);
        throw new Error('Invalid breakdown format');
    }
}

async function rankResultHeaders(query, headers, isFinalStep = false, originalProblem = null) {
    let prompt = `Query: "${query}"\nHeaders: ${JSON.stringify(headers)}`;
    
    if (isFinalStep && originalProblem) {
        prompt += `\n\nThis is the FINAL step for solving: "${originalProblem}"`;
        prompt += '\nPrioritize the most useful answer format for the end user.';
    } else {
        prompt += '\n\nThis is an INTERMEDIATE step.';
        prompt += '\nPrioritize exact values that can be used in further calculations.';
    }
    
    const result = await callOpenAI(
        SYSTEM_PROMPTS.rankResults,
        prompt
    );
    
    try {
        const cleaned = result
            .replace(/```json\s*/g, '')
            .replace(/```\s*/g, '')
            .trim();
            
        return JSON.parse(cleaned);
    } catch (e) {
        console.error('Failed to parse ranking:', result);
        return headers;
    }
}

chrome.runtime.onConnect.addListener((port) => {
    console.log(`Connected to port: ${port.name}`);
    
    if (port.name !== "wolfram-query-helper") return;

    port.onMessage.addListener(async (msg) => {
        console.log('Received message:', msg);
        
        try {
            let response;
            
            switch (msg.action) {
                case "translateQuery":
                    const attempts = msg.isRetry && msg.lastAttempt ? 
                        [msg.lastAttempt] : 
                        [];
                    
                    const translatedQuery = await translateToWolfram(msg.query, attempts);
                    response = { translatedQuery };
                    break;
                    
                case "breakdownProblem":
                    const steps = await breakdownProblem(msg.problem);
                    response = { steps };
                    break;
                
                case "rankResults":
                    const rankedHeaders = await rankResultHeaders(
                        msg.query, 
                        msg.headers, 
                        msg.isFinalStep, 
                        msg.originalProblem
                    );
                    response = { rankedHeaders };
                    break;
                    
                default:
                    throw new Error(`Unknown action: ${msg.action}`);
            }
            
            port.postMessage(response);
            
        } catch (error) {
            console.error(`Error handling ${msg.action}:`, error);
            port.postMessage({ 
                error: error.message || `Failed to ${msg.action}` 
            });
        }
    });

    port.onDisconnect.addListener(() => {
        console.log("Port disconnected.");
    });
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'reloadSettings') {
        loadSettings().then(() => {
            console.log('Settings reloaded');
            sendResponse({ success: true });
        });
        return true;
    }
});

chrome.runtime.onStartup.addListener(loadSettings);
chrome.runtime.onInstalled.addListener(async (details) => {
    await loadSettings();
    
    // Open popup on install
    if (details.reason === 'install') {
        chrome.action.openPopup();
    }
});