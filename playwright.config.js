const { defineConfig } = require('@playwright/test');
const remote = process.env.STATION_URL;
module.exports = defineConfig({
  testDir: 'tests/e2e',
  reporter: [['list'], ['html', {open:'never'}]],
  use: {baseURL: remote || 'http://127.0.0.1:8089/', trace:'retain-on-failure', ...(process.env.CHROME_CHANNEL ? {channel:process.env.CHROME_CHANNEL} : {})},
  projects:[{name:'mobile-375',use:{ viewport:{width:375,height:812},isMobile:true,hasTouch:true }},
    {name:'desktop-1440',use:{viewport:{width:1440,height:900}}}],
  ...(remote ? {} : {webServer:{command:'python3 -m http.server 8089 --bind 127.0.0.1',port:8089,reuseExistingServer:!process.env.CI}})
});
