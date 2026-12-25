// The weather codes (WMO, as Open-Meteo sends them) as an icon and words: Today's weather line and Clock's morning brief (through features/integration/needs.js)
export const CODES = {
  0: ['sun', 'Clear sky'], 1: ['sun', 'Mostly clear'], 2: ['cloud-sun', 'Partly cloudy'], 3: ['cloud', 'Overcast'], 45: ['cloud', 'Foggy'], 48: ['cloud', 'Freezing fog'],
  51: ['cloud-rain', 'Light drizzle'], 53: ['cloud-rain', 'Drizzle'], 55: ['cloud-rain', 'Heavy drizzle'], 56: ['cloud-rain', 'Freezing drizzle'], 57: ['cloud-rain', 'Freezing drizzle'],
  61: ['cloud-rain', 'Light rain'], 63: ['cloud-rain', 'Rain'], 65: ['cloud-rain', 'Heavy rain'], 66: ['cloud-rain', 'Freezing rain'], 67: ['cloud-rain', 'Freezing rain'],
  71: ['cloud', 'Light snow'], 73: ['cloud', 'Snow'], 75: ['cloud', 'Heavy snow'], 77: ['cloud', 'Snow grains'],
  80: ['cloud-rain', 'Rain showers'], 81: ['cloud-rain', 'Rain showers'], 82: ['cloud-rain', 'Violent showers'], 85: ['cloud', 'Snow showers'], 86: ['cloud', 'Snow showers'],
  95: ['zap', 'Thunderstorm'], 96: ['zap', 'Thunderstorm, hail'], 99: ['zap', 'Thunderstorm, hail'],
};
export const codeOf = (c) => CODES[c] || ['cloud', 'Unknown'];
