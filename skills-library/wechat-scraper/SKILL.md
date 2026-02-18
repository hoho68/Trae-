# WeChat Article Scraper Skill

This skill provides the capability to scrape and extract structured content from WeChat Official Account articles (mp.weixin.qq.com). 

**Current Implementation**: Uses `puppeteer-core` to control your local Chrome/Edge browser for rendering and `@mozilla/readability` for content extraction. This hybrid approach bypasses basic anti-scraping measures while removing the dependency on LLM API keys and large Chromium downloads.

## Prerequisites

- **Google Chrome** or **Microsoft Edge** must be installed on the machine running this skill. The script will auto-detect common installation paths.

## Usage

```bash
# Run directly via CLI
node index.mjs <article_url>
```

## Dependencies

- `puppeteer-core`: Lightweight browser automation (uses local browser).
- `@mozilla/readability`: For article content extraction.
- `jsdom`: For DOM parsing.

## Environment Variables

No API Key required.

## Output Format

Returns a JSON object with:
- `title`: Article title
- `author`: Official Account name
- `date`: Publish date (ISO string)
- `content`: Full text content
- `html`: Extracted HTML content
