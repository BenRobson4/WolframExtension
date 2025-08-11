document.addEventListener('DOMContentLoaded', async () => {
    const apiKeyInput = document.getElementById('apiKey');
    const saveBtn = document.getElementById('saveBtn');
    const statusDiv = document.getElementById('status');

    // Load existing API key
    const result = await chrome.storage.local.get(['openaiApiKey']);
    if (result.openaiApiKey) {
        apiKeyInput.value = result.openaiApiKey;
        showStatus('API key already saved', 'info');
    }

    saveBtn.addEventListener('click', async () => {
        const apiKey = apiKeyInput.value.trim();
        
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

            // Save the API key
            await chrome.storage.local.set({ openaiApiKey: apiKey });
            showStatus('API key saved successfully!', 'success');
            
        } catch (error) {
            showStatus('Invalid API key. Please check and try again.', 'error');
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save API Key';
        }
    });

    function showStatus(message, type) {
        statusDiv.textContent = message;
        statusDiv.className = `status ${type}`;
        statusDiv.style.display = 'block';
    }
});