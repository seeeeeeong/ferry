export class NoShareAddressError extends Error {
  constructor() {
    super('No Wi-Fi or wired network with a private address was found.');
    this.name = 'NoShareAddressError';
  }
}
