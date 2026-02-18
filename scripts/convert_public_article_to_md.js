const fs = require('fs');
const path = require('path');

const jsonPath = path.resolve(__dirname, '../drafts/article_1_public.json');
const outputPath = path.resolve(__dirname, '../drafts/article_1_public.md');

try {
    const rawData = fs.readFileSync(jsonPath, 'utf8');
    const data = JSON.parse(rawData);
    
    let markdownContent = `# ${data.title}\n\n`;
    markdownContent += `Author: ${data.author}\n`;
    markdownContent += `Date: ${data.date}\n\n`;
    markdownContent += `${data.content}\n`;
    
    fs.writeFileSync(outputPath, markdownContent);
    console.log(`Successfully converted ${jsonPath} to ${outputPath}`);
} catch (error) {
    console.error('Error converting JSON to Markdown:', error);
    process.exit(1);
}
