import { html } from 'lit';
import '../components/system-showcase/system-showcase.js';
import { defaultSettings, getSystem } from './systems.js';
import { nativeSnippet } from './snippets.js';
import { paletteSeeds } from './foundations.js';
import { argTypes, seedKey, controlLabels, storyConfiguration, brandFonts } from './story-controls.js';
export { specimenParameters } from './story-controls.js';

export function showcaseMeta(id,title) {
  const families=paletteSeeds(id);
  const seeds=Object.fromEntries(families.map(family=>[seedKey(family),family.anchor.value]));
  const seedTypes=Object.fromEntries(families.map(family=>[seedKey(family),{name:family.label,control:'color',table:{category:'Palette seeds'},description:`Regenerates the ${family.label.toLowerCase()} ramp around its native ${family.anchor.path.at(-1)} shade.`}]));
  return {title,id:`design-systems-${id}`,parameters:{layout:'fullscreen',showcase:true,controls:{include:controlLabels(id)},backgrounds:{disable:true},
      docs:{source:{language:'html',transform:(code,context)=>{const view=context.parameters.showcaseView || {};return nativeSnippet(id,storyConfiguration(id,context.args,context.globals,view).settings,view);}}}},
    args:{...defaultSettings,...brandFonts(id),...seeds,tokenOverrides:{}},
    argTypes:{...argTypes,context:{...argTypes.context,options:getSystem(id).contexts},...seedTypes,tokenOverrides:{name:'Token overrides',control:'object',description:'CSS variable names and values for this specimen. Reset with Storybook’s Reset controls action.',table:{category:'Tokens'}}},
    render:(args,context)=>{
      const view=context.parameters.showcaseView || {};
      const {settings,overrides}=storyConfiguration(id,args,context.globals,view);
      return html`<system-showcase system-id=${id} .storySettings=${settings} .tokenOverrides=${overrides} .initialView=${view}></system-showcase>`;
    },
  };
}
