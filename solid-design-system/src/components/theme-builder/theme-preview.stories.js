// File: src/components/theme-builder/theme-preview.stories.js
import { html } from "lit";
import "./theme-preview.js";

export default {
  title: "Foundations/Theme Configurator",
  component: "theme-preview",
  render: (args) => Template(args),
  parameters: { layout: "fullscreen" },
  argTypes: {
    baseSize: { control: "number", name: "Base Size (px)" },
    typeRatio: {
      control: { type: "select" },
      options: [1.067, 1.125, 1.2, 1.25, 1.333, 1.414, 1.5, 1.618],
      name: "Type Scale Ratio",
    },
    brandPrimary: { control: "color", name: "Brand 1" },
    brandSecondary: { control: "color", name: "Brand 2" },
    brandTertiary: { control: "color", name: "Brand 3" },
    colorSlate: { control: "color", name: "Slate Base" },
    colorNeutral: { control: "color", name: "Neutral Base" },
    colorSuccess: { control: "color", name: "Success Base" },
    colorWarning: { control: "color", name: "Warning Base" },
    colorDanger: { control: "color", name: "Danger Base" },
    colorFocus: { control: "color", name: "Focus Base" },
    fontExpressive: { control: "text", name: "Expressive (EN)" },
    fontInformative: { control: "text", name: "Informative (EN)" },
    fontArExpressive: { control: "text", name: "Expressive (AR)" },
    fontArInformative: { control: "text", name: "Informative (AR)" },
    baseLineHeight: { control: "number", name: "Base Line Height" },
  },
};

const Template = (args) => html`
  <theme-preview
    fontExpressive="${args.fontExpressive}"
    fontInformative="${args.fontInformative}"
    fontArExpressive="${args.fontArExpressive}"
    fontArInformative="${args.fontArInformative}"
    baseSize="${args.baseSize}"
    typeRatio="${args.typeRatio}"
    baseLineHeight="${args.baseLineHeight}"
    brandPrimary="${args.brandPrimary}"
    brandSecondary="${args.brandSecondary}"
    brandTertiary="${args.brandTertiary}"
    colorSlate="${args.colorSlate}"
    colorNeutral="${args.colorNeutral}"
    colorSuccess="${args.colorSuccess}"
    colorWarning="${args.colorWarning}"
    colorDanger="${args.colorDanger}"
    colorFocus="${args.colorFocus}"
  ></theme-preview>
`;

export const StickerSheet = {
  args: {
    fontExpressive: "Playfair Display",
    fontInformative: "Inter",
    fontArExpressive: "Amiri",
    fontArInformative: "Cairo",
    baseSize: 16,
    typeRatio: 1.25,
    baseLineHeight: 1.6,
    brandPrimary: "#3b82f6",
    brandSecondary: "#8b5cf6",
    brandTertiary: "#d946ef",
    colorSlate: "#64748b",
    colorNeutral: "#6b7280",
    colorSuccess: "#22c55e",
    colorWarning: "#f59e0b",
    colorDanger: "#ef4444",
    colorFocus: "#6366f1",
  },
};
