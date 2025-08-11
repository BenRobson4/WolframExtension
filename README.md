# Wolfram Query Helper

A Chrome extension that enhances Wolfram Alpha with AI-powered natural language translation and multi-step problem solving capabilities. Allowing users to interact with Wolfram Alpha through natural language as claimed on the website.

## Features

### Natural Language Translation
- Converts everyday language into precise Wolfram Alpha queries
- Uses a GPT model of your choice (and budget) to understand context and mathematical intent
- Caches translations for reuse but allows you to regenerate if the first translation is poor

### Multi-Step Problem Breakdown
- Breakdown button decomposes the problem into sequential, atomic, NL steps which are Wolfram-solvable
- The user can click through these steps, translating them to Wolfram language and solving them
- Future steps can/will hold references to the answers from previous steps
- These references will populate automatically when the previous step is solved
- If successful, then by the end there is a complete chain of working with answers included

### Smart Result Selection
- When there is no "results" section, AI ranks the available sections by relevance
- The prompt to do this distinguishes between intermediate calculations and final answers
- In this case an interactive result browser with Previous/Next/Accept buttons pops up
- The original prompt is fed in as well so the ranking is context-aware

## Installation

1. Clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked" and select the extension directory
5. A popup should appear where you can choose the GPT model and input your API key
  - If this does not happen then just click the extension icon

## Usage

1. Navigate to [Wolfram Alpha](https://www.wolframalpha.com)
2. Look for the blue "📝 Break down problem" button in the bottom right
3. Enter a complex problem in the search box in natural language
4. Click the breakdown button to get ChatGPT to split your problem into atomic steps
5. For each step:
  - Click "Get New Translation" to convert to Wolfram syntax and input it directly into the Wolfram input box
  - Click "Get Last Translation" to reuse a previous translation, again inputting directly into the input box
  - Results are automatically captured and used in the natural language query for subsequent steps

## Example

**Input:** "My garden is circular and takes 10 minutes to walk across at 1 mph, what is the area?"

**Breakdown:**
1. Calculate walking distance: "how far do I travel in 10 minutes at 1 mile per hour"
2. Calculate circle area: "what is the area of a circle with diameter [step1 result]"

## Future Directions

### 1. System Prompt Optimization
Hone in on getting GPT to output the correct format every time:
- **Breakdown**: Improve the breakdown logic to get more reliably Wolfram-solvable steps
- **Translation**: Fine-tune the translation system prompt to be more reliable as well
- **Re-translation**: The re-prompting is not always yielding a different answer, perhaps tweaking this would help too

### 2. Verification Assistant
Adapt the system to be able to fact-check other mathematical AI systems:
- Extract answers from ChatGPT/Claude conversations
- Automatically verify calculations with Wolfram Alpha
- Flag discrepancies and provide confidence scores
- Provide breakdowns of problems if the user doubts the LLM's result

### 3. Deeper integration/communication with the LLM:
Accuracy may be improved if the LLM was the one deciding when to use Wolfram rather
than the current "give me steps" architecture. A problem may be solved as follows:
- Write a problem
- LLM writes steps to solve the problem, solving the simple ones itself
- LLM returns a set of problems it is not allowed to solve (artificially limit it to simple questions only)
- These questions are fed into the NL-Wolfram translator and solved with Wolfram Alpha
- ???
- Profit

### Overall Comments
For this to be useful, it needs to fill a niche which pure LLMs cannot.
From what I can see, this is utilising Wolfram Alpha's mathematical precision in complex sums
as well as its eclectic set of solvable problems. Graph interpretation could also be implemented
to essentially turn an LLM's chain-of-thought into a conversation between a well-rounded person
and a mathematical wizard capable of solving even the toughest integrals.
Convincing an LLM to use Wolfram Alpha in the way a university student or research mathematician
does would develop their mathematical abilities far more than any RLHF has shown to be able to do.

## Technical Architecture

- **Manifest V3**: Modern Chrome extension architecture
- **Background Service Worker**: Handles API calls and caching
- **Content Script**: Injects UI into Wolfram Alpha pages
- **OpenAI Integration**: GPT-Whatever for translation and breakdown
- **Local Storage**: Secure API key management

## Limitations

- Requires OpenAI API key (costs apply)
- Limited to Wolfram Alpha's computational capabilities (likely not that limiting)
- Currently struggles a lot with highly ambiguous queries and translating to actionable steps
- Network latency for API calls

## Contributing

If you somehow come across this then you are likely better than me at coding and I'd appreciate any input.
The Wolfram frontend is annoyingly finnicky, for example when there are multiple solutions, they are in
separate containers so the current iteration does not read them both which is annoying.

One of my main goals is to keep it cheap token-wise but I may be being a little stingy and could relax that
constraint somewhat (all the testing until now cost me $0.02 and I think I leaked my API key and it got used a little).
Anyway, its only really a project because I got annoyed that Wolfram claimed to take natural language
when it is so terrible at actually using natural language. Crazy when GPT exists.
