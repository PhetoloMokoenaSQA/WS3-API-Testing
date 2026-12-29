import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './Tests',

  timeout: 30000,

  retries: 0,

  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000'
  },

  reporter: [
    ['list'],
    ['html', {
      outputFolder: 'Reports/playwright',
      open: 'never'
    }],
    ['junit', {
      outputFile: 'Reports/api-results.xml'
    }]
  ]
});