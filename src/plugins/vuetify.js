import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi'

export default createVuetify({
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: { mdi },
  },
  theme: {
    defaultTheme: 'system',
    themes: {
      light: {
        dark: false,
        colors: {
          primary: '#6750a4',
          surface: '#fffbfe',
          background: '#f6f2fa',
        },
      },
      dark: {
        dark: true,
        colors: {
          primary: '#d0bcff',
          surface: '#2b2930',
          background: '#1e1e2e',
        },
      },
    },
  },
})
