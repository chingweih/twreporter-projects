# 2026-12-fishercrew

Use Node.js 22.18 or later. Run commands from this project directory.

## Development

```sh
pnpm install
pnpm dev
```

Storybook runs on port 5173. Open a story and edit `config` in Controls. Each story imports its default config from `public/<component-name>.json`. All three components accept a config object, JSON text, or a JSON URL.

The component supports the graphic editor's data and configuration messages. Add `edit` to the iframe URL to enable editing.

## Add a component

- Put the Svelte component, its `*.wc.svelte` wrapper, and its `*.stories.svelte` story in `src/wc`. Put its Zod configuration schema in `src/lib/components/<name>/types.ts`.
- Add an entry like `src/wc/scroll-letters.ts`, then register its entry, output directory, and schema in `components.config.ts`. Set `version: 1` for a stable script URL.
- Give each component a unique custom element tag.

## Build and check

```sh
pnpm check-types
pnpm format:check
pnpm build
```

With `version` set, the build writes `embed.js`, its archived bundle, and `schema.json` to `dist/components/<name>-v<version>`. It also builds Storybook.

## Deploy

Run `pnpm deploy:dev` or `pnpm deploy:prod`. Open the Storybook URL from the deploy and copy the embed from the preview. To load a published config, set the embed’s `config` attribute to its absolute JSON URL. See the [release guide](../README.md#publish-components) for version bumps and rollback.
