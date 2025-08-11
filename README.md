# Wolfram Query Helper

A Chrome extension that enhances Wolfram Alpha with AI-powered natural language translation and multi-step problem solving capabilities.

## Features

### 🔄 Natural Language Translation
- Converts everyday language into precise Wolfram Alpha queries
- Uses GPT-4 to understand context and mathematical intent
- Caches translations for reuse
- Supports retry with alternative translations

### 📊 Multi-Step Problem Breakdown
- Automatically decomposes complex problems into sequential steps
- Maintains context between steps (references previous results)
- Visual step-by-step interface within Wolfram Alpha
- Each step can be executed independently

### 🎯 Smart Result Selection
- When multiple results are returned, AI ranks them by relevance
- Distinguishes between intermediate calculations and final answers
- Interactive result browser with Previous/Next/Accept buttons
- Context-aware ranking based on the original problem

## Installation

1. Clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked" and select the extension directory
5. Click the extension icon and enter your OpenAI API key

## Usage

1. Create an OpenAI API key and add it to the extension (click on the extension in the toolbar for a popup)
2. Navigate to [Wolfram Alpha](https://www.wolframalpha.com)
3. Look for the blue "📝 Break down problem" button in the bottom right
4. Enter a complex problem in the search box
5. Click the breakdown button to see steps
6. For each step:
  - Click "Get New Translation" to convert to Wolfram syntax
  - Click "Get Last Translation" to reuse a previous translation
  - Results are automatically captured and used in subsequent steps

## Example

**Input:** "My garden is circular and takes 10 minutes to walk across at 1 mph, what is the area?"

**Breakdown:**
1. Calculate walking distance: "how far do I travel in 10 minutes at 1 mile per hour"
2. Calculate circle area: "what is the area of a circle with diameter [step1 result]"

## Future Directions

### 1. Educational Tool Enhancement
Transform into a comprehensive learning platform:
- **Query Explanation Mode**: Show why specific Wolfram syntax was chosen
- **Practice Problems**: Generate similar problems for student practice
- **Progress Tracking**: Monitor improvement in query writing skills
- **Interactive Tutorials**: Step-by-step guides for different problem types

### 2. Domain-Specific Optimization
Focus on specialized fields where Wolfram Alpha excels:
- **Physics**: Unit conversions, formula applications, dimensional analysis
- **Engineering**: Circuit analysis, material properties, design calculations
- **Chemistry**: Reaction balancing, molecular properties, stoichiometry
- **Statistics**: Data analysis with real-world datasets

### 3. Verification Assistant
Use as a fact-checker for other AI systems:
- Extract answers from ChatGPT/Claude conversations
- Automatically verify calculations with Wolfram Alpha
- Flag discrepancies and provide confidence scores
- Build a database of verified vs. unverified claims

### 4. Workflow Automation
Streamline repetitive computational tasks:
- **Academic**: Grade calculations, curve fitting, statistical analysis
- **Professional**: Financial modeling, engineering specifications
- **Research**: Batch processing of equations from papers
- **Data Science**: Quick verification of statistical claims

### 5. Enhanced Integration Features
- **Export Options**: LaTeX, Jupyter notebooks, Markdown
- **Template Library**: Common problem patterns with fill-in-the-blank
- **Collaboration**: Share problem breakdowns with teammates
- **API Mode**: Use as a service for other applications

## Technical Architecture

- **Manifest V3**: Modern Chrome extension architecture
- **Background Service Worker**: Handles API calls and caching
- **Content Script**: Injects UI into Wolfram Alpha pages
- **OpenAI Integration**: GPT-4 for translation and breakdown
- **Local Storage**: Secure API key management

## Limitations

- Requires OpenAI API key (costs apply)
- Limited to Wolfram Alpha's computational capabilities
- May struggle with highly ambiguous queries
- Network latency for API calls

## Contributing

This project is open for contributions! Areas of interest:
- Improving translation accuracy for specific domains
- Adding new UI features
- Optimizing API usage and caching
- Creating problem templates
- Documentation and examples
