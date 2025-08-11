(function() {
    console.log("Wolfram Query Helper loaded.");

    let originalProblem = null;
    let breakdownPanel = null;
    let savedAnswers = {};
    let pendingResultWatch = null;
    let resultSelectionPanel = null;

    function getWolframInput() {
        return document.querySelector('input[aria-label="WolframAlpha input field"]');
    }

    function createRegenerateButton() {
        const button = document.createElement('button');
        button.innerHTML = '🤖 Regenerate with AI';
        button.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            padding: 10px 20px;
            border-radius: 25px;
            border: none;
            background: #4CAF50;
            color: white;
            font-size: 14px;
            font-weight: bold;
            cursor: pointer;
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
            z-index: 9999;
            transition: all 0.3s;
        `;
        button.title = 'Convert natural language to Wolfram query';
        
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            await translateQuery();
        });

        button.addEventListener('mouseenter', () => {
            button.style.transform = 'scale(1.05)';
        });

        button.addEventListener('mouseleave', () => {
            button.style.transform = 'scale(1)';
        });

        return button;
    }

    function createBreakdownButton() {
        const button = document.createElement('button');
        button.innerHTML = '📝 Break down problem';
        button.style.cssText = `
            position: fixed;
            bottom: 70px;
            right: 20px;
            padding: 10px 20px;
            border-radius: 25px;
            border: none;
            background: #2196F3;
            color: white;
            font-size: 14px;
            font-weight: bold;
            cursor: pointer;
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
            z-index: 9999;
            transition: all 0.3s;
        `;
        button.title = 'Break complex problem into steps';
        
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            await breakdownProblem();
        });

        button.addEventListener('mouseenter', () => {
            button.style.transform = 'scale(1.05)';
        });

        button.addEventListener('mouseleave', () => {
            button.style.transform = 'scale(1)';
        });

        return button;
    }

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

        const header = document.createElement('div');
        header.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
        `;

        const title = document.createElement('h3');
        title.textContent = 'Problem Breakdown';
        title.style.margin = '0';

        const closeBtn = document.createElement('button');
        closeBtn.innerHTML = '✕';
        closeBtn.style.cssText = `
            background: none;
            border: none;
            font-size: 20px;
            cursor: pointer;
            color: #666;
        `;
        closeBtn.addEventListener('click', () => {
            panel.remove();
            breakdownPanel = null;
        });

        header.appendChild(title);
        header.appendChild(closeBtn);
        panel.appendChild(header);

        const content = document.createElement('div');
        content.id = 'breakdown-content';
        panel.appendChild(content);

        return panel;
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
        panel.appendChild(resultDisplay);

        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = 'display: flex; gap: 10px; justify-content: space-between;';

        const prevBtn = document.createElement('button');
        prevBtn.innerHTML = '← Previous';
        prevBtn.style.cssText = `
            padding: 5px 10px;
            background: #2196F3;
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
        `;

        const nextBtn = document.createElement('button');
        nextBtn.innerHTML = 'Next →';
        nextBtn.style.cssText = prevBtn.style.cssText;

        const acceptBtn = document.createElement('button');
        acceptBtn.innerHTML = '✓ Accept';
        acceptBtn.style.cssText = `
            padding: 5px 15px;
            background: #4CAF50;
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
            font-weight: bold;
        `;

        function updateDisplay() {
            const currentHeader = rankedHeaders[currentIndex];
            const currentResult = results[currentHeader];
            
            headerLabel.textContent = `${currentIndex + 1}/${rankedHeaders.length}: ${currentHeader}`;
            resultValue.textContent = currentResult || 'No value found';
            
            prevBtn.disabled = currentIndex === 0;
            nextBtn.disabled = currentIndex === rankedHeaders.length - 1;
        }

        prevBtn.addEventListener('click', () => {
            if (currentIndex > 0) {
                currentIndex--;
                updateDisplay();
            }
        });

        nextBtn.addEventListener('click', () => {
            if (currentIndex < rankedHeaders.length - 1) {
                currentIndex++;
                updateDisplay();
            }
        });

        acceptBtn.addEventListener('click', () => {
            const selectedHeader = rankedHeaders[currentIndex];
            const selectedResult = results[selectedHeader];
            
            savedAnswers[stepId] = selectedResult;
            panel.remove();
            resultSelectionPanel = null;
            
            if (callback) callback();
        });

        buttonContainer.appendChild(prevBtn);
        buttonContainer.appendChild(acceptBtn);
        buttonContainer.appendChild(nextBtn);
        panel.appendChild(buttonContainer);

        updateDisplay();
        document.body.appendChild(panel);
        resultSelectionPanel = panel;

        return panel;
    }

    async function translateQuery(query = null) {
        const input = getWolframInput();
        const queryToTranslate = query || input.value.trim();
        
        if (!queryToTranslate) {
            console.log('No query to translate');
            return;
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

                port.postMessage({ action: "translateQuery", query: queryToTranslate });
            });

            if (response.translatedQuery) {
                if (!query) {
                    input.value = response.translatedQuery;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                }
                console.log('Query translated:', queryToTranslate, '->', response.translatedQuery);
                return response.translatedQuery;
            }
            
            port.disconnect();
            
        } catch (error) {
            console.error('Translation error:', error);
            if (!query) {
                alert('Failed to translate query. Please try again.');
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

    async function breakdownProblem() {
        const input = getWolframInput();
        const problem = input.value.trim();
        
        if (!problem) {
            alert('Please enter a problem to break down');
            return;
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
            const port = chrome.runtime.connect({ name: "wolfram-query-helper" });
            
            const response = await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    port.disconnect();
                    reject(new Error('Breakdown timeout'));
                }, 10000);
                
                port.onMessage.addListener(function handler(msg) {
                    clearTimeout(timeout);
                    resolve(msg);
                });

                port.postMessage({ action: "breakdownProblem", problem: problem });
            });

            if (response.steps) {
                displayBreakdown(response.steps);
            } else if (response.error) {
                content.innerHTML = `<p style="color: red;">Error: ${response.error}</p>`;
            }
            
            port.disconnect();
            
        } catch (error) {
            console.error('Breakdown error:', error);
            content.innerHTML = '<p style="color: red;">Failed to break down problem.</p>';
        }
    }

    function displayBreakdown(steps) {
        const content = document.querySelector('#breakdown-content');
        content.innerHTML = '';

        // Process steps to replace references to previous results
        const processedSteps = steps.map((step, index) => {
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

        processedSteps.forEach((step, index) => {
            const stepDiv = document.createElement('div');
            stepDiv.style.cssText = `
                margin-bottom: 15px;
                padding: 10px;
                border: 1px solid #ddd;
                border-radius: 5px;
                background: #f9f9f9;
            `;
            stepDiv.id = `step-${step.id}`;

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
                const translatedQuery = await translateQuery(step.processedQuery);
                if (translatedQuery) {
                    const input = getWolframInput();
                    input.value = translatedQuery;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                    input.focus();
                    
                    // Pass total steps and current index
                    watchForResult(step.id, translatedQuery, () => {
                        displayBreakdown(steps);
                    }, steps.length, index);
                }
            });

            stepHeader.appendChild(stepTitle);
            stepHeader.appendChild(solveBtn);
            stepDiv.appendChild(stepHeader);

            const queryText = document.createElement('p');
            queryText.textContent = `Query: ${step.processedQuery}`;
            queryText.style.cssText = 'margin: 5px 0; font-size: 14px; color: #666;';
            stepDiv.appendChild(queryText);

            if (savedAnswers[step.id]) {
                const resultDiv = document.createElement('div');
                resultDiv.style.cssText = `
                    margin-top: 10px;
                    padding: 10px;
                    background: #e8f5e9;
                    border-radius: 3px;
                `;
                resultDiv.innerHTML = `<strong>Answer:</strong> ${savedAnswers[step.id]}`;
                stepDiv.appendChild(resultDiv);
            }

            content.appendChild(stepDiv);
        });
    }

    function watchForResult(stepId, expectedQuery, callback, totalSteps, currentStepIndex) {
        // Clear any existing watch
        if (pendingResultWatch) {
            clearInterval(pendingResultWatch.interval);
        }

        const input = getWolframInput();
        let enterPressed = false;

        // Listen for Enter key press
        const enterHandler = (e) => {
            if (e.key === 'Enter' && input.value === expectedQuery) {
                enterPressed = true;
                input.removeEventListener('keydown', enterHandler);
                
                // Start watching for result
                const startTime = Date.now();
                let resultCheckCount = 0;
                
                pendingResultWatch = {
                    stepId,
                    interval: setInterval(async () => {
                        resultCheckCount++;
                        
                        // First, try to find a "Result" section
                        const resultSections = document.querySelectorAll('section');
                        
                        for (const section of resultSections) {
                            const header = section.querySelector('h2 span');
                            if (header && header.textContent === 'Result') {
                                // Found result section, extract the answer
                                const resultImg = section.querySelector('img[alt]');
                                if (resultImg) {
                                    const answer = resultImg.alt;
                                    console.log(`Found answer for ${stepId}: ${answer}`);
                                    
                                    // Save answer
                                    savedAnswers[stepId] = answer;
                                    
                                    // Clear watch
                                    clearInterval(pendingResultWatch.interval);
                                    pendingResultWatch = null;
                                    
                                    // Call callback to update display
                                    if (callback) callback();
                                    
                                    return;
                                }
                            }
                        }
                        
                        // After 3 seconds (6 checks), if no "Result" section found, gather all sections
                        if (resultCheckCount >= 6) {
                            console.log('No Result section found, gathering all sections...');
                            
                            const allResults = {};
                            const allHeaders = [];
                            
                            for (const section of resultSections) {
                                const header = section.querySelector('h2 span');
                                if (header && header.textContent) {
                                    const headerText = header.textContent;
                                    allHeaders.push(headerText);
                                    
                                    // Try to extract value from section
                                    const resultImg = section.querySelector('img[alt]');
                                    if (resultImg) {
                                        allResults[headerText] = resultImg.alt;
                                    } else {
                                        // Try to find text content
                                        const textContent = section.textContent.replace(headerText, '').trim();
                                        if (textContent) {
                                            allResults[headerText] = textContent.substring(0, 100); // Limit length
                                        }
                                    }
                                }
                            }
                            
                            if (allHeaders.length > 0) {
                                // Clear watch
                                clearInterval(pendingResultWatch.interval);
                                pendingResultWatch = null;
                                
                                // Get ranking from ChatGPT
                                try {
                                    const port = chrome.runtime.connect({ name: "wolfram-query-helper" });
                                    
                                    const isFinalStep = currentStepIndex === totalSteps - 1;
                                    
                                    const response = await new Promise((resolve, reject) => {
                                        const timeout = setTimeout(() => {
                                            port.disconnect();
                                            reject(new Error('Ranking timeout'));
                                        }, 5000);
                                        
                                        port.onMessage.addListener(function handler(msg) {
                                            clearTimeout(timeout);
                                            resolve(msg);
                                        });

                                        port.postMessage({ 
                                            action: "rankResults", 
                                            query: expectedQuery,
                                            headers: allHeaders,
                                            isFinalStep: isFinalStep,
                                            originalProblem: originalProblem
                                        });
                                    });

                                    if (response.rankedHeaders) {
                                        // Show selection panel
                                        createResultSelectionPanel(stepId, allResults, response.rankedHeaders, callback);
                                    } else {
                                        // Fallback: use first available result
                                        const firstHeader = allHeaders[0];
                                        if (allResults[firstHeader]) {
                                            savedAnswers[stepId] = allResults[firstHeader];
                                            if (callback) callback();
                                        }
                                    }
                                    
                                    port.disconnect();
                                    
                                } catch (error) {
                                    console.error('Error ranking results:', error);
                                    // Fallback: show all results in original order
                                    createResultSelectionPanel(stepId, allResults, allHeaders, callback);
                                }
                            }
                        }
                        
                        // Timeout after 30 seconds
                        if (Date.now() - startTime > 30000) {
                            console.log(`Timeout waiting for result for ${stepId}`);
                            clearInterval(pendingResultWatch.interval);
                            pendingResultWatch = null;
                        }
                    }, 500)
                };
            }
        };

        input.addEventListener('keydown', enterHandler);

        // Also handle if the query changes (user modifies it)
        const changeHandler = () => {
            if (input.value !== expectedQuery) {
                input.removeEventListener('keydown', enterHandler);
                input.removeEventListener('input', changeHandler);
                if (pendingResultWatch) {
                    clearInterval(pendingResultWatch.interval);
                    pendingResultWatch = null;
                }
            }
        };
        
        input.addEventListener('input', changeHandler);
    }

    function init() {
        if (!/^https:\/\/www\.wolframalpha\.com(\/(input.*)?)?$/.test(window.location.href)) {
            return;
        }

        // Remove existing buttons if any
        ['#wolfram-regenerate-btn', '#wolfram-breakdown-btn'].forEach(id => {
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