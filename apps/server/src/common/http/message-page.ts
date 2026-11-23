const escapeHtml = (text: string): string =>
  text.replaceAll(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export const messagePage = (
  title: string,
  message: string,
): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f6f6f4;color:#1d1d1b;padding:16px;box-sizing:border-box}
main{max-width:360px;text-align:center}
h1{font-size:20px;margin:0 0 8px}
p{margin:0;line-height:1.5;color:#55554f}
@media (prefers-color-scheme:dark){body{background:#161614;color:#ededea}p{color:#a8a8a2}}
</style>
</head>
<body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p></main></body>
</html>`;
