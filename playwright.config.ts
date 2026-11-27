import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://localhost:3100'
const viewport = { width: 1280, height: 720 }
const chromium = { ...devices['Desktop Chrome'], viewport }

export default defineConfig({
    testDir: './e2e',
    outputDir: 'test-results',
    workers: 1,
    forbidOnly: Boolean(process.env.CI),
    reporter: [
        ['list'],
        ['html', { open: 'never' }],
        ['junit', { outputFile: 'test-results/junit.xml' }],
    ],
    use: {
        baseURL,
        launchOptions: { slowMo: process.env.E2E_SLOW_MO === '1' ? 500 : 0 },
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
    },
    projects: [
        { name: 'chromium', use: chromium },
        { name: 'chromium-video', use: { ...chromium, video: 'on' } },
    ],
    webServer: {
        command: 'npm run dev -- --hostname localhost --port 3100',
        url: `${baseURL}/login`,
        reuseExistingServer: false,
        timeout: 120_000,
        env: { NEXT_PUBLIC_API_URL: 'http://localhost:8190/api' },
    },
})
