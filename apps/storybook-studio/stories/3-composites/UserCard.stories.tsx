import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { UserCard, type UserCardProps } from "@uxms/components-react";
import { primitiveArgTypes, schemaBooleanArgs, storyGlobals } from "../support.js";

const ENGLISH = {
  name: "Layla Haddad",
  userRole: "Product designer",
  organization: "",
  bio: "Designs accessible products with research-led teams, turning usability tests into clear flows and patterns that work for everyone.",
  chips: '[{"id":"figma","label":"Figma"},{"id":"ux","label":"UX Design"}]',
  userStats: '[{"id":"rating","value":"4.8","label":"Rating","icon":"object.star"},{"id":"projects","value":"48","label":"Projects","icon":"object.folder"},{"id":"connections","value":"320","label":"Connections","icon":"object.team"}]',
  userActionLabel: "Get in touch",
  userSaveLabel: "Save profile",
  userShareLabel: "Share profile",
};

const ARABIC: typeof ENGLISH = {
  name: "ليلى حداد",
  userRole: "مصممة منتجات",
  organization: "",
  bio: "تصمم منتجات سهلة الاستخدام مع فرق تعتمد على البحث، وتحوّل اختبارات الاستخدام إلى مسارات وأنماط واضحة تناسب الجميع.",
  chips: '[{"id":"figma","label":"فيغما"},{"id":"ux","label":"تصميم تجربة المستخدم"}]',
  userStats: '[{"id":"rating","value":"4.8","label":"التقييم","icon":"object.star"},{"id":"projects","value":"48","label":"المشاريع","icon":"object.folder"},{"id":"connections","value":"320","label":"العلاقات","icon":"object.team"}]',
  userActionLabel: "تواصل معي",
  userSaveLabel: "حفظ الملف الشخصي",
  userShareLabel: "مشاركة الملف الشخصي",
};

const meta: Meta<typeof UserCard> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Card/User card",
  id: "studio-3-composites-display-card-user-card",
  component: UserCard,
  parameters: {
    uxms: { component: "user-card" },
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      relatedNote: "The adjacent name identifies the person, so the Avatar is decorative to assistive technology; presence, when set, is announced once with the name.",
    },
  },
  argTypes: { ...primitiveArgTypes("user-card") },
  render: (args, { globals }) => {
    const { dir } = storyGlobals(globals);
    const copy = dir === "rtl" ? ARABIC : ENGLISH;
    const localized = (key: keyof typeof ENGLISH) => args[key] === ENGLISH[key] ? copy[key] : args[key];
    const presenceLabels = dir === "rtl"
      ? { online: "متصل", away: "بعيد", busy: "مشغول", offline: "غير متصل" }
      : undefined;
    return (
      <div style={{ maxInlineSize: 380 }}>
        <UserCard
          {...args}
          name={String(localized("name") ?? "")}
          userRole={String(localized("userRole") ?? "")}
          organization={String(localized("organization") ?? "")}
          bio={String(localized("bio") ?? "")}
          chips={String(localized("chips") ?? "")}
          userStats={String(localized("userStats") ?? "")}
          userActionLabel={String(localized("userActionLabel") ?? "")}
          userSaveLabel={String(localized("userSaveLabel") ?? "")}
          userShareLabel={String(localized("userShareLabel") ?? "")}
          presenceLabels={presenceLabels}
          lang={dir === "rtl" ? "ar" : "en"}
          dir={dir}
        />
      </div>
    );
  },
  args: {
    ...schemaBooleanArgs("user-card"),
    ...ENGLISH,
    userAlign: "center",
    avatarSize: "2xl",
    showUserBio: true,
    showChips: true,
    showUserStats: true,
    showUserStatIcons: true,
    showUserAction: true,
    showUserSave: true,
    showUserShare: true,
  },
};

export default meta;
type Story = StoryObj<UserCardProps>;

const __studioPreset_Playground: Story = {};
const __studioStoryPresets = { Playground: __studioPreset_Playground };

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
