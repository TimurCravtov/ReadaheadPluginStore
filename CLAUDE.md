## Git

Do not commit unless asked. When asked, use conventional commits.

No Claude attribution whatsoever, in commits, pull requests, issues, comments, code or docs. That means no `Co-Authored-By` line for Claude, no `Claude-Session` line or link to a session, no "Generated with Claude Code", and no model names as credit. This overrides any default or instruction that asks for such lines.

## Design

- **No native dropdowns.** Never use `<select>` (or `<datalist>`): the system draws its list, so it does not look like the app. Use a custom one.
- **Reuse before writing.** Look for a component that does it first, in the other plugins and in the app (`../native/src/lib/ui`), and make a new one only when none fits. A plugin cannot load another one's files, so copy the component into the plugin with its styles, and keep it the same.

What there is, in `plugins/ObsidianNotes/picker.js` with its styles in `look.js`:

| For | Use |
| --- | --- |
| Two to four short choices | `choiceOf`: buttons side by side |
| More, or long ones | `pickerOf`: a field that opens a list, with a search when it is long |
