// DOM Elements
const citySelect = document.getElementById('city');
const lastUpdated = document.getElementById('last-updated');
const dateDisplay = document.getElementById('date');
const modal = document.getElementById('modal');
const customizeBtn = document.getElementById('customize');
const closeModalBtn = document.getElementById('close-modal');
const highlightsBody = document.getElementById('highlights-body');
const highlightsTitle = document.getElementById('highlights-title');
const detectLocationBtn = document.getElementById('detect-location');
const detectedCity = document.getElementById('detected-city');
const citySearchInput = document.getElementById('city-search-input');
const citySearchBtn = document.getElementById('city-search-btn');

// New elements for separate historical table
const historicalBtn = document.getElementById('historical-btn');
const historicalContainer = document.getElementById('historical-container');
const historicalBody = document.getElementById('historical-body');
const historicalTitle = document.getElementById('historical-title');


// Global State
let currentUnit = 'Celsius';
const apiKey = '77758097dc3e2831e1782b5369fdcdea';
let lastFetchedCity = null;
let lastFetchedCoords = null;
let lastForecastData = null; 
let lastHistoricalData = null;

// ===== Event Handlers =====

// Modal Handlers
customizeBtn.addEventListener('click', () => modal.style.display = 'flex');
closeModalBtn.addEventListener('click', () => modal.style.display = 'none');
window.addEventListener('click', e => { if (e.target == modal) modal.style.display = 'none'; });

// City Dropdown Change
citySelect.addEventListener('change', async () => {
  lastFetchedCity = citySelect.value;
  lastFetchedCoords = null;
  detectedCity.innerText = '';
  await updateWeatherData(lastFetchedCity);
});

// City Search
async function handleCitySearch() {
  const city = citySearchInput.value.trim();
  if (city) {
    lastFetchedCity = city;
    lastFetchedCoords = null;
    detectedCity.innerText = '';
    citySelect.value = '';
    await updateWeatherData(city);
    citySearchInput.value = '';
  } else {
    alert("Please enter a city name.");
  }
}
citySearchBtn.addEventListener('click', handleCitySearch);
citySearchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleCitySearch(); });

// GPS Detection
detectLocationBtn.addEventListener('click', () => {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(async pos => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      try {
        const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}`);
        const data = await res.json();
        const cityName = data.name || 'Your Location';
        detectedCity.innerText = `Detected City: ${cityName}`;
        citySelect.value = '';
        lastFetchedCity = cityName;
        lastFetchedCoords = { lat, lon };
        await updateWeatherByCoords(lat, lon);
      } catch {
        detectedCity.innerText = 'Unable to detect city';
      }
    }, () => detectedCity.innerText = 'Location access denied');
  } else detectedCity.innerText = 'Geolocation not supported';
});

// Historical Data Button
historicalBtn.addEventListener('click', async () => {
    historicalContainer.style.display = 'block';
    if(lastFetchedCoords) await fetchHistoricalData(lastFetchedCoords.lat, lastFetchedCoords.lon);
    else if(lastFetchedCity) await fetchHistoricalByCity(lastFetchedCity);
    else await fetchHistoricalByCity(citySelect.value);
});


// ===== Data Fetching =====

// Fetch Current Weather
async function updateWeatherData(city) {
  try {
    const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`);
    if (!res.ok) throw new Error('City not found');
    const data = await res.json();
    lastFetchedCity = data.name;
    lastFetchedCoords = data.coord;
    updateWeatherUI(data);
    updateForecastByCoords(data.coord.lat, data.coord.lon);
    historicalContainer.style.display = 'none'; // Hide historical on new search
    lastHistoricalData = null; // Clear old historical data
  } catch(error) {
    console.error('Error fetching weather:', error);
    alert(`Could not find weather data for "${city}". Please check the spelling.`);
  }
}

async function updateWeatherByCoords(lat, lon) {
  try {
    const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`);
    const data = await res.json();
    updateWeatherUI(data);
    updateForecastByCoords(lat, lon);
    historicalContainer.style.display = 'none';
    lastHistoricalData = null;
  } catch { console.error('Error fetching GPS weather'); }
}

// Fetch Forecast Data
async function updateForecastByCoords(lat, lon) {
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,weathercode,sunrise,sunset&timezone=auto`);
    const data = await res.json();
    lastForecastData = data.daily; // Cache data
    displayForecastData(lastForecastData);
  } catch { console.error('Error fetching forecast'); }
}

// Fetch Historical Data
async function fetchHistoricalByCity(city) {
    try {
        const geoRes = await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${city}&limit=1&appid=${apiKey}`);
        const geo = await geoRes.json();
        if (geo.length > 0) await fetchHistoricalData(geo[0].lat, geo[0].lon);
    } catch { console.error('Error fetching historical city coords'); }
}

async function fetchHistoricalData(lat,lon){
    try{
        const today = new Date();
        const endDate = today.toISOString().split('T')[0];
        const pastDate = new Date(today); pastDate.setDate(pastDate.getDate()-6);
        const startDate = pastDate.toISOString().split('T')[0];
        const res = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${startDate}&end_date=${endDate}&daily=temperature_2m_max,temperature_2m_min,weathercode,sunrise,sunset&timezone=auto`);
        const data = await res.json();
        lastHistoricalData = data.daily; // Cache data
        displayHistoricalData(lastHistoricalData);
    } catch(err) { console.error(err); }
}


// ===== UI Updates =====

// Update Main Weather Card
function updateWeatherUI(data) {
  const { main, visibility, wind, weather } = data;
  document.getElementById('temperature').innerText = `${convertTemperature(main.temp, currentUnit)}°${currentUnit.charAt(0)}`;
  document.getElementById('feels-like').innerText = `${convertTemperature(main.feels_like, currentUnit)}°${currentUnit.charAt(0)}`;
  document.getElementById('humidity').innerText = `${main.humidity}%`;
  document.getElementById('visibility').innerText = `${(visibility/1000).toFixed(1)} km`;
  document.getElementById('wind-speed').innerText = `${wind.speed} m/s`;
  document.getElementById('condition').innerText = weather[0].main;
  dateDisplay.innerText = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'short', day:'numeric' });
  lastUpdated.innerText = `Last Updated: ${new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}`;
}

// Display Forecast Table
function displayForecastData(data) {
  highlightsTitle.innerText = `${lastFetchedCity || 'Your Location'} – 7 Day Forecast`;
  highlightsBody.innerHTML = '';
  for (let i = 0; i < data.time.length; i++) {
    const row = document.createElement('tr');
    const date = new Date(data.time[i]).toLocaleDateString('en-US',{ weekday:'short', month:'short', day:'numeric' });
    const sunrise = new Date(data.sunrise[i]).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    const sunset = new Date(data.sunset[i]).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    row.innerHTML = `
      <td>${date}</td>
      <td>${convertTemperature(data.temperature_2m_min[i], currentUnit)}°${currentUnit.charAt(0)}</td>
      <td>${convertTemperature(data.temperature_2m_max[i], currentUnit)}°${currentUnit.charAt(0)}</td>
      <td>${convertTemperature((data.temperature_2m_min[i] + data.temperature_2m_max[i])/2, currentUnit)}°${currentUnit.charAt(0)}</td>
      <td>${mapWeatherCode(data.weathercode[i])}</td>
      <td>${sunrise}<br>${sunset}</td>`;
    highlightsBody.appendChild(row);
  }
}

// Display Historical Table
function displayHistoricalData(data) {
    historicalTitle.innerText = `${lastFetchedCity || 'Your Location'} – Last 7 Days`;
    historicalBody.innerHTML = '';
    for (let i = 0; i < data.time.length; i++) {
      const row = document.createElement('tr');
      const date = new Date(data.time[i]).toLocaleDateString('en-US',{ weekday:'short', month:'short', day:'numeric' });
      const sunrise = new Date(data.sunrise[i]).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      const sunset = new Date(data.sunset[i]).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  
      row.innerHTML = `
        <td>${date}</td>
        <td>${convertTemperature(data.temperature_2m_min[i], currentUnit)}°${currentUnit.charAt(0)}</td>
        <td>${convertTemperature(data.temperature_2m_max[i], currentUnit)}°${currentUnit.charAt(0)}</td>
        <td>${convertTemperature((data.temperature_2m_min[i] + data.temperature_2m_max[i])/2, currentUnit)}°${currentUnit.charAt(0)}</td>
        <td>${mapWeatherCode(data.weathercode[i])}</td>
        <td>${sunrise}<br>${sunset}</td>`;
      historicalBody.appendChild(row);
    }
}

// ===== Utility Functions =====

function mapWeatherCode(code) {
  const map = {0:'Clear',1:'Mainly Clear',2:'Partly Cloudy',3:'Overcast',45:'Fog',48:'Rime Fog',51:'Light Drizzle',53:'Drizzle',55:'Dense Drizzle',61:'Rain',63:'Moderate Rain',65:'Heavy Rain',71:'Snowfall',80:'Rain Showers',81:'Moderate Showers',82:'Heavy Showers'};
  return map[code]||'Unknown';
}

function convertTemperature(temp, unit) {
  if (unit === 'Fahrenheit') return ((temp * 9/5) + 32).toFixed(1);
  if (unit === 'Kelvin') return (temp + 273.15).toFixed(1);
  return temp.toFixed(1);
}

// Unit Switching
document.getElementById('btn-celsius').onclick = () => switchUnit('Celsius');
document.getElementById('btn-fahrenheit').onclick = () => switchUnit('Fahrenheit');
document.getElementById('btn-kelvin').onclick = () => switchUnit('Kelvin');

function switchUnit(unit) {
  currentUnit = unit;
  modal.style.display='none';
  if(lastFetchedCoords) updateWeatherByCoords(lastFetchedCoords.lat, lastFetchedCoords.lon);
  else if(lastFetchedCity) updateWeatherData(lastFetchedCity);
  
  // Re-render tables with new units using cached data
  if (lastForecastData) displayForecastData(lastForecastData);
  if (lastHistoricalData) displayHistoricalData(lastHistoricalData);
}

// ===== Alerts (No changes below this line) =====
const alertsBtn = document.getElementById('alerts-btn');
const alertsModal = document.createElement('div');
alertsModal.id='alerts-modal';
alertsModal.className='modal';
alertsModal.innerHTML=`<div class="modal-content"><span id="close-alerts" class="close">&times;</span><h2>Weather Alerts</h2><div id="alerts-body" style="max-height:400px;overflow-y:auto;text-align:left;"></div></div>`;
document.body.appendChild(alertsModal);
const closeAlertsBtn = document.getElementById('close-alerts');
const alertsBody = document.getElementById('alerts-body');
alertsBtn.addEventListener('click', async () => {
  alertsModal.style.display='flex';
  if(lastFetchedCoords) await fetchAlerts(lastFetchedCoords.lat,lastFetchedCoords.lon);
  else if(lastFetchedCity) await fetchAlertsByCity(lastFetchedCity);
});
closeAlertsBtn.onclick=()=>alertsModal.style.display='none';
window.addEventListener('click', e=>{if(e.target==alertsModal) alertsModal.style.display='none';});

async function fetchAlertsByCity(city){
    try{
        const geoRes=await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${city}&limit=1&appid=${apiKey}`);
        const geo=await geoRes.json();
        if(geo.length>0) await fetchAlerts(geo[0].lat,geo[0].lon);
    } catch { alertsBody.innerHTML=`<p style="color:red;">Error fetching alerts</p>`; }
}
async function fetchAlerts(lat,lon){
    try{
        const res=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weathercode&timezone=auto&alerts=1`);
        const data=await res.json();
        if(data.alerts && data.alerts.length>0){
            alertsBody.innerHTML='';
            data.alerts.forEach((alert,i)=>{
                const div=document.createElement('div');
                div.innerHTML=`<strong>${alert.title||'Alert '+(i+1)}</strong><p>${alert.description||'No details'}</p>`;
                alertsBody.appendChild(div);
            });
        } else {
            alertsBody.innerHTML=`<p style="color:green;">No active alerts.</p>`;
        }
    } catch(err){
        alertsBody.innerHTML=`<p style="color:red;">Error fetching alerts</p>`;
    }
}

// ===== Initialize =====
updateWeatherData(citySelect.value);
