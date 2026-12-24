import { useState } from "react";
import {
  Button,
  Calendar,
  Card,
  Checkbox,
  DataTable,
  Dialog,
  Input,
  Select,
  StudioProvider,
  Tabs,
  type TableColumn,
} from "@uxms/components-react";
import type { StudioConfiguration } from "@uxms/validation-engine";

type Row = { plan: string; seats: number; price: number; renewal: string };
const PLANS: Row[] = [
  { plan: "Starter", seats: 5, price: 49, renewal: "Monthly" },
  { plan: "Team", seats: 25, price: 199, renewal: "Monthly" },
  { plan: "Business", seats: 100, price: 699, renewal: "Yearly" },
  { plan: "Enterprise", seats: 500, price: 2490, renewal: "Yearly" },
];
const money = new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const COLUMNS: TableColumn<Row>[] = [
  { key: "plan", header: "Plan", rowHeader: true },
  { key: "seats", header: "Seats", align: "end" },
  { key: "price", header: "Price", align: "end", format: (v) => money.format(Number(v)) },
  { key: "renewal", header: "Renewal", sortable: false },
];

const THEMES = [
  { value: "corporate", label: "Corporate" },
  { value: "luxury", label: "Luxury" },
  { value: "playful", label: "Playful" },
];

export interface AppProps {
  /** Configuration whose exported CSS is loaded on the page (component and recipe layers resolve at runtime). */
  configuration: StudioConfiguration;
}

/**
 * Product page built only from `@uxms/components-react` and the exported tokens.css.
 * `injectCss={false}`: the page's stylesheet is the single source of token values.
 */
export function App({ configuration }: AppProps) {
  const [theme, setTheme] = useState("corporate");
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [dir, setDir] = useState<"ltr" | "rtl">("ltr");
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<string | undefined>();

  return (
    <StudioProvider theme={theme} mode={mode} dir={dir} lang={dir === "rtl" ? "ar" : "en"} configuration={configuration} injectCss={false} className="demo">
      <header className="demo__header">
        <p className="demo__brand">Lagoon Studio</p>
        <div className="demo__switches">
          <Select label="Theme" size="sm" options={THEMES} value={theme} onChange={(e) => setTheme(e.target.value)} />
          <Select label="Mode" size="sm" options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} value={mode} onChange={(e) => setMode(e.target.value as "light" | "dark")} />
          <Select label="Direction" size="sm" options={[{ value: "ltr", label: "Left to right" }, { value: "rtl", label: "Right to left" }]} value={dir} onChange={(e) => setDir(e.target.value as "ltr" | "rtl")} />
        </div>
      </header>

      <main className="demo__main">
        <section aria-labelledby="demo-hero" className="demo__hero">
          <h1 id="demo-hero">One engine. Every product surface.</h1>
          <p>This page is a plain React app. Its styling comes from the exported design tokens of configuration “{configuration.name}”, revision {configuration.revision}.</p>
          <div className="demo__actions">
            <Button label="Start free trial" iconEnd="action.arrow-forward" onClick={() => setOpen(true)} />
            <Button appearance="outline" label="Talk to sales" />
          </div>
        </section>

        <section aria-label="Highlights" className="demo__grid">
          <Card recipe="card.analytics" eyebrow="Teams onboarded" title="1,284">+18% this quarter</Card>
          <Card recipe="card.gradient" eyebrow="New" title="Token-driven themes">Switch brand, mode and density without touching components.</Card>
          <Card recipe="card.pricing" eyebrow="Team" title="$199 / month" actions={<Button size="sm" label="Choose Team" />}>25 seats, approvals and release history.</Card>
        </section>

        <Tabs
          label="Account"
          items={[
            { id: "plans", label: "Plans", content: <DataTable caption="Plans and pricing" columns={COLUMNS} rows={PLANS} striped rowKey={(row) => row.plan} defaultSort={{ key: "price", direction: "ascending" }} /> },
            {
              id: "booking",
              label: "Book a demo",
              content: (
                <form className="demo__form" onSubmit={(e) => e.preventDefault()}>
                  <Input label="Work email" inputType="email" description="We reply within one business day." />
                  <Select label="Team size" placeholder="Choose a size" options={[{ value: "s", label: "1–10" }, { value: "m", label: "11–50" }, { value: "l", label: "51+" }]} />
                  <Calendar label="Preferred date" value={date} onChange={setDate} />
                  <Checkbox label="Send me the release notes" />
                  <Button type="submit" label={date ? `Request demo on ${date}` : "Request demo"} />
                </form>
              ),
            },
          ]}
        />
      </main>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Start your free trial?"
        description="You get every Studio module for 14 days. No card required."
        actions={
          <>
            <Button appearance="outline" label="Not now" onClick={() => setOpen(false)} />
            <Button label="Start trial" onClick={() => setOpen(false)} />
          </>
        }
      />
    </StudioProvider>
  );
}
