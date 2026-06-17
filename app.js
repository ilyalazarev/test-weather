const WEATHER_CODES = {
  0: ["Ясно", "☀️"],
  1: ["Преимущественно ясно", "🌤️"],
  2: ["Переменная облачность", "⛅"],
  3: ["Облачно", "☁️"],
  45: ["Туман", "🌫️"],
  48: ["Изморозь", "🌫️"],
  51: ["Лёгкая морось", "🌦️"],
  53: ["Морось", "🌦️"],
  55: ["Сильная морось", "🌦️"],
  61: ["Небольшой дождь", "🌧️"],
  63: ["Дождь", "🌧️"],
  65: ["Сильный дождь", "🌧️"],
  71: ["Небольшой снег", "🌨️"],
  73: ["Снег", "🌨️"],
  75: ["Сильный снег", "🌨️"],
  80: ["Ливневые дожди", "🌧️"],
  81: ["Сильные ливни", "🌧️"],
  82: ["Очень сильные ливни", "⛈️"],
  95: ["Гроза", "⛈️"],
  96: ["Гроза с градом", "⛈️"],
  99: ["Сильная гроза с градом", "⛈️"],
};

function describeWeather(code) {
  return WEATHER_CODES[code] || ["Неизвестно", "❓"];
}

const DAY_NAMES = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

const form = document.getElementById("search-form");
const input = document.getElementById("city-input");
const suggestionsEl = document.getElementById("suggestions");
const statusEl = document.getElementById("status");
const currentSection = document.getElementById("current");
const forecastSection = document.getElementById("forecast");

const LAST_CITY_KEY = "weather-app-last-city";

let suggestions = [];
let activeIndex = -1;

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (activeIndex >= 0 && suggestions[activeIndex]) {
    selectSuggestion(suggestions[activeIndex]);
    return;
  }
  const city = input.value.trim();
  if (city) {
    closeSuggestions();
    loadWeather(city);
  }
});

input.addEventListener("input", debounce(() => {
  const query = input.value.trim();
  if (query.length < 2) {
    closeSuggestions();
    return;
  }
  fetchSuggestions(query);
}, 300));

input.addEventListener("keydown", (event) => {
  if (suggestionsEl.classList.contains("hidden")) {
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    setActiveIndex(Math.min(activeIndex + 1, suggestions.length - 1));
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    setActiveIndex(Math.max(activeIndex - 1, 0));
  } else if (event.key === "Escape") {
    closeSuggestions();
  }
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".input-wrap")) {
    closeSuggestions();
  }
});

window.addEventListener("DOMContentLoaded", () => {
  const lastCity = localStorage.getItem(LAST_CITY_KEY);
  if (lastCity) {
    input.value = lastCity;
    loadWeather(lastCity);
  }
});

function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

async function fetchSuggestions(query) {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=ru&format=json`;
    const response = await fetch(url);
    if (!response.ok) {
      return;
    }
    const data = await response.json();
    suggestions = (data.results || []).map((result) => ({
      name: result.name,
      country: result.country,
      admin1: result.admin1,
      latitude: result.latitude,
      longitude: result.longitude,
    }));
    renderSuggestions();
  } catch (error) {
    closeSuggestions();
  }
}

function renderSuggestions() {
  if (suggestions.length === 0) {
    closeSuggestions();
    return;
  }
  activeIndex = -1;
  suggestionsEl.innerHTML = "";
  suggestions.forEach((place, index) => {
    const li = document.createElement("li");
    const detail = [place.admin1, place.country].filter(Boolean).join(", ");
    li.innerHTML = `<span class="place-name">${place.name}</span><br><span class="place-detail">${detail}</span>`;
    li.addEventListener("mousedown", (event) => {
      event.preventDefault();
      selectSuggestion(place);
    });
    suggestionsEl.appendChild(li);
  });
  suggestionsEl.classList.remove("hidden");
}

function setActiveIndex(index) {
  activeIndex = index;
  const items = suggestionsEl.querySelectorAll("li");
  items.forEach((item, i) => item.classList.toggle("active", i === activeIndex));
  if (items[activeIndex]) {
    items[activeIndex].scrollIntoView({ block: "nearest" });
  }
}

function selectSuggestion(place) {
  input.value = place.name;
  closeSuggestions();
  loadWeatherForLocation(place);
}

function closeSuggestions() {
  suggestions = [];
  activeIndex = -1;
  suggestionsEl.classList.add("hidden");
  suggestionsEl.innerHTML = "";
}

async function loadWeather(city) {
  setStatus("Загрузка...");
  currentSection.classList.add("hidden");
  forecastSection.classList.add("hidden");

  try {
    const location = await geocodeCity(city);
    await loadWeatherForLocation(location);
  } catch (error) {
    setStatus(error.message);
  }
}

async function loadWeatherForLocation(location) {
  setStatus("Загрузка...");
  currentSection.classList.add("hidden");
  forecastSection.classList.add("hidden");

  try {
    const weather = await fetchForecast(location.latitude, location.longitude);
    renderCurrent(location, weather.current_weather);
    renderForecast(weather.daily);
    setStatus("");
    localStorage.setItem(LAST_CITY_KEY, location.name);
  } catch (error) {
    setStatus(error.message);
  }
}

async function geocodeCity(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=ru&format=json`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Не удалось найти город. Проверьте соединение.");
  }
  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error("Город не найден.");
  }
  const result = data.results[0];
  return {
    name: result.name,
    country: result.country,
    latitude: result.latitude,
    longitude: result.longitude,
  };
}

async function fetchForecast(latitude, longitude) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Не удалось загрузить прогноз погоды.");
  }
  return response.json();
}

function renderCurrent(location, current) {
  const [desc, icon] = describeWeather(current.weathercode);
  document.getElementById("current-city").textContent = `${location.name}, ${location.country}`;
  document.getElementById("current-icon").textContent = icon;
  document.getElementById("current-temp").textContent = `${Math.round(current.temperature)}°C`;
  document.getElementById("current-desc").textContent = desc;
  document.getElementById("current-wind").textContent = `Ветер: ${Math.round(current.windspeed)} км/ч`;
  currentSection.classList.remove("hidden");
}

function renderForecast(daily) {
  forecastSection.innerHTML = "";
  for (let i = 0; i < daily.time.length; i++) {
    const date = new Date(daily.time[i]);
    const [, icon] = describeWeather(daily.weathercode[i]);
    const card = document.createElement("div");
    card.className = "day-card";
    card.innerHTML = `
      <div class="day-name">${DAY_NAMES[date.getDay()]}</div>
      <div class="day-icon">${icon}</div>
      <div class="day-temps">${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°</div>
    `;
    forecastSection.appendChild(card);
  }
  forecastSection.classList.remove("hidden");
}

function setStatus(message) {
  statusEl.textContent = message;
}
