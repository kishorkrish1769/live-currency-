/**
 * Live Currency Converter - Core Logic
 * Author: Antigravity AI
 */

const API_BASE_URL = 'https://open.er-api.com/v6/latest/';
const FLAGS_API = 'https://flagcdn.com/w40/';
const FLAGS_API_LARGE = 'https://flagcdn.com/w80/';

// State Management
let currencies = {};
let rates = {};
let baseCurrency = 'USD';
let targetCurrency = 'EUR';
let history = JSON.parse(localStorage.getItem('currency_history')) || [];

// DOM Elements
const amountInput = document.getElementById('amount');
const fromSelect = document.getElementById('from-select');
const toSelect = document.getElementById('to-select');
const swapBtn = document.getElementById('swap-btn');
const convertBtn = document.getElementById('convert-btn');
const themeToggle = document.getElementById('theme-toggle');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history');
const loadingOverlay = document.getElementById('loading-overlay');
const errorToast = document.getElementById('error-toast');
const errorMessage = document.getElementById('error-message');

// Currency Metadata (Partial mapping for better info cards)
const currencyMeta = {
    'USD': { name: 'United States Dollar', symbol: '$', country: 'United States', flag: 'us' },
    'EUR': { name: 'Euro', symbol: '€', country: 'European Union', flag: 'eu' },
    'GBP': { name: 'British Pound Sterling', symbol: '£', country: 'United Kingdom', flag: 'gb' },
    'JPY': { name: 'Japanese Yen', symbol: '¥', country: 'Japan', flag: 'jp' },
    'AUD': { name: 'Australian Dollar', symbol: 'A$', country: 'Australia', flag: 'au' },
    'CAD': { name: 'Canadian Dollar', symbol: 'C$', country: 'Canada', flag: 'ca' },
    'CHF': { name: 'Swiss Franc', symbol: 'CHF', country: 'Switzerland', flag: 'ch' },
    'CNY': { name: 'Chinese Yuan', symbol: '¥', country: 'China', flag: 'cn' },
    'INR': { name: 'Indian Rupee', symbol: '₹', country: 'India', flag: 'in' },
    'BRL': { name: 'Brazilian Real', symbol: 'R$', country: 'Brazil', flag: 'br' },
    'ZAR': { name: 'South African Rand', symbol: 'R', country: 'South Africa', flag: 'za' },
    'AED': { name: 'United Arab Emirates Dirham', symbol: 'د.إ', country: 'UAE', flag: 'ae' },
    'SGD': { name: 'Singapore Dollar', symbol: 'S$', country: 'Singapore', flag: 'sg' },
    'HKD': { name: 'Hong Kong Dollar', symbol: 'HK$', country: 'Hong Kong', flag: 'hk' },
    'NZD': { name: 'New Zealand Dollar', symbol: 'NZ$', country: 'New Zealand', flag: 'nz' },
    'MXN': { name: 'Mexican Peso', symbol: '$', country: 'Mexico', flag: 'mx' },
    'KRW': { name: 'South Korean Won', symbol: '₩', country: 'South Korea', flag: 'kr' },
    'RUB': { name: 'Russian Ruble', symbol: '₽', country: 'Russia', flag: 'ru' },
};

// --- Initialization ---

async function init() {
    showLoading(true);
    try {
        await fetchRates(baseCurrency);
        populateOptions();
        updateUI();
        renderHistory();
        setupEventListeners();
    } catch (error) {
        showError('Failed to initialize. Please check your internet connection.');
    } finally {
        showLoading(false);
    }
}

// --- API Logic ---

async function fetchRates(base) {
    try {
        const response = await fetch(`${API_BASE_URL}${base}`);
        const data = await response.json();
        
        if (data.result === 'success') {
            rates = data.rates;
            currencies = Object.keys(rates);
            document.getElementById('last-updated').textContent = new Date(data.time_last_update_utc).toLocaleString();
            return data;
        } else {
            throw new Error('API Error');
        }
    } catch (error) {
        showError('Error fetching latest exchange rates.');
        throw error;
    }
}

// --- UI Logic ---

function populateOptions() {
    const fromOptions = document.getElementById('from-options');
    const toOptions = document.getElementById('to-options');
    
    [fromOptions, toOptions].forEach(container => {
        container.innerHTML = '';
        currencies.forEach(code => {
            const meta = currencyMeta[code] || { name: code, flag: code.toLowerCase().substring(0, 2) };
            const item = document.createElement('div');
            item.className = 'option-item';
            item.innerHTML = `
                <img src="${FLAGS_API}${meta.flag}.png" alt="${code}" class="flag-icon" onerror="this.src='https://flagcdn.com/w40/un.png'">
                <strong>${code}</strong>
                <span>${meta.name}</span>
            `;
            item.onclick = () => selectCurrency(container.id.includes('from') ? 'from' : 'to', code);
            container.appendChild(item);
        });
    });
}

function selectCurrency(type, code) {
    if (type === 'from') {
        baseCurrency = code;
        updateSelectedUI('from', code);
        fetchRates(code).then(() => updateUI());
    } else {
        targetCurrency = code;
        updateSelectedUI('to', code);
        updateUI();
    }
    closeAllSelects();
}

function updateSelectedUI(type, code) {
    const container = document.getElementById(`${type}-select`);
    const selected = container.querySelector('.select-selected');
    const meta = currencyMeta[code] || { name: code, flag: code.toLowerCase().substring(0, 2) };
    
    selected.innerHTML = `
        <img src="${FLAGS_API}${meta.flag}.png" alt="${code}" class="flag-icon" onerror="this.src='https://flagcdn.com/w40/un.png'">
        <span class="currency-code">${code}</span>
    `;
    
    if (type === 'from') {
        document.getElementById('base-symbol').textContent = meta.symbol || '';
    }
}

function updateUI() {
    const amount = parseFloat(amountInput.value) || 0;
    const rate = rates[targetCurrency];
    const result = (amount * rate).toFixed(2);
    
    const fromMeta = currencyMeta[baseCurrency] || { name: baseCurrency, symbol: '', country: 'Global' };
    const toMeta = currencyMeta[targetCurrency] || { name: targetCurrency, symbol: '', country: 'Global' };
    
    // Update main result
    document.querySelector('.from-val').textContent = `${amount} ${baseCurrency} =`;
    document.querySelector('.to-val').textContent = `${result} ${targetCurrency}`;
    
    // Update Details Section
    updateDetailsCard('from', baseCurrency, fromMeta);
    updateDetailsCard('to', targetCurrency, toMeta, rate);
}

function updateDetailsCard(type, code, meta, rate = null) {
    const prefix = type === 'from' ? 'from' : 'to';
    const flagImg = document.querySelector(`#${prefix}-info-flag img`);
    const flagCode = meta.flag || code.toLowerCase().substring(0, 2);
    
    flagImg.src = `${FLAGS_API_LARGE}${flagCode}.png`;
    flagImg.onerror = () => flagImg.src = 'https://flagcdn.com/w80/un.png';
    
    document.getElementById(`${prefix}-info-name`).textContent = meta.name;
    document.getElementById(`${prefix}-info-symbol`).textContent = meta.symbol || 'N/A';
    document.getElementById(`${prefix}-info-country`).textContent = meta.country || 'International';
    
    if (type === 'to' && rate) {
        document.getElementById('to-info-rate').textContent = `1 ${baseCurrency} = ${rate.toFixed(4)} ${targetCurrency}`;
    }
}

// --- Event Listeners ---

function setupEventListeners() {
    // Amount Change
    amountInput.addEventListener('input', () => {
        updateUI();
    });

    // Custom Dropdown Toggles
    [fromSelect, toSelect].forEach(select => {
        select.querySelector('.select-selected').addEventListener('click', (e) => {
            e.stopPropagation();
            const items = select.querySelector('.select-items');
            const isHidden = items.classList.contains('select-hide');
            closeAllSelects();
            if (isHidden) items.classList.remove('select-hide');
        });
    });

    // Search Logic
    [fromSelect, toSelect].forEach(select => {
        const searchInput = select.querySelector('.search-box input');
        searchInput.addEventListener('click', (e) => e.stopPropagation());
        searchInput.addEventListener('input', (e) => {
            const filter = e.target.value.toUpperCase();
            const options = select.querySelectorAll('.option-item');
            options.forEach(opt => {
                const text = opt.textContent.toUpperCase();
                opt.style.display = text.includes(filter) ? 'flex' : 'none';
            });
        });
    });

    // Close selects on outside click
    document.addEventListener('click', closeAllSelects);

    // Swap Currencies
    swapBtn.addEventListener('click', () => {
        const temp = baseCurrency;
        baseCurrency = targetCurrency;
        targetCurrency = temp;
        
        updateSelectedUI('from', baseCurrency);
        updateSelectedUI('to', targetCurrency);
        
        showLoading(true);
        fetchRates(baseCurrency).then(() => {
            updateUI();
            showLoading(false);
        });
    });

    // Convert Button (Adds to history)
    convertBtn.addEventListener('click', () => {
        const amount = amountInput.value;
        const rate = rates[targetCurrency];
        const result = (amount * rate).toFixed(2);
        
        addToHistory(amount, baseCurrency, result, targetCurrency);
        
        // Visual feedback
        convertBtn.textContent = 'Converted!';
        setTimeout(() => convertBtn.textContent = 'Convert Now', 1500);
    });

    // Theme Toggle
    themeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    });

    // Clear History
    clearHistoryBtn.addEventListener('click', () => {
        history = [];
        localStorage.setItem('currency_history', JSON.stringify(history));
        renderHistory();
    });

    // Load saved theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);
}

// --- Helper Functions ---

function closeAllSelects() {
    document.querySelectorAll('.select-items').forEach(el => el.classList.add('select-hide'));
}

function showLoading(show) {
    if (show) {
        loadingOverlay.classList.remove('hidden');
    } else {
        loadingOverlay.classList.add('hidden');
    }
}

function showError(msg) {
    errorMessage.textContent = msg;
    errorToast.classList.remove('hidden');
    setTimeout(() => errorToast.classList.add('hidden'), 5000);
}

function addToHistory(amount, from, result, to) {
    const entry = {
        amount, from, result, to,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    history.unshift(entry);
    if (history.length > 5) history.pop();
    localStorage.setItem('currency_history', JSON.stringify(history));
    renderHistory();
}

function renderHistory() {
    historyList.innerHTML = '';
    if (history.length === 0) {
        historyList.innerHTML = '<div class="empty-history">No recent conversions found.</div>';
        return;
    }
    
    history.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item animate-up';
        div.innerHTML = `
            <div class="hist-vals">${item.amount} ${item.from} → ${item.result} ${item.to}</div>
            <div class="hist-time">${item.time}</div>
        `;
        historyList.appendChild(div);
    });
}

// Start the app
init();
