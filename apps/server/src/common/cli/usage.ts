export const USAGE = `Usage: skiff [options] [files...]

Share files and text with a phone on the same Wi-Fi or hotspot.
Files given here are offered to the phone right away. Drag more files into
the terminal and press Enter to offer them too.

Options:
  -p, --port <number>    Port to listen on (default: 80, or any free port if 80 is taken)
  -d, --dir <path>       Where files from the phone are saved (default: ~/Downloads)
  -t, --ttl <minutes>    How long an invite link stays valid (default: 10)
      --state-dir <path> Where remembered phones are kept
                         (default: ~/Library/Application Support/skiff on macOS)
      --no-local-name    Do not announce skiff.local on the network
      --no-open          Do not open the host screen in the browser
      --control          Speak JSON lines on stdin and stdout, for the menu bar app
      --web-root <path>  Folder with the built phone page (default: next to the server)
      --bench <file>     Serve /bench.html and append speed measurements to a CSV file
      --signal <wss-url> Signaling server for remote mode (with --remote-page)
      --remote-page <url>
                         Phone page for remote mode (with --signal)
  -h, --help             Show this help
`;
