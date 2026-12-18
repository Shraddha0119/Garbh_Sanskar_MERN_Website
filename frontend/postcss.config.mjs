// Builds the dark theme from the light colours. See scripts/postcss-dark-theme.mjs.
import darkTheme from './scripts/postcss-dark-theme.mjs';

export default { plugins: [darkTheme()] };
