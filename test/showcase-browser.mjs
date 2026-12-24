import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { serveStorybook } from '../scripts/serve-storybook.mjs';

const server=process.env.STORYBOOK_URL?{origin:process.env.STORYBOOK_URL.replace(/\/$/,''),close:async()=>{}}:await serveStorybook();
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1440,height:1100},reducedMotion:'reduce'});
const errors=[];const results=[];
page.on('pageerror',error=>errors.push(error.message));
async function open(id,globals='theme:light;direction:ltr;baseSize:16') {
  await page.goto(`${server.origin}/?path=/story/${id}${globals?`&globals=${globals}`:''}`);
  await page.frameLocator('#storybook-preview-iframe').locator('system-showcase').waitFor({timeout:20000});
  const canvas=page.frame({name:'storybook-preview-iframe'});
  await canvas.waitForFunction(()=>{const el=document.querySelector('system-showcase');return el?.frameReady && el.contrast>0 && !el.frameError;},null,{timeout:20000});
  await page.getByRole('tab',{name:/^Controls/}).click();
  assert.equal(await canvas.locator('system-showcase input, system-showcase select, system-showcase textarea, system-showcase aside, system-showcase nav, system-showcase details').count(),0,'Canvas must not contain a second controller');
  assert.equal(await canvas.getByRole('button',{name:'Save preview',exact:true}).count(),0);
  const native=canvas.childFrames().find(frame=>frame.url().includes('/src/showcase/preview.html'));
  assert.ok(native);return {canvas,native};
}
async function waitApplied(canvas) {
  await canvas.waitForFunction(()=>{const el=document.querySelector('system-showcase');return el.renderRoot.querySelector('iframe').contentDocument.querySelector('#preview').dataset.sequence===String(el.sequence);});
}
try {
  await mkdir('.artifacts/showcases',{recursive:true});
  for(const id of ['solid']) {
    console.log('Checking native Storybook controls',id);
    let {canvas,native}=await open(`design-systems-${id}-foundations--typography`);
    assert.equal(await page.locator('[id^="control-font"]').count(),4);
    assert.equal(await page.locator('#control-label').count(),0,'Typography only shows relevant native controls');
    await page.locator('#control-fontInformative').fill('Georgia, serif');
    await native.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--specimen-informative-en').includes('Georgia'));
    await page.getByTitle('Reset controls',{exact:true}).click();
    await native.waitForFunction(()=>!getComputedStyle(document.documentElement).getPropertyValue('--specimen-informative-en').includes('Georgia'));
    await page.screenshot({path:`.artifacts/showcases/${id}-native-storybook.png`,fullPage:true});

    ({canvas,native}=await open(`design-systems-${id}-foundations--colors`));
    const seed='palette_brand_1';
    const variable='--brand-1-500';
    await page.locator(`#control-${seed}`).fill('rgb(52, 86, 120)');
    await page.locator(`#control-${seed}`).press('Tab');
    await native.waitForFunction(variable=>getComputedStyle(document.documentElement).getPropertyValue(variable).trim()==='#345678',variable);
    await page.getByTitle('Reset controls',{exact:true}).click();
    await native.waitForFunction(variable=>getComputedStyle(document.documentElement).getPropertyValue(variable).trim()!=='#345678',variable);

    ({canvas,native}=await open(`design-systems-${id}-components-button--primary`));
    const tag='solid-button';const button=native.locator(tag).first().getByRole('button');
    assert.equal(await page.locator('#control-component').count(),0,'Sidebar selects the component');
    await page.locator('#control-padding').selectOption('large');
    await native.waitForFunction(tag=>getComputedStyle(document.querySelector(tag).shadowRoot.querySelector('button')).paddingInlineEnd==='24px',tag);
    assert.equal(await button.evaluate(el=>getComputedStyle(el).paddingInlineEnd),'24px');
    await page.locator('#control-state').selectOption('loading');
    await native.waitForFunction(tag=>document.querySelector(tag).shadowRoot.querySelector('button').getAttribute('aria-busy')==='true',tag);
    await page.getByTitle('Reset controls',{exact:true}).click();
    await native.waitForFunction(tag=>document.querySelector(tag).shadowRoot.querySelector('button').getAttribute('aria-busy')!=='true',tag);
    await button.click();await native.getByRole('status').filter({hasText:'nothing was saved or sent'}).waitFor();

    await page.locator('#control-state').selectOption('loading');
    await native.waitForFunction(tag=>document.querySelector(tag).shadowRoot.querySelector('button').getAttribute('aria-busy')==='true',tag);
    const label=(await native.locator(tag).first().textContent()).trim();assert.ok(label);
    assert.equal(await native.locator(tag).first().getByRole('button',{name:label}).count(),1,'Loading keeps the label in the accessible name');
    assert.equal(await button.getAttribute('aria-disabled'),'true');
    const before=await native.evaluate(()=>window.__clicks=0);
    await native.evaluate(tag=>{document.querySelector(tag).addEventListener('click',()=>window.__clicks++);},tag);
    await button.click({force:true});await button.click({force:true});
    assert.equal(await native.evaluate(()=>window.__clicks),before,'Loading prevents repeat activation');
    await page.getByTitle('Reset controls',{exact:true}).click();
    await native.waitForFunction(tag=>document.querySelector(tag).shadowRoot.querySelector('button').getAttribute('aria-busy')!=='true',tag);

    ({canvas,native}=await open(`design-systems-${id}-components-button--contexts`));
    const contexts=await native.locator(`${tag}`).count();
    assert.equal(contexts,9,'Only supported contexts are rendered');
    assert.equal(await page.locator('#control-context').count(),0,'Contexts story does not expose a competing context control');

    ({canvas,native}=await open(`design-systems-${id}-components-input--direction`,'theme:light;direction:rtl;baseSize:16'));
    const inputTag='solid-input';
    const dirs=await native.evaluate(tag=>[...document.querySelectorAll(tag)].map(el=>{const input=el.shadowRoot.querySelector('input');return [input.type,getComputedStyle(input).direction];}),inputTag);
    for(const [type,dir] of dirs) if(['email','url','tel'].includes(type)) assert.equal(dir,'ltr',`${type} stays LTR in RTL`);
    assert.ok(dirs.some(([type,dir])=>type==='text'&&dir==='rtl'),'Arabic text field is RTL');
    assert.equal(await native.evaluate(()=>document.documentElement.lang),'ar');

    ({canvas,native}=await open(`design-systems-${id}-components-input--accessibility`));
    const report=await native.locator('[data-a11y-report]').allInnerTexts();
    assert.ok(report.every(text=>!/missing/.test(text)),'Every field has a programmatic label');
    assert.match(report[1],/aria-invalid\s+true/);
    assert.ok(!/Described by\s+none/.test(report[1]),'Error message is associated');

    ({canvas,native}=await open(`design-systems-${id}-components-input--playground`));
    await page.locator('#control-fieldState').selectOption('readonly');
    await native.waitForFunction(tag=>document.querySelector(tag).shadowRoot.querySelector('input').readOnly,inputTag);
    await page.getByTitle('Reset controls',{exact:true}).click();
    await native.waitForFunction(tag=>!document.querySelector(tag).shadowRoot.querySelector('input').readOnly,inputTag);

    ({canvas,native}=await open(`design-systems-${id}-foundations--radius`,'theme:light;direction:ltr;baseSize:16;canvas:ink;radius:pill'));
    assert.equal(await native.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--radius-md').trim()),'999px');
    assert.equal(await native.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(12, 26, 37)');
    await page.locator('#storybook-panel-root').getByText('Token overrides',{exact:true}).first().waitFor();
    const overrideVar='--radius-lg';
    await page.evaluate(v=>window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:new URLSearchParams(location.search).get('path').split('/').pop(),updatedArgs:{tokenOverrides:{[v]:'3px','--unknown':'red'}}}),overrideVar);
    await native.waitForFunction(v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim()==='3px',overrideVar);
    assert.equal(await native.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--unknown').trim()),'');
    await page.getByTitle('Reset controls',{exact:true}).click();
    await native.waitForFunction(v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim()!=='3px',overrideVar);

    ({canvas,native}=await open(`design-systems-${id}-foundations--typography`,'theme:dark;direction:rtl;baseSize:18'));
    assert.equal(await native.evaluate(()=>document.documentElement.dataset.theme),'dark');
    assert.equal(await native.evaluate(()=>document.documentElement.dir),'rtl');
    assert.equal(await native.evaluate(()=>getComputedStyle(document.documentElement).fontSize),'18px');
    await page.setViewportSize({width:375,height:900});await waitApplied(canvas);
    assert.equal(await canvas.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    assert.equal(await native.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    await page.setViewportSize({width:1440,height:1100});
    results.push({system:id,nestedControllers:0,nativeControls:'PASS',fontReset:'PASS',paletteReset:'PASS',buttonStates:'PASS',loading:'PASS',contexts:'PASS',inputDirection:'PASS',inputAssociations:'PASS',tokenOverrides:'PASS',canvasRadiusGlobals:'PASS',toolbar:'PASS',mobile:'PASS'});
    console.log('PASS',id,'Storybook Controls, reset, toolbar, native previews, no nested controllers');
  }
  assert.deepEqual(errors,[]);
  await writeFile('.artifacts/showcases/native-controls-results.json',JSON.stringify(results,null,2));
} finally {await browser.close();await server.close();}
