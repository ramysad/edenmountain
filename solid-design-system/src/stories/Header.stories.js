// File: src/stories/Header.stories.js
import { fn } from "storybook/test";

import { Header } from "./Header";

export default {
  title: "Example/Header",
  tags: ["autodocs"],
  render: (args) => Header(args),
  args: {
    onLogin: fn(),
    onLogout: fn(),
    onCreateAccount: fn(),
  },
};

export const LoggedIn = {
  args: {
    user: {
      name: "Jane Doe",
    },
  },
};

export const LoggedOut = {};
