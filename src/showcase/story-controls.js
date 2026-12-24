import { defaultSettings, normalizeSettings, getSystem } from './systems.js';
import { paletteSeeds, colorRampOverrides, sanitizeOverrides, foundationValues } from './foundations.js';
import { foundationStoryDocumentation, componentStoryDocumentation } from './foundation-documentation.js';

const choices = {
  font: ['brand','system','lato','arabic','serif','mono'], baseSize:['14','16','18','20'],
  ratio:['brand','1.067','1.125','1.2','1.25','1.333','1.414','1.5','1.618'],
  density:['comfortable','compact'],radius:['brand','square','soft','pill'],size:['small','medium','large'],
  padding:['auto','small','medium','large'],appearance:['filled','outlined','ghost'],
  context:['brand','secondary','tertiary','system','neutral','success','warning','danger','focus'],
  iconWeight:['regular','thin','light','bold','fill','duotone'],state:['default','disabled','loading'],
  fieldState:['default','error','warning','success','disabled','readonly'],
};
const names={fontInformative:'Informative / English',fontExpressive:'Expressive / English',fontArabicInformative:'Informative / Arabic',fontArabicExpressive:'Expressive / Arabic',label:'Label',fieldLabel:'Field label',helperText:'Helper text'};
const typography=['fontInformative','fontExpressive','fontArabicInformative','fontArabicExpressive'];
const icons=['leading','leadingIcon','trailing','trailingIcon','iconWeight'];
const actions=['label','size','padding','appearance','context',...icons,'state'];
const fields=['fieldLabel','helperText','size','padding','leading','trailing','iconWeight','fieldState'];
export const argTypes=Object.fromEntries(Object.entries(defaultSettings).map(([key,value])=>[key,{
  name:names[key] || key.replace(/([A-Z])/g,' $1').replace(/^./,letter=>letter.toUpperCase()),
  table:{category:typography.includes(key)?'Typography':icons.includes(key)?'Icons':['state','fieldState'].includes(key)?'State':['size','padding'].includes(key)?'Layout':'Content'},
  control:choices[key]?'select':typeof value==='boolean'?'boolean':'text',
  ...(choices[key]?{options:choices[key]}:{}),
  ...(key==='leadingIcon'?{if:{arg:'leading'}}:key==='trailingIcon'?{if:{arg:'trailing'}}:{}),
}]));
/** The brand font stacks each system ships; Controls start from these instead of empty strings. */
export function brandFonts(id) {
  const values=foundationValues(id);
  const informative=values['--font-family-informative'] || 'system-ui, sans-serif';
  const arabic=values['--font-family-ar-informative'] || values['--font-family-arabic'] || informative;
  return { fontInformative:informative, fontExpressive:values['--font-family-expressive'] || informative,
    fontArabicInformative:arabic, fontArabicExpressive:values['--font-family-ar-expressive'] || arabic };
}
export const seedKey=family=>`palette_${family.prefix.slice(2).replaceAll('-','_')}`;
const ratios={'minor-second':'1.067','major-second':'1.125','minor-third':'1.2','major-third':'1.25','perfect-fourth':'1.333','augmented-fourth':'1.414','perfect-fifth':'1.5','golden-ratio':'1.618'};

export function storyControlNames(id,view={}) {
  if(view.section==='Foundations') {
    if(view.category==='Typography') return typography;
    if(view.category==='Colors') return paletteSeeds(id).map(seedKey);
    return ['tokenOverrides'];
  }
  if(view.section==='Components') {
    const without=(list,...keys)=>list.filter(key=>!keys.includes(key));
    if(view.component==='Input') return {
      'field-states':without(fields,'fieldState'), 'field-sizes':['fieldLabel','helperText','leading','trailing','iconWeight'],
      'field-icons':['fieldLabel','helperText','size','padding','iconWeight','fieldState'], direction:['size','padding'], accessibility:['fieldLabel','helperText'],
    }[view.variant] || fields;
    if(view.component==='Icon') return ['leadingIcon','iconWeight'];
    if(view.component==='Typography') return ['label',...typography];
    if(view.component==='Button') return {
      appearances:without(actions,'appearance'), sizes:without(actions,'size'), padding:without(actions,'padding','state'),
      contexts:without(actions,'context'), icons:['label','size','appearance','context','leadingIcon','trailingIcon','iconWeight'],
      states:without(actions,'state'), content:without(actions,'label','state'),
    }[view.variant] || actions;
    if(['Icon button','Button group'].includes(view.component)) return actions;
    return ['label'];
  }
  return [...new Set([...actions,...fields])];
}
/** Match Storybook's HEX / RGB / HSL color-control formats. Seeds are opaque. */
export function normalizeSeed(value) {
  if (typeof value !== 'string') return null;
  value=value.trim();let channels;let alpha=1;
  if (/^#[\da-f]{3}$/i.test(value)) value='#'+[...value.slice(1)].map(c=>c+c).join('');
  if (/^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value)) {
    channels=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
    if(value.length===9) alpha=parseInt(value.slice(7,9),16)/255;
  } else {
    const match=value.match(/^(rgba?|hsla?)\(([^)]+)\)$/i);
    if(match) {
      const parts=match[2].trim().split(/[,\s/]+/).filter(Boolean);
      if(parts.length<3 || parts.length>4) return null;
      const numbers=parts.map(part=>parseFloat(part));
      if(numbers.some(number=>!Number.isFinite(number))) return null;
      if(parts[3]) alpha=parts[3].endsWith('%')?numbers[3]/100:numbers[3];
      if(match[1].toLowerCase().startsWith('rgb')) channels=numbers.slice(0,3).map((n,i)=>parts[i].endsWith('%')?n*2.55:n);
      else {
        const h=((numbers[0]%360)+360)%360,s=numbers[1]/100,l=numbers[2]/100;
        const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
        channels=(h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x]).map(n=>(n+m)*255);
      }
    } else if(globalThis.document && globalThis.CSS?.supports('color',value)) {
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.fillStyle=value;ctx.fillRect(0,0,1,1);
      const rgba=ctx.getImageData(0,0,1,1).data;channels=[...rgba.slice(0,3)];alpha=rgba[3]/255;
    }
  }
  if(!channels || alpha<0 || alpha>1 || channels.some(n=>!Number.isFinite(n)||n<0||n>255.001)) return null;
  return '#'+channels.map(n=>Math.round(n*alpha+255*(1-alpha)).toString(16).padStart(2,'0')).join('');
}
export function storyConfiguration(id,args,globals={},view={}) {
  const brand=brandFonts(id);
  const fonts=Object.fromEntries(typography.map(key=>[key,args[key]===brand[key]?'':args[key]]));
  const settings=normalizeSettings({...args,...fonts,
    theme:globals.theme || 'light', canvas:globals.canvas || 'default', locale:globals.direction==='rtl'?'ar':'en',
    baseSize:String(globals.baseSize || '16'), ratio:ratios[globals.typeScale] || 'brand',
    font:globals.fontFamily==='default'?'brand':globals.fontFamily || 'brand',
    density:globals.spacing==='compact'?'compact':'comfortable', radius:['square','soft','pill'].includes(globals.radius)?globals.radius:'brand',
    iconLibrary:globals.iconLibrary || 'brand',
    ...(view.component?{component:view.component}:{}),
  });
  if(!getSystem(id).contexts.includes(settings.context)) settings.context='brand';
  const overrides={};
  for(const family of paletteSeeds(id)) {
    const seed=normalizeSeed(args[seedKey(family)]);
    if(seed && seed.toLowerCase()!==family.anchor.value.toLowerCase()) Object.assign(overrides,colorRampOverrides(family,seed));
  }
  Object.assign(overrides,sanitizeOverrides(id,args.tokenOverrides,globalThis.CSS?.supports));
  return {settings,overrides};
}

export function controlLabels(id,view) {
  const seedLabels=Object.fromEntries(paletteSeeds(id).map(family=>[seedKey(family),family.label]));
  return storyControlNames(id,view).map(key=>key==='tokenOverrides'?'Token overrides':seedLabels[key] || argTypes[key]?.name || key);
}
export const specimenParameters=(id,view)=>{
  const description=view.section==='Foundations'
    ? foundationStoryDocumentation(id,view.category)
    : view.section==='Components'
      ? componentStoryDocumentation(id,view.component)
      : '';
  return {showcaseView:view,controls:{include:controlLabels(id,view)},...(description?{docs:{description:{story:description}}}:{})};
};
