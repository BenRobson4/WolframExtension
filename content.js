(function() {
    console.log("Wolfram Query Helper loaded.");

    let originalProblem = null;
    let breakdownPanel = null;
    let savedAnswers = {};
    let pendingResultWatch = null;
    let resultSelectionPanel = null;
    let currentBreakdownSteps = null;
    let stepTranslationHistory = {}; // Track translations for each step

    // ===== UTILITY FUNCTIONS =====
    function getWolframInput() {
        return document.querySelector('input[aria-label="WolframAlpha input field"]');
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

    function createBreakdownButton() {
        const button = createStyledButton(
            '📝 Break down problem',
            20,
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
        if (resultSelectionPanel) {
            resultSelectionPanel.remove();
        }

        const panel = document.createElement('div');
        panel.style.cssText = `
            position: fixed;
            bottom: 70px;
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

        prevBtn.disabled = displayManager.getCurrentIndex() === 0;
        nextBtn.disabled = displayManager.getCurrentIndex() === rankedHeaders.length - 1;

        buttonContainer.appendChild(prevBtn);
        buttonContainer.appendChild(acceptBtn);
        buttonContainer.appendChild(nextBtn);

        return buttonContainer;
    }

    // ===== API INTERACTION FUNCTIONS =====
    async function translateQuery(query, stepId = null, isRetry = false, lastAttempt = null) {
        const input = getWolframInput();
        
        if (!query) {
            console.log('No query to translate');
            return;
        }

        try {
            const translatedQuery = await sendMessageToBackground('translateQuery', { 
                query,
                isRetry,
                lastAttempt
            });
            
            if (translatedQuery && stepId) {
                // Store translation history for this step
                if (!stepTranslationHistory[stepId]) {
                    stepTranslationHistory[stepId] = [];
                }
                stepTranslationHistory[stepId].push(translatedQuery);
            }
            
            console.log('Query translated:', query, '->', translatedQuery);
            return translatedQuery;
            
        } catch (error) {
            console.error('Translation error:', error);
            throw error;
        }
    }

    async function breakdownProblem() {
        const input = getWolframInput();
        const problem = input.value.trim();
        
        if (!problem) {
            alert('Please enter a problem to break down');
            return;
        }

        // Clear saved answers and translation history from previous problems
        savedAnswers = {};
        stepTranslationHistory = {};

        originalProblem = problem;
        console.log('Breaking down problem:', problem);

        if (!breakdownPanel) {
            breakdownPanel = createBreakdownPanel();
            document.body.appendChild(breakdownPanel);
        }

        const content = document.querySelector('#breakdown-content');
        content.innerHTML = '<p>⏳ Breaking down problem...</p>';

        try {
            const steps = await sendMessageToBackground('breakdownProblem', { problem });
            
            if (steps) {
                currentBreakdownSteps = steps;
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

        if (pendingResultWatch) {
            clearResultWatcher(pendingResultWatch);
        }

        pendingResultWatch = watcher;
        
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
            }
        };
        
        input.addEventListener('input', watcher.changeHandler);
    }

    function startWatchingForResults(watcher) {
        const startTime = Date.now();
        let resultCheckCount = 0;
        
        watcher.interval = setInterval(async () => {
            resultCheckCount++;
            
            const foundResult = await checkForResults(watcher, resultCheckCount);
            
            if (foundResult) {
                clearResultWatcher(watcher);
                return;
            }
            
            if (Date.now() - startTime > 30000) {
                console.log(`Timeout waiting for result for ${watcher.stepId}`);
                clearResultWatcher(watcher);
            }
        }, 500);
    }

    async function checkForResults(watcher, checkCount) {
        const resultSections = document.querySelectorAll('section');
        
        const resultSection = findResultSection(resultSections);
        if (resultSection) {
            handleFoundResult(watcher, resultSection.answer);
            return true;
        }
        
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
                
                const resultImg = section.querySelector('img[alt]');
                if (resultImg) {
                    results[headerText] = resultImg.alt;
                } else {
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
                watcher.callback,
                isFinalStep
            );
            
        } catch (error) {
            console.error('Error ranking results:', error);
            createResultSelectionPanel(
                watcher.stepId, 
                results, 
                headers, 
                watcher.callback,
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

        const buttonContainer = createStepButtons(step, index, allSteps);
        stepDiv.appendChild(buttonContainer);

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
        stepHeader.appendChild(stepTitle);

        return stepHeader;
    }

    function createStepButtons(step, index, allSteps) {
        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = `
            display: flex;
            gap: 10px;
            margin: 10px 0;
        `;

        const buttonStyle = `
            padding: 5px 10px;
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
        `;

        // Get New Translation button
        const newTranslationBtn = document.createElement('button');
        newTranslationBtn.textContent = 'Get New Translation';
        newTranslationBtn.style.cssText = buttonStyle + 'background: #4CAF50;';
        
        newTranslationBtn.addEventListener('click', async () => {
            await handleStepTranslation(step, index, allSteps, false);
        });

        // Get Last Translation button
        const lastTranslationBtn = document.createElement('button');
        lastTranslationBtn.textContent = 'Get Last Translation';
        lastTranslationBtn.style.cssText = buttonStyle + 'background: #2196F3;';
        
        // Only show if we have cached translations for this step
        const hasTranslationHistory = stepTranslationHistory[step.id] && stepTranslationHistory[step.id].length > 0;
        lastTranslationBtn.style.display = hasTranslationHistory ? 'block' : 'none';
        
        lastTranslationBtn.addEventListener('click', () => {
            const history = stepTranslationHistory[step.id];
            if (history && history.length > 0) {
                const lastTranslation = history[history.length - 1];
                const input = getWolframInput();
                input.value = lastTranslation;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                input.focus();
                
                // Watch for results with the restored translation
                watchForResult(step.id, lastTranslation, () => {
                    displayBreakdown(currentBreakdownSteps || allSteps);
                }, allSteps.length, index);
            }
        });

        buttonContainer.appendChild(newTranslationBtn);
        buttonContainer.appendChild(lastTranslationBtn);

        return buttonContainer;
    }

    async function handleStepTranslation(step, index, allSteps, isRetry) {
        const processedSteps = processStepsWithReferences(allSteps);
        const currentProcessedStep = processedSteps[index];
        
        const input = getWolframInput();
        const lastAttempt = isRetry ? input.value : null;
        
        try {
            const translatedQuery = await translateQuery(
                currentProcessedStep.processedQuery, 
                step.id, 
                isRetry, 
                lastAttempt
            );
            
            if (translatedQuery) {
                input.value = translatedQuery;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                input.focus();
                
                // Update button visibility
                displayBreakdown(currentBreakdownSteps || allSteps);
                
                watchForResult(step.id, translatedQuery, () => {
                    displayBreakdown(currentBreakdownSteps || allSteps);
                }, allSteps.length, index);
            }
        } catch (error) {
            alert(`Failed to translate: ${error.message}`);
        }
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

        ['#wolfram-breakdown-btn'].forEach(id => {
            const existing = document.querySelector(id);
            if (existing) existing.remove();
        });

        const breakdownBtn = createBreakdownButton();
        breakdownBtn.id = 'wolfram-breakdown-btn';
        document.body.appendChild(breakdownBtn);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        setTimeout(init, 100);
    }

    let lastUrl = location.href;
    new MutationObserver(() => {
        if (location.href !== lastUrl) {
            lastUrl = location.href;
            init();
        }
    }).observe(document, {subtree: true, childList: true});
})();