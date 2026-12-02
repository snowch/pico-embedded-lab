// Follows the sister course's Playwright desktop/phone configuration.
import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  timeout: 60000,
  workers: 2,
  reporter: [['list'], ['html', {open:'never'}]],
  use: {
    baseURL: 'http://127.0.0.1:4220',
    headless: true,
    launchOptions: process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {},
    trace:'retain-on-failure',
  },
  webServer: {
    command:'python3 -m http.server 4220 --bind 127.0.0.1 --directory site',
    url:'http://127.0.0.1:4220',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {name:'desktop-light',use:{viewport:{width:1440,height:1000},colorScheme:'light'}},
    {name:'desktop-dark',use:{viewport:{width:1440,height:1000},colorScheme:'dark'}},
    {name:'phone-360-light',use:{viewport:{width:360,height:800},isMobile:true,hasTouch:true,colorScheme:'light'}},
    {name:'phone-390-dark',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}},
  ],
});
