param(
  [string]$Text = "",
  [string]$TemplateId = "",
  [string]$VarsJson = "{}"
)
if ($TemplateId -ne "") {
  node packages/cli/dist/index.js invoke feishu:notify:send --templateId=$TemplateId --vars=$VarsJson
} elseif ($Text -ne "") {
  node packages/cli/dist/index.js invoke feishu:notify:send --text="$Text"
} else {
  Write-Output "Usage: .\scripts\feishu-notify.ps1 -Text '消息' or -TemplateId 'published_success' -VarsJson '{\"platform\":\"douyin\",\"contentId\":\"123\",\"url\":\"https://...\"}'"
}
