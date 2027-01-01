// Run a production build pointing to the populated UX fixture on port 3998.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
const site = 'http://127.0.0.1:3216', api = 'http://127.0.0.1:3998';
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const violations = [], json = [], observations = [];
async function session(width = 1440) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.on('pageerror', e => violations.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) violations.push(m.text()); });
  page.on('request', r => {
    if (new URL(r.url()).searchParams.has('_rsc') || Object.keys(r.headers()).some(k => /^(rsc|next-router-state-tree|next-router-prefetch)$/.test(k))) violations.push(r.url());
    if (!['GET','HEAD','OPTIONS'].includes(r.method())) violations.push(r.method());
  });
  page.on('response', r => {
    if (/text\/x-component/.test(r.headers()['content-type'])) violations.push(r.url());
    if (r.ok() && (r.url().includes('/_next/data/') || r.url().startsWith(api+'/api/'))) {
      observations.push(r.json().then(body => { assert.ok(body.data || body.pageProps); json.push(new URL(r.url()).pathname); }).catch(e => {
        if (!r.request().failure()) violations.push(String(e));
      }));
    }
  });
  return page;
}
try {
  const p = await session(), id = s => p.getByTestId(s);
  await p.clock.install(); await p.goto(site);
  const hero = id('hero-carousel');
  await expect(id('hero-slide-panel-2')).toBeAttached();
  // A manual transition gives the timer an exact starting point.
  await id('hero-slide-dot-1').click(); await p.mouse.move(0,0);
  await p.evaluate(()=>document.activeElement.blur());
  for (const index of [2,0,1,2,0,1]) {
    await p.clock.runFor(5000);
    await expect(hero).toHaveAttribute('data-active-slide',String(index));
  }
  await hero.hover(); await p.clock.runFor(6000);
  await expect(hero).toHaveAttribute('data-pause-reason','hover');
  await expect(hero).toHaveAttribute('data-active-slide','1'); await p.mouse.move(0,0);
  await p.keyboard.press('Tab'); await hero.focus(); await p.clock.runFor(6000);
  await expect(hero).toHaveAttribute('data-pause-reason','focus');
  await expect(hero).toHaveAttribute('data-active-slide','1'); await hero.blur();
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  await p.clock.runFor(6000); await expect(hero).toHaveAttribute('data-active-slide','1');
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await id('hero-pause').click(); await p.mouse.move(0,0); await p.clock.runFor(10000);
  await expect(hero).toHaveAttribute('data-active-slide','1');
  await id('hero-next-btn').click(); await expect(hero).toHaveAttribute('data-active-slide','2');
  await id('hero-prev-btn').click(); await expect(hero).toHaveAttribute('data-active-slide','1');
  await id('hero-pause').click(); await id('lang-toggle-btn').click();
  await p.clock.runFor(5000); await expect(hero).toHaveAttribute('data-active-slide','2');
  await p.emulateMedia({reducedMotion:'reduce'}); await expect(hero).toHaveAttribute('data-paused','true');
  await p.clock.runFor(10000); await expect(hero).toHaveAttribute('data-active-slide','2');
  await id('nav-tab-cooling-solutions').click(); await expect(id('service-detail-gallery')).toBeVisible();
  await p.goBack(); await expect(hero).toHaveAttribute('data-active-slide','0');
  await p.goForward(); await expect(id('service-detail-gallery')).toBeVisible();
  await p.goto(site+'/services/service-cooling'); assert.equal(new URL(p.url()).pathname,'/services/cooling-solutions');
  assert.equal((await p.goto(site+'/services/ux-unknown')).status(),404);
  await p.close(); console.log('PASS carousel, language, reduced motion, canonical cooling and 404');

  const phone=await session(390);
  await phone.goto(site);
  for(const lang of ['ar','en']) {
    if(lang==='en')await phone.getByTestId('lang-toggle-btn').click();
    const name=lang==='ar'?'حلول التبريد':'Cooling Solutions';
    await phone.getByTestId('mobile-menu-trigger').click();
    await phone.getByTestId('mobile-nav-drawer').getByRole('button',{name,exact:true}).click();
    await expect(phone).toHaveURL(/services\/cooling-solutions$/);
    await phone.goBack();
    await phone.locator('footer').getByRole('button',{name,exact:true}).click();
    await expect(phone.getByTestId('service-detail-gallery')).toBeVisible();
    await phone.goBack();
  }
  await phone.close();

  const q=await session(), grid=q.getByTestId('catalog-product-grid'), skeleton=q.getByTestId('catalog-skeleton');
  const fixture=(await (await fetch(api+'/api/catalog?limit=20')).json()).data;
  const hits=[], order=[], pending=[];
  let retry=false;
  await q.route(api+'/api/catalog?**', async route=>{
    const u=new URL(route.request().url()), sort=u.searchParams.get('sort'), search=u.searchParams.get('q');
    const wait={newest:1900,'price-asc':1450,'price-desc':1050}[sort] ?? 50;
    hits.push(u.search);
    await new Promise(r=>setTimeout(r,wait));
    order.push(sort);
    const item={...fixture.items[0],id:'sort-'+sort,name:{ar:'منتج '+sort,en:'Product '+sort}};
    const failed=search==='retry' && !retry; if(failed)retry=true;
    const items=search==='empty'?[]:[item];
    await route.fulfill({status:failed?503:200,headers:{'content-type':'application/json','access-control-allow-origin':'*','cache-control':'public, max-age=15'},body:JSON.stringify(failed?{error:{message:'Fixture'}}:{data:{...fixture,items,pagination:{page:1,limit:20,total:items.length,totalPages:items.length}}})});
    pending.push(sort);
  });
  await q.goto(site+'/catalog'); const select=q.locator('#catalog-sort-select');
  const feedback=await select.evaluate(el=>new Promise(resolve=>{
    el.addEventListener('change',()=>{const start=performance.now();const observer=new MutationObserver(()=>{
      if(document.querySelector('[data-testid="catalog-skeleton"]')){observer.disconnect();requestAnimationFrame(()=>resolve(performance.now()-start));}
    });observer.observe(document.body,{childList:true,subtree:true})},{once:true});
    el.value='newest';el.dispatchEvent(new Event('change',{bubbles:true}));
  }));
  await expect(skeleton).toBeVisible(); await expect(grid).toHaveCount(0);
  await expect(select).toHaveValue('newest'); await expect.poll(()=>hits.length).toBe(1);
  for(const [index,sort] of ['price-asc','price-desc'].entries()) {
    await select.selectOption(sort); await expect(select).toHaveValue(sort);
    await expect.poll(()=>hits.length).toBe(index+2);
  }
  await expect(q.getByTestId('product-card-sort-price-desc')).toBeVisible();
  await expect.poll(()=>pending.length).toBe(3); assert.deepEqual(order,['price-desc','price-asc','newest']);
  await expect(grid.locator('article')).toHaveCount(1); await expect(q.getByTestId('product-card-sort-price-desc')).toBeVisible();
  const search=q.getByRole('searchbox',{name:'تصفية بالاسم'});
  await search.fill('empty');await expect(q.getByRole('heading',{name:'لا توجد منتجات تطابق بحثك'})).toBeVisible();
  await search.fill('retry');await expect(q.getByRole('button',{name:'إعادة المحاولة',exact:true})).toBeVisible();
  await q.getByRole('button',{name:'إعادة المحاولة',exact:true}).click();await expect(grid).toBeVisible();
  const before=hits.length;await search.fill('');await expect(grid).toBeVisible();
  assert.equal(hits.length,before);console.log('PASS selection/skeleton ms',feedback,'out-of-order',order.slice(0,3),'warm query extra GET',hits.length-before);
  await q.route('**/api/catalog?**q=offline**', route=>route.abort('failed'));
  await search.fill('offline'); await expect(q.getByRole('button',{name:'إعادة المحاولة',exact:true})).toBeVisible();
  await q.close();

  const controls=await session();
  await controls.route(api+'/api/catalog?**', async route=>{
    await new Promise(r=>setTimeout(r,1250));
    await route.continue().catch(()=>{});
  });
  await controls.goto(site+'/catalog'); await controls.getByTestId('lang-toggle-btn').click();
  const panel=controls.getByTestId('catalog-sidebar-filters');
  const loading=controls.getByTestId('catalog-skeleton');
  await controls.getByRole('button',{name:'Page 2',exact:true}).click();
  await expect(controls.getByRole('button',{name:'Page 2',exact:true})).toHaveAttribute('aria-current','page');
  await expect(loading).toBeVisible();
  await panel.getByTestId('sidebar-cat-laptops').click();await expect(panel.getByTestId('sidebar-cat-laptops')).toHaveAttribute('aria-pressed','true');
  await expect(controls).toHaveURL(/page=1/);
  await panel.getByRole('button',{name:'USED',exact:true}).click();
  await panel.getByRole('checkbox',{name:'On Request',exact:true}).check();
  await panel.getByRole('button',{name:'< $100',exact:true}).click();
  await panel.getByRole('checkbox',{name:'Fixture Brand',exact:true}).check();
  await panel.getByRole('checkbox',{name:'Red',exact:true}).check();
  await expect(loading).toBeVisible();
  let intended = new URL(controls.url()).searchParams;
  for (const [k,v] of Object.entries({category:'laptops',condition:'USED',availability:'ON_REQUEST',maxPriceUsd:'100',brand:'pixel'})) assert.equal(intended.get(k),v);
  assert.ok(intended.has('attribute'));
  await panel.getByTestId('sidebar-reset-filters').click();
  await expect(panel.getByRole('checkbox',{name:'Red',exact:true})).not.toBeChecked();
  await expect(controls.getByTestId('catalog-product-grid')).toBeVisible();
  await controls.goto(site+'/category/laptops');
  await controls.route('**/_next/data/**/category/laptops/new-laptops.json**',async route=>{
    await new Promise(r=>setTimeout(r,1250)); await route.continue();
  });
  await controls.getByTestId('quick-subcat-new-laptops').click();
  await expect(controls.getByTestId('quick-subcat-new-laptops')).toHaveAttribute('aria-pressed','true');
  await expect(loading).toBeVisible(); await expect(controls.getByTestId('catalog-product-grid')).toBeVisible();
  await expect(controls).toHaveURL(/category\/laptops\/new-laptops/);
  assert.match(await controls.getByRole('navigation',{name:'مسار التصفح'}).innerText(),/new-laptops/);
  await controls.close();console.log('PASS pending pagination, category, condition, availability, price, attribute, reset and dynamic route');
  for (const width of [320,390,768,1440]) {
    const page=await session(width);
    await page.goto(site);
    for(const lang of ['ar','en']) {
      if(lang==='en')await page.getByTestId('lang-toggle-btn').click();
      const badge=page.getByText(lang==='ar'?'قسم رئيسي':'FEATURED',{exact:true}).first();
      await badge.scrollIntoViewIfNeeded();
      const family=await badge.evaluate(el=>getComputedStyle(el).fontFamily);
      assert.ok(family.includes(lang==='ar'?'Cairo':'JetBrains'));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await page.goto(site+'/catalog');
    for(const lang of ['ar','en']) {
      if(lang==='en')await page.getByTestId('lang-toggle-btn').click();
      await expect(page.locator('html')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');
      const strip=page.getByTestId('quick-subcat-strip');
      assert.ok(await strip.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      const expand=page.locator('[aria-controls="subcategory-choices"]');
      await expand.click();await expect(page.getByTestId('quick-subcat-child-14')).toBeVisible();
      await page.getByTestId('quick-subcat-child-14').click();await expand.click();
      await expect(page.getByTestId('quick-subcat-child-14')).toBeVisible();
      await expect(page.getByTestId('quick-usecase-row')).toHaveCount(0);
      if(width<1024)await page.getByTestId('mobile-filter-trigger').click();
      const panel=page.locator('[data-testid="catalog-sidebar-filters"]:visible');
      await expect(panel).toHaveCount(1);
      await panel.getByTestId('sidebar-usecase-gaming').click();await expect(page).toHaveURL(/useCase=gaming/);
      if(width<1024){await page.keyboard.press('Escape');await expect(page.getByTestId('mobile-filter-trigger')).toBeFocused();}
      else {
        const aside=page.locator('aside').filter({has:panel});await aside.focus();
        const pos=await aside.evaluate(el=>{window.scrollTo(0,500);el.scrollTop=180;return [getComputedStyle(el).position,el.scrollTop,el.getBoundingClientRect().top,window.scrollY]});
        assert.equal(pos[0],'sticky');assert.ok(pos[1]>0&&pos[3]>0);console.log('sidebar',pos);
        await page.evaluate(()=>{document.documentElement.style.zoom='1.25';});
        assert.ok(await aside.evaluate(el=>el.clientHeight>0 && el.clientHeight<=innerHeight));
        await page.evaluate(()=>{document.documentElement.style.zoom='';});
        await page.keyboard.press('End');await page.locator('footer').scrollIntoViewIfNeeded();
        assert.ok(await aside.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('footer').getBoundingClientRect().top+1));
      }
      await page.getByTestId('active-filter-chips').getByRole('button',{name:lang==='ar'?'مسح الكل':'Clear All'}).click();
      await expect(page.getByTestId('catalog-product-grid')).toBeVisible();
    }
    await page.close();console.log('PASS wrapping, filters and directions',width);
  }
  // Native cache evidence must use an unrouted browser context: Playwright
  // interception disables Chromium's HTTP cache.
  const native = await session();
  await native.goto(site);
  const timings = [];
  for (const n of [0,1]) {
    const nav = native.getByTestId('nav-tab-all-products');
    await nav.evaluate(el => el.addEventListener('click', () => { window.clickTime = performance.now(); }, {once:true}));
    await nav.click(); await native.getByTestId('catalog-product-grid').waitFor();
    const sample = await native.evaluate(() => {
      const resources = performance.getEntriesByType('resource').filter(x=>x.name.includes('/_next/data/') && x.name.endsWith('/catalog.json'));
      return { ms:performance.now()-window.clickTime, bytes:resources.at(-1)?.transferSize, count:resources.length };
    });
    timings.push(sample);
    if (!n) {await native.goBack();await native.getByTestId('hero-carousel').waitFor();}
  }
  console.log('native cold/warm navigation',timings);
  assert.ok(timings[0].bytes > 0 && (timings[1].bytes === 0 || timings[1].count === timings[0].count));
  await native.close();
  await Promise.all(observations);
  assert.deepEqual(violations,[]);assert.ok(json.some(s=>s.startsWith('/_next/data'))&&json.includes('/api/catalog'));
  console.log('PASS network',json.length,'readable JSON, zero Flight and writes');
} finally { await browser.close(); }
