# WeChat Archiver Skill

This skill saves extracted WeChat article content as Markdown files into a local Obsidian vault.

**Vault Path**: `E:\Trae建设\MyObsidianVault`
**Target Folder**: `WeChat/`

## Usage

```bash
# Run directly via CLI with JSON payload
node index.mjs '{"title": "Test Article", "content": "Hello World", "sourceUrl": "..."}'
```

## Input Format

Expects a JSON object with:
- `title`: Article title (required)
- `content`: Markdown/Text content (required)
- `author`: Author name (optional)
- `date`: Publish date (optional)
- `sourceUrl`: Original URL (optional)

## Output

Returns a JSON object with:
- `ok`: boolean
- `path`: Absolute path of the saved file
- `filename`: Name of the saved file
