document.addEventListener('DOMContentLoaded', async () => {
    const apiKeyInput = document.getElementById('apiKey');
    const gptModelSelect = document.getElementById('gptModel');
    const modelDescription = document.getElementById('modelDescription');
    const saveBtn = document.getElementById('saveBtn');
    const statusDiv = document.getElementById('status');

    // Model descriptions
    const modelDescriptions = {
        'gpt-4o-mini': 'Fast and cost-effective for most tasks',
        'gpt-4o': 'Good balance of speed, cost, and capability',
        'gpt-4-turbo': 'Most capable, best for complex problems',
        'gpt-3.5-turbo': 'Legacy model, very fast and cheap'
    };

    // Update description when model changes
    gptModelSelect.addEventListener('change', () => {
        modelDescription.textContent = modelDescriptions[gptModelSelect.value];
    });

    // Load existing settings
    const result = await chrome.storage.local.get(['openaiApiKey', 'gptModel']);
    if (result.openaiApiKey) {
        apiKeyInput.value = result.openaiApiKey;
    }
    if (result.gptModel) {
        gptModelSelect.value = result.gptModel;
        modelDescription.textContent = modelDescriptions[result.gptModel];
    }

    // Show status if settings are already saved
    if (result.openaiApiKey && result.gptModel) {
        showStatus('Settings loaded', 'info');
    }

    saveBtn.addEventListener('click', async () => {
        const apiKey = apiKeyInput.value.trim();
        const gptModel = gptModelSelect.value;
        
        if (!apiKey) {
            showStatus('Please enter an API key', 'error');
            return;
        }

        if (!apiKey.startsWith('sk-')) {
            showStatus('Invalid API key format', 'error');
            return;
        }

        try {
            // Test the API key
            saveBtn.disabled = true;
            saveBtn.textContent = 'Testing...';
            
            const testResponse = await fetch('https://api.openai.com/v1/models', {
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                }
            });

            if (!testResponse.ok) {
                throw new Error('Invalid API key');
            }

            // Save the settings
            await chrome.storage.local.set({ 
                openaiApiKey: apiKey,
                gptModel: gptModel
            });
            
            showStatus('Settings saved successfully!', 'success');
            
            // Notify background script to reload settings
            chrome.runtime.sendMessage({ action: 'reloadSettings' });
            
        } catch (error) {
            showStatus('Invalid API key. Please check and try again.', 'error');
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Settings';
        }
    });

    function showStatus(message, type) {
        statusDiv.textContent = message;
        statusDiv.className = `status ${type}`;
        statusDiv.style.display = 'block';
        
        // Auto-hide success messages
        if (type === 'success') {
            setTimeout(() => {
                statusDiv.style.display = 'none';
            }, 3000);
        }
    }
});