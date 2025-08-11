(function() {
    console.log("Wolfram Query Helper loaded.");

    let originalProblem = null;
    let breakdownPanel = null;
    let currentBreakdownSteps = null;
    let savedAnswers = {};
    let pendingResultWatch = null;
    let resultSelectionPanel = null;
    let lastTranslationAttempt = null;
    let originalQueryBeforeTranslation = null;

    // ===== UTILITY FUNCTIONS =====
    function getWolframInput() {
        return document.querySelector('input[aria-label="WolframAlpha input field"]');
    }

    function refreshBreakdownDisplay() {
        if (currentBreakdownSteps && breakdownPanel) {
            displayBreakdown(currentBreakdownSteps);
        }
    }

    // ===== BUTTON CREATION FUNCTIONS =====
    function createStyledButton(text, bottomPosition, backgroundColor, title) {
        const button = document.createElement('button');
        button.innerHTML = text;
        button.style.cssText = `
            position: fixed;
            bottom: ${bottomPosition}px;
            right: 20px;
            padding: 10px 20px;
            border-radius: 25px;
            border: none;
            background: ${backgroundColor};
            color: white;
            font-size: 14px;
            font-weight: bold;
            cursor: pointer;
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
            z-index: 9999;
            transition: all 0.3s;
        `;
        button.title = title;

        button.addEventListener('mouseenter', () => {
            button.style.transform = 'scale(1.05)';
        });

        button.addEventListener('mouseleave', () => {
            button.style.transform = 'scale(1)';
        });

        return button;
    }

    function createRegenerateButton() {
        const button = createStyledButton(
            '🤖 Regenerate with AI',
            20,
            '#4CAF50',
            'Convert natural language to Wolfram query'
        );
        
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            await translateQuery();
        });

        return button;
    }

    function createRetryTranslationButton() {
        const button = createStyledButton(
            '🔄 Try Different Translation',
            120,
            '#FF9800',
            'Generate a different Wolfram query'
        );
        
        button.style.display = 'none'; // Hidden by default
        
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            await retryTranslation();
        });

        return button;
    }

    function createBreakdownButton() {
        const button = createStyledButton(
            '📝 Break down problem',
            70,
            '#2196F3',
            'Break complex problem into steps'
        );
        
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            await breakdownProblem();
        });

        return button;
    }

    // ===== PANEL CREATION FUNCTIONS =====
    function createBreakdownPanel() {
        const panel = document.createElement('div');
        panel.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            width: 400px;
            max-height: 80vh;
            background: white;
            border: 2px solid #2196F3;
            border-radius: 10px;
            padding: 20px;
            box-shadow: 0 4px 10px rgba(0,0,0,0.2);
            z-index: 10000;
            overflow-y: auto;
        `;

        const header = createPanelHeader('Problem Breakdown', () => {
            panel.remove();
            breakdownPanel = null;
        });
        panel.appendChild(header);

        const content = document.createElement('div');
        content.id = 'breakdown-content';
        panel.appendChild(content);

        return panel;
    }

    function createPanelHeader(title, onClose) {
        const header = document.createElement('div');
        header.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
        `;

        const titleEl = document.createElement('h3');
        titleEl.textContent = title;
        titleEl.style.margin = '0';

        const closeBtn = document.createElement('button');
        closeBtn.innerHTML = '✕';
        closeBtn.style.cssText = `
            background: none;
            border: none;
            font-size: 20px;
            cursor: pointer;
            color: #666;
        `;
        closeBtn.addEventListener('click', onClose);

        header.appendChild(titleEl);
        header.appendChild(closeBtn);
        return header;
    }

    function createResultSelectionPanel(stepId, results, rankedHeaders, callback, isFinalStep) {
        // Remove existing panel if any
        if (resultSelectionPanel) {
            resultSelectionPanel.remove();
        }

        const panel = document.createElement('div');
        panel.style.cssText = `
            position: fixed;
            bottom: 120px;
            right: 20px;
            width: 300px;
            background: white;
            border: 2px solid #FF9800;
            border-radius: 10px;
            padding: 15px;
            box-shadow: 0 4px 10px rgba(0,0,0,0.2);
            z-index: 10001;
        `;

        const title = document.createElement('h4');
        title.textContent = isFinalStep ? 'Select Final Answer' : 'Select Result';
        title.style.cssText = 'margin: 0 0 10px 0; color: #FF9800;';
        panel.appendChild(title);

        if (isFinalStep && originalProblem) {
            const context = document.createElement('p');
            context.textContent = `For: "${originalProblem}"`;
            context.style.cssText = 'font-size: 12px; color: #666; margin-bottom: 10px;';
            panel.appendChild(context);
        }

        const { resultDisplay, updateDisplay } = createResultDisplay(results, rankedHeaders);
        panel.appendChild(resultDisplay);

        const buttonContainer = createResultSelectionButtons(
            rankedHeaders,
            results,
            stepId,
            updateDisplay,
            () => {
                panel.remove();
                resultSelectionPanel = null;
                if (callback) callback();
            }
        );
        panel.appendChild(buttonContainer);

        document.body.appendChild(panel);
        resultSelectionPanel = panel;

        return panel;
    }

    function createResultDisplay(results, rankedHeaders) {
        let currentIndex = 0;
        
        const resultDisplay = document.createElement('div');
        resultDisplay.style.cssText = `
            padding: 10px;
            background: #f5f5f5;
            border-radius: 5px;
            margin-bottom: 10px;
            min-height: 60px;
        `;

        const headerLabel = document.createElement('strong');
        headerLabel.style.display = 'block';
        headerLabel.style.marginBottom = '5px';
        
        const resultValue = document.createElement('div');
        resultValue.style.color = '#666';

        resultDisplay.appendChild(headerLabel);
        resultDisplay.appendChild(resultValue);

        function updateDisplay() {
            const currentHeader = rankedHeaders[currentIndex];
            const currentResult = results[currentHeader];
            
            headerLabel.textContent = `${currentIndex + 1}/${rankedHeaders.length}: ${currentHeader}`;
            resultValue.textContent = currentResult || 'No value found';
            
            return { currentIndex, currentHeader, currentResult };
        }

        updateDisplay();
        
        return { 
            resultDisplay, 
            updateDisplay,
            getCurrentIndex: () => currentIndex,
            setCurrentIndex: (index) => { currentIndex = index; },
            headerLabel,
            resultValue
        };
    }

    function createResultSelectionButtons(rankedHeaders, results, stepId, displayManager, onAccept) {
        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = 'display: flex; gap: 10px; justify-content: space-between;';

        const buttonStyle = `
            padding: 5px 10px;
            background: #2196F3;
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
        `;

        const prevBtn = document.createElement('button');
        prevBtn.innerHTML = '← Previous';
        prevBtn.style.cssText = buttonStyle;

        const nextBtn = document.createElement('button');
        nextBtn.innerHTML = 'Next →';
        nextBtn.style.cssText = buttonStyle;

        const acceptBtn = document.createElement('button');
        acceptBtn.innerHTML = '✓ Accept';
        acceptBtn.style.cssText = buttonStyle.replace('#2196F3', '#4CAF50') + 'font-weight: bold;';

        prevBtn.addEventListener('click', () => {
            const currentIndex = displayManager.getCurrentIndex();
            if (currentIndex > 0) {
                displayManager.setCurrentIndex(currentIndex - 1);
                const state = displayManager.updateDisplay();
                prevBtn.disabled = state.currentIndex === 0;
                nextBtn.disabled = state.currentIndex === rankedHeaders.length - 1;
            }
        });

        nextBtn.addEventListener('click', () => {
            const currentIndex = displayManager.getCurrentIndex();
            if (currentIndex < rankedHeaders.length - 1) {
                displayManager.setCurrentIndex(currentIndex + 1);
                const state = displayManager.updateDisplay();
                prevBtn.disabled = state.currentIndex === 0;
                nextBtn.disabled = state.currentIndex === rankedHeaders.length - 1;
            }
        });

        acceptBtn.addEventListener('click', () => {
            const state = displayManager.updateDisplay();
            savedAnswers[stepId] = state.currentResult;
            onAccept();
        });

        // Initialize button states
        prevBtn.disabled = displayManager.getCurrentIndex() === 0;
        nextBtn.disabled = displayManager.getCurrentIndex() === rankedHeaders.length - 1;

        buttonContainer.appendChild(prevBtn);
        buttonContainer.appendChild(acceptBtn);
        buttonContainer.appendChild(nextBtn);

        return buttonContainer;
    }

    // ===== API INTERACTION FUNCTIONS =====
    async function translateQuery(query = null) {
        const input = getWolframInput();
        const queryToTranslate = query || input.value.trim();
        
        if (!queryToTranslate) {
            console.log('No query to translate');
            return;
        }

        // Store the original query if this is a user-initiated translation
        if (!query) {
            originalQueryBeforeTranslation = queryToTranslate;
            // Clear translation history for new query
            await sendMessageToBackground('clearTranslationHistory', { query: queryToTranslate });
        }

        // Show retry button after first translation
        const retryButton = document.querySelector('#wolfram-retry-btn');
        if (!query && retryButton) {
            retryButton.style.display = 'block';
        }

        // Visual feedback
        if (!query) {
            input.disabled = true;
            input.style.opacity = '0.6';
        }
        
        const button = document.querySelector('#wolfram-regenerate-btn');
        if (button && !query) {
            button.innerHTML = '⏳ Translating...';
            button.disabled = true;
        }

        try {
            const translatedQuery = await sendMessageToBackground('translateQuery', { 
                query: queryToTranslate,
                isRetry: false 
            });
            
            if (translatedQuery) {
                lastTranslationAttempt = translatedQuery;
                if (!query) {
                    input.value = translatedQuery;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                }
                console.log('Query translated:', queryToTranslate, '->', translatedQuery);
                return translatedQuery;
            }
            
        } catch (error) {
            console.error('Translation error:', error);
            if (!query) {
                alert(`Failed to translate query: ${error.message}`);
            }
        } finally {
            if (!query) {
                input.disabled = false;
                input.style.opacity = '1';
                input.focus();
                
                if (button) {
                    button.innerHTML = '🤖 Regenerate with AI';
                    button.disabled = false;
                }
            }
        }
    }

    async function retryTranslation() {
        if (!originalQueryBeforeTranslation) {
            console.log('No original query to retry');
            return;
        }

        const input = getWolframInput();
        const currentQuery = input.value.trim();
        
        // Visual feedback
        input.disabled = true;
        input.style.opacity = '0.6';
        
        const retryButton = document.querySelector('#wolfram-retry-btn');
        if (retryButton) {
            retryButton.innerHTML = '⏳ Generating alternative...';
            retryButton.disabled = true;
        }

        try {
            const port = chrome.runtime.connect({ name: "wolfram-query-helper" });
            
            const response = await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    port.disconnect();
                    reject(new Error('Translation timeout'));
                }, 5000);
                
                port.onMessage.addListener(function handler(msg) {
                    clearTimeout(timeout);
                    resolve(msg);
                });

                port.postMessage({ 
                    action: "translateQuery", 
                    query: originalQueryBeforeTranslation,
                    isRetry: true,
                    lastAttempt: currentQuery
                });
            });

            if (response.translatedQuery) {
                lastTranslationAttempt = response.translatedQuery;
                input.value = response.translatedQuery;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                console.log('Retry translation:', originalQueryBeforeTranslation, '->', response.translatedQuery);
            }
            
            port.disconnect();
            
        } catch (error) {
            console.error('Retry translation error:', error);
            alert(`Failed to generate alternative: ${error.message}`);
        } finally {
            input.disabled = false;
            input.style.opacity = '1';
            input.focus();
            
            if (retryButton) {
                retryButton.innerHTML = '🔄 Try Different Translation';
                retryButton.disabled = false;
            }
        }
    }

    async function breakdownProblem() {
        const input = getWolframInput();
        const problem = input.value.trim();
        
        if (!problem) {
            alert('Please enter a problem to break down');
            return;
        }

        savedAnswers = {};
        
        if (pendingResultWatch) {
            clearResultWatcher(pendingResultWatch);
        }
        
        if (resultSelectionPanel) {
            resultSelectionPanel.remove();
            resultSelectionPanel = null;
        }

        // Store the original problem
        originalProblem = problem;
        console.log('Breaking down problem:', problem);

        // Create or update panel
        if (!breakdownPanel) {
            breakdownPanel = createBreakdownPanel();
            document.body.appendChild(breakdownPanel);
        }

        const content = document.querySelector('#breakdown-content');
        content.innerHTML = '<p>⏳ Breaking down problem...</p>';

        try {
            const steps = await sendMessageToBackground('breakdownProblem', { problem });
            
            if (steps) {
                currentBreakdownSteps = steps; // Store the steps globally
                displayBreakdown(steps);
            }
            
        } catch (error) {
            console.error('Breakdown error:', error);
            content.innerHTML = `<p style="color: red;">Error: ${error.message}</p>`;
        }
    }

    async function sendMessageToBackground(action, data) {
        const port = chrome.runtime.connect({ name: "wolfram-query-helper" });
        
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                port.disconnect();
                reject(new Error(`${action} timeout`));
            }, action === 'breakdownProblem' ? 10000 : 5000);
            
            port.onMessage.addListener(function handler(msg) {
                clearTimeout(timeout);
                if (msg.error) {
                    reject(new Error(msg.error));
                } else {
                    resolve(msg[
                        action === 'translateQuery' ? 'translatedQuery' : 
                        action === 'breakdownProblem' ? 'steps' : 
                        action === 'rankResults' ? 'rankedHeaders' :
                        action === 'clearTranslationHistory' ? 'success' :
                        'result'
                    ]);
                }
            });

            port.postMessage({ action, ...data });
        });
    }

    // ===== RESULT WATCHING FUNCTIONS =====
    function setupResultWatcher(stepId, expectedQuery, callback, totalSteps, currentStepIndex) {
        const watcher = {
            stepId,
            expectedQuery,
            callback,
            totalSteps,
            currentStepIndex,
            interval: null,
            enterHandler: null,
            changeHandler: null
        };

        // Clear any existing watch
        if (pendingResultWatch) {
            clearResultWatcher(pendingResultWatch);
        }

        pendingResultWatch = watcher;
        
        // Set up event listeners
        setupEnterKeyListener(watcher);
        setupQueryChangeListener(watcher);
        
        return watcher;
    }

    function clearResultWatcher(watcher) {
        if (watcher.interval) {
            clearInterval(watcher.interval);
        }
        
        const input = getWolframInput();
        if (watcher.enterHandler) {
            input.removeEventListener('keydown', watcher.enterHandler);
        }
        if (watcher.changeHandler) {
            input.removeEventListener('input', watcher.changeHandler);
        }
        
        if (pendingResultWatch === watcher) {
            pendingResultWatch = null;
        }
    }

    function setupEnterKeyListener(watcher) {
        const input = getWolframInput();
        
        watcher.enterHandler = (e) => {
            if (e.key === 'Enter' && input.value === watcher.expectedQuery) {
                input.removeEventListener('keydown', watcher.enterHandler);
                startWatchingForResults(watcher);
            }
        };
        
        input.addEventListener('keydown', watcher.enterHandler);
    }

    function setupQueryChangeListener(watcher) {
        const input = getWolframInput();
        
        watcher.changeHandler = () => {
            if (input.value !== watcher.expectedQuery) {
                clearResultWatcher(watcher);
                
                // Hide retry button if user manually changes the query
                const retryButton = document.querySelector('#wolfram-retry-btn');
                if (retryButton && input.value !== lastTranslationAttempt) {
                    retryButton.style.display = 'none';
                    originalQueryBeforeTranslation = null;
                }
            }
        };
        
        input.addEventListener('input', watcher.changeHandler);
    }

    function startWatchingForResults(watcher) {
        const startTime = Date.now();
        let resultCheckCount = 0;
        
        watcher.interval = setInterval(async () => {
            resultCheckCount++;
            
            // Try to find results
            const foundResult = await checkForResults(watcher, resultCheckCount);
            
            if (foundResult) {
                clearResultWatcher(watcher);
                return;
            }
            
            // Timeout after 30 seconds
            if (Date.now() - startTime > 30000) {
                console.log(`Timeout waiting for result for ${watcher.stepId}`);
                clearResultWatcher(watcher);
            }
        }, 500);
    }

    async function checkForResults(watcher, checkCount) {
        const resultSections = document.querySelectorAll('section');
        
        // First, try to find a "Result" section
        const resultSection = findResultSection(resultSections);
        if (resultSection) {
            handleFoundResult(watcher, resultSection.answer);
            return true;
        }
        
        // After 3 seconds, gather all sections
        if (checkCount >= 6) {
            const allResults = gatherAllResults(resultSections);
            
            if (allResults.headers.length > 0) {
                await handleMultipleResults(watcher, allResults);
                return true;
            }
        }
        
        return false;
    }

    function findResultSection(sections) {
        for (const section of sections) {
            const header = section.querySelector('h2 span');
            if (header && header.textContent === 'Result') {
                const resultImg = section.querySelector('img[alt]');
                if (resultImg) {
                    return { answer: resultImg.alt };
                }
            }
        }
        return null;
    }

    function gatherAllResults(sections) {
        const results = {};
        const headers = [];
        
        for (const section of sections) {
            const header = section.querySelector('h2 span');
            if (header && header.textContent) {
                const headerText = header.textContent;
                headers.push(headerText);
                
                // Try to extract value from section
                const resultImg = section.querySelector('img[alt]');
                if (resultImg) {
                    results[headerText] = resultImg.alt;
                } else {
                    // Try to find text content
                    const textContent = section.textContent.replace(headerText, '').trim();
                    if (textContent) {
                        results[headerText] = textContent.substring(0, 100);
                    }
                }
            }
        }
        
        return { results, headers };
    }

    function handleFoundResult(watcher, answer) {
        console.log(`Found answer for ${watcher.stepId}: ${answer}`);
        savedAnswers[watcher.stepId] = answer;
        
        // Re-render the breakdown to update future steps with the new answer
        if (watcher.callback) {
            watcher.callback();
        }
    }

    async function handleMultipleResults(watcher, { results, headers }) {
        console.log('No Result section found, gathering all sections...');
        
        try {
            const isFinalStep = watcher.currentStepIndex === watcher.totalSteps - 1;
            
            const rankedHeaders = await sendMessageToBackground('rankResults', {
                query: watcher.expectedQuery,
                headers,
                isFinalStep,
                originalProblem
            });
            
            createResultSelectionPanel(
                watcher.stepId, 
                results, 
                rankedHeaders, 
                watcher.callback, // This callback will re-render the breakdown
                isFinalStep
            );
            
        } catch (error) {
            console.error('Error ranking results:', error);
            // Fallback: show all results in original order
            createResultSelectionPanel(
                watcher.stepId, 
                results, 
                headers, 
                watcher.callback, // This callback will re-render the breakdown
                false
            );
        }
    }

    function watchForResult(stepId, expectedQuery, callback, totalSteps, currentStepIndex) {
        setupResultWatcher(stepId, expectedQuery, callback, totalSteps, currentStepIndex);
    }

    // ===== DISPLAY FUNCTIONS =====
    function displayBreakdown(steps) {
        const content = document.querySelector('#breakdown-content');
        content.innerHTML = '';

        const processedSteps = processStepsWithReferences(steps);

        processedSteps.forEach((step, index) => {
            const stepElement = createStepElement(step, index, steps);
            content.appendChild(stepElement);
        });
    }

    function processStepsWithReferences(steps) {
        return steps.map((step, index) => {
            let processedQuery = step.query;
            
            // Replace references to previous step results
            for (let i = 0; i < index; i++) {
                const previousStep = steps[i];
                if (savedAnswers[previousStep.id]) {
                    const placeholder = `[${previousStep.id} result]`;
                    const placeholderAlt = `[step${i + 1} result]`;
                    processedQuery = processedQuery.replace(placeholder, savedAnswers[previousStep.id]);
                    processedQuery = processedQuery.replace(placeholderAlt, savedAnswers[previousStep.id]);
                }
            }
            
            return { ...step, processedQuery };
        });
    }

    function createStepElement(step, index, allSteps) {
        const stepDiv = document.createElement('div');
        stepDiv.style.cssText = `
            margin-bottom: 15px;
            padding: 10px;
            border: 1px solid #ddd;
            border-radius: 5px;
            background: #f9f9f9;
        `;
        stepDiv.id = `step-${step.id}`;

        const stepHeader = createStepHeader(step, index, allSteps);
        stepDiv.appendChild(stepHeader);

        const queryText = document.createElement('p');
        queryText.textContent = `Query: ${step.processedQuery}`;
        queryText.style.cssText = 'margin: 5px 0; font-size: 14px; color: #666;';
        stepDiv.appendChild(queryText);

        if (savedAnswers[step.id]) {
            const resultDiv = createResultDisplay(step.id);
            stepDiv.appendChild(resultDiv);
        }

        return stepDiv;
    }

    function createStepHeader(step, index, allSteps) {
        const stepHeader = document.createElement('div');
        stepHeader.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 5px;
        `;

        const stepTitle = document.createElement('strong');
        stepTitle.textContent = `Step ${index + 1}: ${step.description}`;

        const solveBtn = document.createElement('button');
        solveBtn.textContent = savedAnswers[step.id] ? 'Re-solve' : 'Solve';
        solveBtn.style.cssText = `
            padding: 5px 10px;
            background: ${savedAnswers[step.id] ? '#2196F3' : '#4CAF50'};
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
        `;

        solveBtn.addEventListener('click', async () => {
            // Re-process the query with current saved answers
            const processedSteps = processStepsWithReferences(allSteps);
            const currentProcessedStep = processedSteps[index];
            
            const translatedQuery = await translateQuery(currentProcessedStep.processedQuery);
            if (translatedQuery) {
                const input = getWolframInput();
                input.value = translatedQuery;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                input.focus();
                
                watchForResult(step.id, translatedQuery, () => {
                    displayBreakdown(currentBreakdownSteps || allSteps);
                }, allSteps.length, index);
            }
        });

        stepHeader.appendChild(stepTitle);
        stepHeader.appendChild(solveBtn);

        return stepHeader;
    }

    function createResultDisplay(stepId) {
        const resultDiv = document.createElement('div');
        resultDiv.style.cssText = `
            margin-top: 10px;
            padding: 10px;
            background: #e8f5e9;
            border-radius: 3px;
        `;
        resultDiv.innerHTML = `<strong>Answer:</strong> ${savedAnswers[stepId]}`;
        return resultDiv;
    }

    // ===== INITIALIZATION =====
    function init() {
        if (!/^https:\/\/www\.wolframalpha\.com(\/(input.*)?)?$/.test(window.location.href)) {
            return;
        }

        // Remove existing buttons if any
        ['#wolfram-regenerate-btn', '#wolfram-breakdown-btn', '#wolfram-retry-btn'].forEach(id => {
            const existing = document.querySelector(id);
            if (existing) existing.remove();
        });

        // Add buttons
        const regenerateBtn = createRegenerateButton();
        regenerateBtn.id = 'wolfram-regenerate-btn';
        document.body.appendChild(regenerateBtn);

        const breakdownBtn = createBreakdownButton();
        breakdownBtn.id = 'wolfram-breakdown-btn';
        document.body.appendChild(breakdownBtn);

        const retryBtn = createRetryTranslationButton();
        retryBtn.id = 'wolfram-retry-btn';
        document.body.appendChild(retryBtn);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        setTimeout(init, 100);
    }

    // Watch for URL changes
    let lastUrl = location.href;
    new MutationObserver(() => {
        if (location.href !== lastUrl) {
            lastUrl = location.href;
            init();
        }
    }).observe(document, {subtree: true, childList: true});
})();