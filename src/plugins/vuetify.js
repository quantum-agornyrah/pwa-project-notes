import { createVuetify } from 'vuetify';
import 'vuetify/styles';
import '@mdi/font/css/materialdesignicons.css';

// Pick the initial theme before the first render to avoid a flash:
// saved choice wins, otherwise follow the OS preference.
const saved = localStorage.getItem('notes-theme');
const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
const initialTheme = saved || (prefersDark ? 'dark' : 'light');

export default createVuetify({
  theme: {
    defaultTheme: initialTheme,
    themes: {
      light: {
        dark: false,
        colors: {
          primary: '#1a73e8',
          secondary: '#5f6368',
          background: '#f4f6fb',
          surface: '#ffffff',
          'on-surface': '#1f2328'
        }
      },
      dark: {
        dark: true,
        colors: {
          primary: '#8ab4f8',
          secondary: '#9aa0a6',
          background: '#111318',
          surface: '#1b1e24',
          'on-surface': '#e6e9ef',
          warning: '#fdd663'
        }
      }
    }
  }
});
