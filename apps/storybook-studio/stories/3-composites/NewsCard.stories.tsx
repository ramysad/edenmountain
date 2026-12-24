import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { NewsCard, type NewsCardProps } from "@uxms/components-react";
import { primitiveArgTypes, schemaBooleanArgs, storyGlobals } from "../support.js";

const ENGLISH = {
  category: "Accessibility",
  title: "Designing for every reading direction",
  summary: "Practical guidance for creating clear, inclusive digital experiences.",
  author: "Ada Lovelace",
  publishedAt: "November 24, 2026",
  readingTime: "5 min read",
};

const ARABIC = {
  category: "إمكانية الوصول",
  title: "تصميم يراعي اتجاهات القراءة المختلفة",
  summary: "إرشادات عملية لإنشاء تجارب رقمية واضحة وشاملة.",
  author: "آدا لوفليس",
  publishedAt: "٢٤ نوفمبر ٢٠٢٦",
  readingTime: "٥ دقائق للقراءة",
};

const meta: Meta<typeof NewsCard> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Card/News card",
  id: "studio-3-composites-display-card-news-card",
  component: NewsCard,
  parameters: {
    uxms: { component: "news-card" },
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      relatedNote: "The author uses Avatar, with an optional photo and initials fallback. With Show avatar on (default), the author name sits above the date and reading time with a small gap. The avatar is decorative beside the name. The category, byline, date and reading time are plain text so the headline stays the card's single destination. Publication date uses a semantic time element; provide its localized display text and matching ISO date value together.",
    },
  },
  argTypes: { ...primitiveArgTypes("news-card") },
  render: (args, { globals }) => {
    const { dir } = storyGlobals(globals);
    const copy = dir === "rtl" ? ARABIC : ENGLISH;
    const content = (key: keyof typeof ENGLISH) => args[key] === ENGLISH[key] ? copy[key] : args[key];
    return (
      <div style={{ maxInlineSize: 380 }}>
        <NewsCard
          {...args}
          category={String(content("category") ?? "")}
          title={String(content("title") ?? "")}
          summary={String(content("summary") ?? "")}
          author={String(content("author") ?? "")}
          publishedAt={String(content("publishedAt") ?? "")}
          readingTime={String(content("readingTime") ?? "")}
          lang={dir === "rtl" ? "ar" : "en"}
          dir={dir}
        />
      </div>
    );
  },
  args: {
    ...schemaBooleanArgs("news-card"),
    ...ENGLISH,
    href: "#news-article",
    publishedAtDateTime: "2026-11-24",
  },
};
export default meta;
type Story = StoryObj<NewsCardProps>;

const __studioPreset_Playground: Story = {};
const __studioStoryPresets = { Playground: __studioPreset_Playground };

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
