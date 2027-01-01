// Compare two production builds against the same loopback fixture and fixed network delay.
import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const phase = process.argv[2];
if (!['before', 'after'].includes(phase)) throw new Error('Expected before or after');
const origin = 'http://127.0.0.1:3216';
const dir = 'docs/evidence/customer-ux';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  for (const mobile of [false,true]) {
    const page = await browser.newPage({ viewport: { width: mobile ? 390 : 1440, height: 900 }, hasTouch: mobile, isMobile: mobile });
    await page.route('**/_next/data/**', async route => {
      await new Promise(resolve => setTimeout(resolve, 1200));
      await route.continue();
    });
    let count = 0, jsonBytes = 0;
    const responses = [];
    page.on('response', r => {
      if (r.url().includes('/_next/data/')) {
        count++;
        responses.push(r.body().then(b => { jsonBytes += b.length; }).catch(()=>{}));
      }
    });
    await page.goto(origin);
    const badge = page.getByText('قسم رئيسي', {exact:true}).first();
    await badge.scrollIntoViewIfNeeded(); await page.evaluate(()=>document.fonts.ready);
    console.log('badge',phase,mobile,await badge.evaluate(el=>{const s=getComputedStyle(el);return [s.fontFamily,s.fontSize,s.lineHeight,s.letterSpacing,s.textTransform,s.transform,document.fonts.check('12px Cairo')]}));
    if (!mobile) await badge.locator('../../..').screenshot({path:dir+'/'+phase+'-badge.png'});
    for (const pass of ['cold','warm']) {
      if (mobile) await page.getByTestId('mobile-menu-trigger').tap();
      const trigger=mobile?page.getByTestId('mobile-nav-drawer').getByRole('button',{name:'جميع المنتجات',exact:true}):page.getByTestId('nav-tab-all-products');
      await trigger.evaluate((el,event)=>el.addEventListener(event,()=>{window.started=performance.now()},{once:true}),mobile?'touchstart':'click');
      const initial=count, bytes=jsonBytes;
      if(mobile)await trigger.tap();else await trigger.click();
      const target=page.locator('[data-testid="route-pending"], [data-testid="catalog-product-grid"]').first();
      await target.waitFor(); const feedback=await page.evaluate(()=>performance.now()-window.started);
      await page.getByTestId('catalog-product-grid').waitFor();
      const content=await page.evaluate(()=>performance.now()-window.started);
      await Promise.all(responses);
      console.log('nav',phase,mobile,pass,{feedback,content,requests:count-initial,jsonBytes:jsonBytes-bytes,js:await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('/_next/static/')&&e.name.includes('.js')).reduce((n,e)=>n+e.encodedBodySize,0))});
      if(pass==='cold'){
        await page.getByTestId('quick-subcat-strip').scrollIntoViewIfNeeded();
        await page.getByTestId('subcategory-quick-browse').screenshot({path:dir+'/'+phase+(mobile?'-mobile':'-desktop')+'-categories.png'});
        await page.goBack(); await expect(page.getByTestId('hero-carousel')).toBeVisible();
      }
    }
    await page.close();
  }
} finally { await browser.close(); }
