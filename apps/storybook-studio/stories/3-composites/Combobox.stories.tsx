import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Combobox, type ComboboxOption } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs } from "../support.js";

const COUNTRIES: ComboboxOption[] = [
  { value: "ar", label: "Argentina", description: "Buenos Aires" },
  { value: "au", label: "Australia", description: "Canberra" },
  { value: "at", label: "Austria", description: "Vienna" },
  { value: "bh", label: "Bahrain", description: "Manama" },
  { value: "be", label: "Belgium", description: "Brussels" },
  { value: "br", label: "Brazil", description: "Brasília" },
  { value: "ca", label: "Canada", description: "Ottawa" },
  { value: "cl", label: "Chile", description: "Santiago" },
  { value: "cn", label: "China", description: "Beijing" },
  { value: "dk", label: "Denmark", description: "Copenhagen" },
  { value: "eg", label: "Egypt", description: "Cairo" },
  { value: "fi", label: "Finland", description: "Helsinki" },
  { value: "fr", label: "France", description: "Paris" },
  { value: "de", label: "Germany", description: "Berlin" },
  { value: "in", label: "India", description: "New Delhi" },
  { value: "ie", label: "Ireland", description: "Dublin" },
  { value: "it", label: "Italy", description: "Rome" },
  { value: "jp", label: "Japan", description: "Tokyo" },
  { value: "jo", label: "Jordan", description: "Amman" },
  { value: "kw", label: "Kuwait", description: "Kuwait City" },
  { value: "lb", label: "Lebanon", description: "Beirut" },
  { value: "ma", label: "Morocco", description: "Rabat" },
  { value: "nl", label: "Netherlands", description: "Amsterdam" },
  { value: "nz", label: "New Zealand", description: "Wellington" },
  { value: "no", label: "Norway", description: "Oslo" },
  { value: "om", label: "Oman", description: "Muscat" },
  { value: "pt", label: "Portugal", description: "Lisbon" },
  { value: "qa", label: "Qatar", description: "Doha" },
  { value: "sa", label: "Saudi Arabia", description: "Riyadh" },
  { value: "es", label: "Spain", description: "Madrid" },
  { value: "se", label: "Sweden", description: "Stockholm" },
  { value: "ch", label: "Switzerland", description: "Bern" },
  { value: "tn", label: "Tunisia", description: "Tunis" },
  { value: "ae", label: "United Arab Emirates", description: "Abu Dhabi" },
  { value: "gb", label: "United Kingdom", description: "London" },
  { value: "us", label: "United States", description: "Washington, D.C." },
];

const meta: Meta<typeof Combobox> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/Combobox",
  id: "studio-3-composites-combobox",
  component: Combobox,
  parameters: { uxms: { component: "combobox" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("combobox"), ...hiddenArgTypes("options", "value", "onValueChange") },
  args: { ...(({ ...schemaBooleanArgs("combobox"), label: "Country", description: "", placeholder: "Start typing a country", options: COUNTRIES })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "24rem", minBlockSize: "24rem" }}>
      <Combobox {...args} />
    </div>
  ),
};

function CountryPicker() {
  const [country, setCountry] = useState<string | null>("lb");
  const selected = COUNTRIES.find((c) => c.value === country);
  return (
    <div style={{ display: "grid", gap: "0.75rem", maxInlineSize: "24rem", minBlockSize: "26rem", alignContent: "start" }}>
      <Combobox
        label="Country of residence"
        description="Used for tax and delivery estimates."
        required
        options={COUNTRIES}
        value={country}
        onValueChange={(value) => setCountry(value)}
        placeholder="Start typing a country"
        name="country"
      />
      <p style={{ margin: 0 }}>{selected ? `Deliveries ship from our ${selected.label} partner (capital: ${selected.description}).` : "No country selected yet."}</p>
    </div>
  );
}

 const __studioPreset_CountryPickerSpecimen: Story = {
  name: "Country picker",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Country picker"
      note="Type to filter (“land” finds Finland, Ireland, Netherlands, New Zealand, Switzerland…). Down/Up open the list and move the active option, Enter selects, Escape closes and then clears, Home/End return to editing. Leaving the field restores the last valid country."
    >
      <CountryPicker />
    </Specimen>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States" note="Errors set aria-invalid and are announced; disabled options are skipped by the arrow keys and exposed with aria-disabled.">
      <div className="specimen__grid">
        <Combobox {...args} label="Billing country" defaultValue="fr" />
        <Combobox {...args} label="Shipping country" status="error" message="We do not ship to this country yet; choose another." defaultValue="nz" />
        <Combobox
          {...args}
          label="Office"
          description="Closed offices are unavailable."
          options={[
            { value: "bey", label: "Beirut", description: "Lebanon" },
            { value: "dxb", label: "Dubai", description: "United Arab Emirates" },
            { value: "lon", label: "London", description: "Closed for renovation", disabled: true },
            { value: "par", label: "Paris", description: "France" },
          ]}
        />
        <Combobox {...args} label="Region" disabled description="Set by your organisation." defaultValue="ae" />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["shape", "status"] } },
  render: (args) => (
    <Specimen title="Sizes" note="Height, type and the toggle button follow the size.">
      {(["sm", "md", "lg"] as const).map((size) => (
        <Row key={size} label={size}>
          <div style={{ inlineSize: "min(100%, 22rem)" }}>
            <Combobox {...args} size={size} label={`Country (${size})`} defaultValue="jo" message={args.status === "error" ? "Choose a supported country." : ""} />
          </div>
        </Row>
      ))}
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Country picker": __studioPreset_CountryPickerSpecimen,
  "States": __studioPreset_States,
  "Sizes": __studioPreset_Sizes,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
