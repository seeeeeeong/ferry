export const USAGE = `Usage: localdrop [options] [files...]

Share files and text with a phone on the same Wi-Fi or hotspot.
Files given here are offered to the phone right away. Drag more files into
the terminal and press Enter to offer them too.

Options:
  -p, --port <number>    Port to listen on (default: any free port)
  -d, --dir <path>       Where files from the phone are saved (default: ~/Downloads)
  -t, --ttl <minutes>    How long an invite link stays valid (default: 10)
  -h, --help             Show this help
`;
